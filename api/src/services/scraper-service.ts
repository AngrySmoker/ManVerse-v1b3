import { Providers, type Manhwa, type ManhwaChapter, type SearchResult } from '@manverse/core';
import {
  ScraperFactory,
  ScraperCache,
  asuraScansConfig,
  mangaggConfig,
  mangafireConfig,
  toonilyConfig,
  demonicScansConfig,
  vortexScansConfig,
  type ScraperConfig,
} from '@manverse/scrapers';
import puppeteer, { type Browser, type Page, type HTTPRequest } from 'puppeteer';
import { MemoryCache } from '../utils/cache.ts';
import { scraperQueue, type ScraperOperation } from './scraper-queue.ts';

type Provider = typeof Providers[keyof typeof Providers];

const DEFAULT_VIEWPORT = { width: 1366, height: 768 };
const BLOCKED_RESOURCE_TYPES = new Set(['image', 'stylesheet', 'font', 'media']);
const DEFAULT_CACHE_TTL_MS = {
  search: 5 * 60 * 1000,
  details: 20 * 60 * 1000,
  chapter: 20 * 60 * 1000,
};
const DISK_CACHE_TTL_MS = {
  search: 30 * 60 * 1000,
  details: 4 * 60 * 60 * 1000,
  chapter: 12 * 60 * 60 * 1000,
};

type Operation = 'search' | 'details' | 'chapter';

/**
 * Per-operation hard budgets for the shared headless page. When a budget is hit
 * the page is force-closed, so it must comfortably exceed navigation + parse
 * time for the slowest provider.
 */
const PAGE_BUDGET_MS: Record<Operation, number> = {
  search: 20000,
  details: 25000,
  chapter: 25000,
};

/**
 * Cloudflare-guarded themes (Vortex) have to sit through a challenge round-trip
 * before content is rendered. Their challenge loop alone can run for ~25s, so
 * they get a markedly larger budget than the server-rendered providers.
 */
const CHALLENGE_GUARDED_PAGE_BUDGET_MS: Record<Operation, number> = {
  search: 60000,
  details: 65000,
  chapter: 65000,
};

type PageOptions = {
  blockResources?: boolean;
  allowImages?: boolean;
  signal?: AbortSignal;
  hardTimeoutMs?: number;
};

interface Scraper {
  config: ScraperConfig;
  search(consumet: boolean, page: Page, term: string, pageNumber?: number): Promise<SearchResult>;
  checkManhwa(page: Page, url: string): Promise<Manhwa>;
  checkManhwaChapter(page: Page, url: string): Promise<ManhwaChapter>;
  clearCache?(): number;
}

const DEFAULT_PAGE_HARD_TIMEOUT_MS = Number(Bun.env.PUPPETEER_PAGE_HARD_TIMEOUT_MS) || 120000;
const DEFAULT_PAGE_STALE_TIMEOUT_MS = Number(Bun.env.PUPPETEER_PAGE_STALE_TIMEOUT_MS) || 180000;
const DEFAULT_PAGE_CLOSE_TIMEOUT_MS = Number(Bun.env.PUPPETEER_PAGE_CLOSE_TIMEOUT_MS) || 2000;
const DEFAULT_RETRY_DELAY_MS = Number(Bun.env.SCRAPER_RETRY_DELAY_MS) || 250;

const TRANSIENT_ERROR_PATTERNS = [
  /execution context was destroyed/i,
  /attempted to use detached frame/i,
  /target closed/i,
  /cannot find context with specified id/i,
  /navigation failed because browser has disconnected/i,
  /protocol error/i,
];

function getLaunchArgs(): string[] {
  const args = [
    '--no-sandbox',
    '--disable-setuid-sandbox',
    '--disable-dev-shm-usage',
    '--disable-blink-features=AutomationControlled',
    '--lang=en-US,en',
  ];
  if (Bun.env.PUPPETEER_ALLOW_DEVTOOLS !== 'true') {
    args.push('--disable-devtools');
    args.push('--disable-features=DevToolsService');
  }
  if (Bun.env.PUPPETEER_DISABLE_GPU === 'true') {
    args.push('--disable-gpu');
  }
  return args;
}

export class ScraperService {
  private static browser: Browser | null = null;
  private static browserInit: Promise<Browser> | null = null;
  private static scrapers = new Map<Provider, Scraper>();
  private static cache = new MemoryCache();
  private static diskCaches = new Map<string, ScraperCache>();
  private static activePages = new Map<Page, { startedAt: number; provider: Provider }>();

  private static getDiskCache(
    provider: Provider,
    operation: 'search' | 'details' | 'chapter',
  ): ScraperCache {
    const key = `${provider}:${operation}`;
    const existing = ScraperService.diskCaches.get(key);
    if (existing) return existing;
    const cache = new ScraperCache(
      ['api-scraper', provider, operation].join('/'),
    );
    ScraperService.diskCaches.set(key, cache);
    return cache;
  }

  private static isValidSearchResult(result: SearchResult): boolean {
    if (!result?.results?.length) return false;
    return result.results.some((entry) => Boolean(entry.id && entry.title && entry.image));
  }

  private static isValidDetails(result: Manhwa): boolean {
    return Boolean(result?.title && result?.chapters?.length);
  }

  private static shouldCacheChapter(provider: Provider, result: ManhwaChapter): boolean {
    if (!result?.length) return false;
    const urls = result
      .map((page) => page.img)
      .filter((src) => typeof src === 'string' && /^https?:\/\//i.test(src));
    const unique = new Set(urls.map((src) => src.trim()).filter(Boolean));
    if (unique.size === 0) return false;
    if (provider === Providers.MangaFire && unique.size < 2) {
      return false;
    }
    return true;
  }

  static clearCache(options?: {
    provider?: Provider;
    operation?: 'search' | 'details' | 'chapter';
  }): { memory: number; disk: number } {
    const provider = options?.provider;
    const operation = options?.operation;
    let memory = 0;
    if (!provider && !operation) {
      memory = ScraperService.cache.clearAll();
    } else {
      memory = ScraperService.cache.clearMatching((key) => {
        if (!key.startsWith('provider:')) return false;
        if (provider && !key.startsWith(`provider:${provider}:`)) return false;
        if (operation && !key.includes(`:${operation}:`)) return false;
        return true;
      });
    }

    let disk = 0;
    const providers = Object.values(Providers) as Provider[];
    const operations: Array<'search' | 'details' | 'chapter'> = ['search', 'details', 'chapter'];

    const clearFor = (targetProvider: Provider, targetOperation: typeof operations[number]) => {
      const cache = ScraperService.getDiskCache(targetProvider, targetOperation);
      disk += cache.clear();
    };

    if (provider && operation) {
      clearFor(provider, operation);
    } else if (provider) {
      operations.forEach((op) => clearFor(provider, op));
    } else if (operation) {
      providers.forEach((prov) => clearFor(prov, operation));
    } else {
      const legacyCache = new ScraperCache('api-scraper');
      disk += legacyCache.clear();
      providers.forEach((prov) => operations.forEach((op) => clearFor(prov, op)));
    }

    return { memory, disk };
  }

  private static async safeClosePage(page: Page): Promise<void> {
    if (page.isClosed()) return;
    try {
      await Promise.race([
        page.close(),
        new Promise<void>((resolve) => {
          setTimeout(resolve, DEFAULT_PAGE_CLOSE_TIMEOUT_MS);
        }),
      ]);
    } catch {
      // Ignore close errors.
    }
  }

  private static cleanupStalePages(): void {
    if (ScraperService.activePages.size === 0) return;
    const now = Date.now();
    for (const [page, info] of ScraperService.activePages.entries()) {
      if (now - info.startedAt < DEFAULT_PAGE_STALE_TIMEOUT_MS) continue;
      ScraperService.activePages.delete(page);
      void ScraperService.safeClosePage(page);
    }
  }

  private async getBrowser(): Promise<Browser> {
    if (ScraperService.browser) {
      return ScraperService.browser;
    }
    if (ScraperService.browserInit) {
      return ScraperService.browserInit;
    }

    const executablePath = Bun.env.PUPPETEER_EXECUTABLE_PATH;
    const launchPromise = puppeteer.launch({
      headless: Bun.env.PUPPETEER_HEADLESS === 'false' ? false : true,
      executablePath: executablePath && executablePath.trim().length > 0 ? executablePath : undefined,
      args: getLaunchArgs(),
    });
    ScraperService.browserInit = launchPromise;
    try {
      const browser = await launchPromise;
      ScraperService.browser = browser;
      return browser;
    } finally {
      ScraperService.browserInit = null;
    }
  }

  private static clearScraperCache(provider: Provider): void {
    try {
      // Scrapers keep their own disk-backed cache (see `ScraperCache`). The
      // service-level caches above already honour `refresh`, so this keeps the
      // flag honest end-to-end instead of letting a stale payload win.
      ScraperService.scrapers.get(provider)?.clearCache?.();
    } catch {
      // A missing or cache-less scraper is not a refresh failure.
    }
  }

  private getScraper(provider: Provider): Scraper {
    const existing = ScraperService.scrapers.get(provider);
    if (existing) {
      return existing;
    }

        let config: ScraperConfig = asuraScansConfig;
    if (provider === Providers.Toonily) {
      config = toonilyConfig;
    } else if (provider === Providers.MangaGG) {
      config = mangaggConfig;
    } else if (provider === Providers.MangaFire) {
      config = mangafireConfig;
    } else if (provider === Providers.DemonicScans) {
      config = demonicScansConfig;
    } else if (provider === Providers.VortexScans) {
      config = vortexScansConfig;
    }
    const scraper = ScraperFactory.createScraper(provider, config);
    ScraperService.scrapers.set(provider, scraper);
    return scraper;
  }

  /**
   * The redesigned Asura site (asurascans.com) is fully server-rendered, so
   * its scraper only performs plain HTTP fetches. We bypass the shared
   * headless browser entirely for it — this is significantly faster and
   * avoids browser contention/launch delays.
   */
  /**
   * Image CDNs that are plain HTTP(S) hosts without Cloudflare gating. Fetching
   * them directly avoids a headless page navigation (which some CDNs reject with
   * ERR_HTTP2_PROTOCOL_ERROR) and is far faster.
   */
  private canDirectFetchImage(provider: Provider): boolean {
    return (
      provider === Providers.AsuraScans ||
      provider === Providers.DemonicScans ||
      provider === Providers.VortexScans
    );
  }

  /**
   * Search is served as a plain REST JSON API by some providers. Vortex has no
   * server-rendered search page at all (`?s=` just redirects to the homepage),
   * so its scraper searches the API directly and skips the headless browser.
   */
  private usesApiSearch(provider: Provider): boolean {
    return provider === Providers.AsuraScans || provider === Providers.VortexScans;
  }

  private usesDirectFetch(provider: Provider): boolean {
    return provider === Providers.AsuraScans;
  }

  /**
   * Providers whose pages are served behind a Cloudflare interstitial. They need
   * a larger page budget so the challenge can resolve before the page is closed.
   */
  private isChallengeGuarded(provider: Provider): boolean {
    return provider === Providers.VortexScans;
  }

  private pageBudget(provider: Provider, operation: Operation): number {
    return this.isChallengeGuarded(provider)
      ? CHALLENGE_GUARDED_PAGE_BUDGET_MS[operation]
      : PAGE_BUDGET_MS[operation];
  }

  private async withPage<T>(
    provider: Provider,
    handler: (page: Page, scraper: Scraper) => Promise<T>,
    options?: PageOptions,
  ): Promise<T> {
    const browser = await this.getBrowser();
    const scraper = this.getScraper(provider);
    ScraperService.cleanupStalePages();
    const page = await browser.newPage();
    ScraperService.activePages.set(page, { startedAt: Date.now(), provider });

    const configuredTimeout = scraper.config.timeout ?? DEFAULT_PAGE_HARD_TIMEOUT_MS;
    const hardTimeoutMs = Math.min(
      options?.hardTimeoutMs ?? Math.max(15000, configuredTimeout + 5000),
      DEFAULT_PAGE_HARD_TIMEOUT_MS,
    );
    const effectiveTimeoutMs = Math.max(
      5000,
      Math.min(configuredTimeout, hardTimeoutMs - 1000),
    );
    const hardTimeoutId = setTimeout(() => {
      if (!ScraperService.activePages.has(page)) return;
      ScraperService.activePages.delete(page);
      void ScraperService.safeClosePage(page);
    }, hardTimeoutMs);

    const abortHandler = () => {
      if (!ScraperService.activePages.has(page)) return;
      ScraperService.activePages.delete(page);
      void ScraperService.safeClosePage(page);
    };

    try {
      if (options?.signal) {
        if (options.signal.aborted) {
          throw new Error('Request aborted');
        }
        options.signal.addEventListener('abort', abortHandler, { once: true });
      }
      await page.setViewport(DEFAULT_VIEWPORT);
      await page.setCacheEnabled(true);
      await page.evaluateOnNewDocument(() => {
        Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
        Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
        Object.defineProperty(navigator, 'platform', { get: () => 'Win32' });
        Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
        Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 8 });
        Object.defineProperty(navigator, 'deviceMemory', { get: () => 8 });
        Object.defineProperty(navigator, 'maxTouchPoints', { get: () => 0 });
        const originalQuery = window.navigator.permissions.query.bind(window.navigator.permissions);
        window.navigator.permissions.query = (parameters) => {
          if (parameters && parameters.name === 'notifications') {
            return Promise.resolve({ state: Notification.permission } as PermissionStatus);
          }
          return originalQuery(parameters);
        };
        const getParameter = WebGLRenderingContext.prototype.getParameter;
        WebGLRenderingContext.prototype.getParameter = function (parameter) {
          if (parameter === 37445) return 'Intel Inc.';
          if (parameter === 37446) return 'Intel Iris OpenGL Engine';
          return getParameter.call(this, parameter);
        };
        const chrome = (window as typeof window & { chrome?: Record<string, unknown> }).chrome;
        if (!chrome) {
          (window as typeof window & { chrome: Record<string, unknown> }).chrome = { runtime: {} };
        }
      });
      await page.setBypassCSP(true);
      if (options?.blockResources) {
        const safelyResolveRequest = (
          request: HTTPRequest,
          action: 'continue' | 'abort',
        ) => {
          try {
            if (request.isInterceptResolutionHandled()) {
              return;
            }
            const state = request.interceptResolutionState();
            if (state?.action === 'already-handled' || state?.action === 'disabled') {
              return;
            }
            const pending = action === 'abort' ? request.abort() : request.continue();
            if (pending && typeof pending.catch === 'function') {
              pending.catch(() => {
                // Ignore late interception races.
              });
            }
          } catch {
            // Ignore interception races.
          }
        };
        await page.setRequestInterception(true);
        page.on('request', (request) => {
          const type = request.resourceType();
          if (type === 'image' && options.allowImages) {
            safelyResolveRequest(request, 'continue');
            return;
          }
          if (BLOCKED_RESOURCE_TYPES.has(type)) {
            safelyResolveRequest(request, 'abort');
            return;
          }
          safelyResolveRequest(request, 'continue');
        });
      }
      page.setDefaultNavigationTimeout(effectiveTimeoutMs);
      page.setDefaultTimeout(effectiveTimeoutMs);
      if (scraper.config.headers?.userAgent) {
        await page.setUserAgent(scraper.config.headers.userAgent);
      }
      const extraHeaders: Record<string, string> = {
        'Accept-Language': 'en-US,en;q=0.9',
      };
      if (scraper.config.headers?.referer) {
        extraHeaders.Referer = scraper.config.headers.referer;
      }
      await page.setExtraHTTPHeaders(extraHeaders);
      return await handler(page, scraper);
    } finally {
      if (options?.signal) {
        options.signal.removeEventListener('abort', abortHandler);
      }
      clearTimeout(hardTimeoutId);
      ScraperService.activePages.delete(page);
      await ScraperService.safeClosePage(page);
    }
  }

  private async runQueued<T>(
    provider: Provider,
    operation: ScraperOperation,
    run: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    return scraperQueue.enqueue(provider, operation, run, signal);
  }

  private isRetryableError(error: unknown, operation: ScraperOperation): boolean {
    if (operation === 'image') return false;
    if (!error || typeof error !== 'object') return false;
    const err = error as Error & { message?: string };
    const message = err.message || '';
    if (!message) return false;
    if (/request aborted/i.test(message)) return false;
    if (operation === 'chapter' && /no chapter images found/i.test(message)) return true;
    return TRANSIENT_ERROR_PATTERNS.some((pattern) => pattern.test(message));
  }

  private async runQueuedWithRetry<T>(
    provider: Provider,
    operation: ScraperOperation,
    run: () => Promise<T>,
    signal?: AbortSignal,
    maxAttempts = 2,
  ): Promise<T> {
    let attempt = 0;
    let lastError: unknown;
    const safeAttempts = Math.max(1, maxAttempts);

    while (attempt < safeAttempts) {
      attempt += 1;
      try {
        return await this.runQueued(provider, operation, run, signal);
      } catch (error) {
        lastError = error;
        if (signal?.aborted || attempt >= safeAttempts || !this.isRetryableError(error, operation)) {
          throw error;
        }
        const delayMs = Math.min(
          1000,
          DEFAULT_RETRY_DELAY_MS * attempt + Math.floor(Math.random() * 120),
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Scraper request failed after retries');
  }

  async search(
    query: string,
    page = 1,
    provider: Provider = Providers.AsuraScans,
    options?: { refresh?: boolean; signal?: AbortSignal },
  ): Promise<SearchResult> {
    const normalizedQuery = query.trim().toLowerCase();
    const cacheKey = `provider:${provider}:search:${normalizedQuery}:${page}`;
    const diskCache = ScraperService.getDiskCache(provider, 'search');
    if (!options?.refresh) {
      const memoryCached = ScraperService.cache.get<SearchResult>(cacheKey);
      if (memoryCached && ScraperService.isValidSearchResult(memoryCached)) {
        return memoryCached;
      }
      if (memoryCached) {
        ScraperService.cache.delete(cacheKey);
      }
    }
    if (!options?.refresh) {
      const diskCached = diskCache.get<SearchResult>(cacheKey);
      const hasResults = diskCached?.results?.length;
      if (diskCached && hasResults && ScraperService.isValidSearchResult(diskCached)) {
        await ScraperService.cache.getOrLoad(cacheKey, DEFAULT_CACHE_TTL_MS.search, async () => diskCached);
        return diskCached;
      }
      if (diskCached && !ScraperService.isValidSearchResult(diskCached)) {
        diskCache.delete(cacheKey);
      }
    }
    if (options?.refresh) ScraperService.clearScraperCache(provider);
    return ScraperService.cache.getOrLoad(cacheKey, DEFAULT_CACHE_TTL_MS.search, async () => {
      const result = await this.runQueuedWithRetry(
        provider,
        'search',
        () => {
          if (this.usesApiSearch(provider)) {
            return this.getScraper(provider).search(false, null as unknown as Page, query, page);
          }
          return this.withPage(
            provider,
            (pageInstance, scraper) => scraper.search(false, pageInstance, query, page),
            {
              blockResources: provider !== Providers.MangaFire,
              signal: options?.signal,
              hardTimeoutMs: this.pageBudget(provider, 'search'),
            },
          );
        },
        options?.signal,
        2,
      );
      const shouldCache = ScraperService.isValidSearchResult(result);
      if (shouldCache) {
        diskCache.set(cacheKey, result, DISK_CACHE_TTL_MS.search);
      } else {
        ScraperService.cache.delete(cacheKey);
      }
      return result;
    });
  }

  async getSeriesDetails(
    id: string,
    provider: Provider = Providers.AsuraScans,
    options?: { refresh?: boolean; signal?: AbortSignal },
  ): Promise<Manhwa> {
    const cacheKey = `provider:${provider}:details:${id.trim()}`;
    const diskCache = ScraperService.getDiskCache(provider, 'details');
    if (!options?.refresh) {
      const memoryCached = ScraperService.cache.get<Manhwa>(cacheKey);
      if (memoryCached && ScraperService.isValidDetails(memoryCached)) {
        return memoryCached;
      }
      if (memoryCached) {
        ScraperService.cache.delete(cacheKey);
      }
      const diskCached = diskCache.get<Manhwa>(cacheKey);
      if (diskCached && ScraperService.isValidDetails(diskCached)) {
        await ScraperService.cache.getOrLoad(cacheKey, DEFAULT_CACHE_TTL_MS.details, async () => diskCached);
        return diskCached;
      }
      if (diskCached && !ScraperService.isValidDetails(diskCached)) {
        diskCache.delete(cacheKey);
      }
    }
    if (options?.refresh) ScraperService.clearScraperCache(provider);
    return ScraperService.cache.getOrLoad(cacheKey, DEFAULT_CACHE_TTL_MS.details, async () => {
      const result = await this.runQueuedWithRetry(
        provider,
        'details',
        () => {
          if (this.usesDirectFetch(provider)) {
            return this.getScraper(provider).checkManhwa(null as unknown as Page, id);
          }
          return this.withPage(
            provider,
            (pageInstance, scraper) => scraper.checkManhwa(pageInstance, id),
            {
              blockResources: provider !== Providers.MangaFire,
              signal: options?.signal,
              hardTimeoutMs: this.pageBudget(provider, 'details'),
            },
          );
        },
        options?.signal,
        2,
      );
      const shouldCache = ScraperService.isValidDetails(result);
      if (shouldCache) {
        diskCache.set(cacheKey, result, DISK_CACHE_TTL_MS.details);
      } else {
        ScraperService.cache.delete(cacheKey);
      }
      return result;
    });
  }

  async getChapterImages(
    id: string,
    provider: Provider = Providers.AsuraScans,
    options?: { refresh?: boolean; signal?: AbortSignal },
  ): Promise<ManhwaChapter> {
    const cacheKey = `provider:${provider}:chapter:${id.trim()}`;
    const diskCache = ScraperService.getDiskCache(provider, 'chapter');
    if (!options?.refresh) {
      const diskCached = diskCache.get<ManhwaChapter>(cacheKey);
      if (diskCached && ScraperService.shouldCacheChapter(provider, diskCached)) {
        await ScraperService.cache.getOrLoad(cacheKey, DEFAULT_CACHE_TTL_MS.chapter, async () => diskCached);
        return diskCached;
      }
      if (diskCached && !ScraperService.shouldCacheChapter(provider, diskCached)) {
        diskCache.delete(cacheKey);
      }
    }
    if (options?.refresh) ScraperService.clearScraperCache(provider);
    return ScraperService.cache.getOrLoad(cacheKey, DEFAULT_CACHE_TTL_MS.chapter, async () => {
      const result = await this.runQueuedWithRetry(
        provider,
        'chapter',
        () => {
          if (this.usesDirectFetch(provider)) {
            return this.getScraper(provider).checkManhwaChapter(null as unknown as Page, id);
          }
          return this.withPage(
            provider,
            async (pageInstance, scraper) => {
              const pages = await scraper.checkManhwaChapter(pageInstance, id);
              if (provider === Providers.MangaFire && pages.length === 0) {
                throw new Error('No chapter images found');
              }
              return pages;
            },
            {
              blockResources: provider !== Providers.MangaFire,
              signal: options?.signal,
              hardTimeoutMs:
                provider === Providers.MangaFire ? 35000 : this.pageBudget(provider, 'chapter'),
            },
          );
        },
        options?.signal,
        provider === Providers.MangaFire ? 3 : 2,
      );
      if (!result.length) {
        throw new Error('No chapter images found');
      }
      if (ScraperService.shouldCacheChapter(provider, result)) {
        diskCache.set(cacheKey, result, DISK_CACHE_TTL_MS.chapter);
      } else {
        ScraperService.cache.delete(cacheKey);
      }
      return result;
    });
  }

  async fetchImage(
    url: string,
    provider: Provider = Providers.AsuraScans,
    referer?: string,
    options?: { signal?: AbortSignal },
  ): Promise<{ buffer: Uint8Array; contentType: string | null }> {
    return this.runQueued(
      provider,
      'image',
      async () => {
        if (this.usesDirectFetch(provider) || this.canDirectFetchImage(provider)) {
          const configuredReferer =
            this.getScraper(provider).config.headers?.referer ??
            this.getScraper(provider).config.baseUrl;
          const response = await fetch(url, {
            headers: {
              'User-Agent':
                'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
              Referer: referer || configuredReferer || 'https://asurascans.com/',
              Accept: 'image/avif,image/webp,image/apng,image/*,*/*;q=0.8',
            },
            redirect: 'follow',
            signal: options?.signal ?? AbortSignal.timeout(30000),
          });
          if (!response.ok) {
            throw new Error(`Image fetch failed (${response.status}) for ${url}`);
          }
          const buffer = new Uint8Array(await response.arrayBuffer());
          const contentType = response.headers.get('content-type');
          return { buffer, contentType };
        }
        const browser = await this.getBrowser();
        const scraper = this.getScraper(provider);
        ScraperService.cleanupStalePages();
        const page = await browser.newPage();
        ScraperService.activePages.set(page, { startedAt: Date.now(), provider });

        const configuredTimeout = scraper.config.timeout ?? DEFAULT_PAGE_HARD_TIMEOUT_MS;
        const hardTimeoutMs = Math.min(
          Math.max(20000, configuredTimeout + 5000),
          DEFAULT_PAGE_HARD_TIMEOUT_MS,
        );
        const effectiveTimeoutMs = Math.max(
          5000,
          Math.min(configuredTimeout, hardTimeoutMs - 1000),
        );
        const hardTimeoutId = setTimeout(() => {
          if (!ScraperService.activePages.has(page)) return;
          ScraperService.activePages.delete(page);
          void ScraperService.safeClosePage(page);
        }, hardTimeoutMs);
        const abortHandler = () => {
          if (!ScraperService.activePages.has(page)) return;
          ScraperService.activePages.delete(page);
          void ScraperService.safeClosePage(page);
        };

        try {
          if (options?.signal) {
            if (options.signal.aborted) {
              throw new Error('Request aborted');
            }
            options.signal.addEventListener('abort', abortHandler, { once: true });
          }
          await page.setViewport(DEFAULT_VIEWPORT);
          await page.setCacheEnabled(true);
          await page.evaluateOnNewDocument(() => {
            Object.defineProperty(navigator, 'webdriver', { get: () => undefined });
            Object.defineProperty(navigator, 'languages', { get: () => ['en-US', 'en'] });
            Object.defineProperty(navigator, 'platform', { get: () => 'Win32' });
            Object.defineProperty(navigator, 'plugins', { get: () => [1, 2, 3, 4, 5] });
            const chrome = (window as typeof window & { chrome?: Record<string, unknown> }).chrome;
            if (!chrome) {
              (window as typeof window & { chrome: Record<string, unknown> }).chrome = { runtime: {} };
            }
          });
          page.setDefaultNavigationTimeout(effectiveTimeoutMs);
          page.setDefaultTimeout(effectiveTimeoutMs);
          if (scraper.config.headers?.userAgent) {
            await page.setUserAgent(scraper.config.headers.userAgent);
          }
          const extraHeaders: Record<string, string> = {
            'Accept-Language': 'en-US,en;q=0.9',
          };
          const appliedReferer =
            referer ||
            scraper.config.headers?.referer ||
            scraper.config.baseUrl;
          if (appliedReferer) {
            extraHeaders.Referer = appliedReferer;
          }
          await page.setExtraHTTPHeaders(extraHeaders);

          if (appliedReferer && appliedReferer !== url) {
            try {
              await page.goto(appliedReferer, {
                waitUntil: 'domcontentloaded',
                timeout: Math.min(15000, scraper.config.timeout ?? 15000),
              });
            } catch {
              // Ignore referer warmup failures.
            }
          }

          const response = await page.goto(url, {
            waitUntil: 'networkidle2',
            timeout: effectiveTimeoutMs,
          });

          if (!response) {
            throw new Error('Image response missing');
          }

          const buffer = await response.buffer();
          const contentType = response.headers()['content-type'] ?? null;
          return { buffer: buffer ?? new Uint8Array(), contentType };
        } finally {
          if (options?.signal) {
            options.signal.removeEventListener('abort', abortHandler);
          }
          clearTimeout(hardTimeoutId);
          ScraperService.activePages.delete(page);
          await ScraperService.safeClosePage(page);
        }
      },
      options?.signal,
    );
  }

  async close(): Promise<void> {
    await ScraperService.shutdown();
  }

  static async shutdown(): Promise<void> {
    if (ScraperService.browserInit) {
      try {
        await ScraperService.browserInit;
      } catch {
        // Ignore launch failures.
      }
    }
    if (!ScraperService.browser) return;
    const browser = ScraperService.browser;
    const pages = Array.from(ScraperService.activePages.keys());
    ScraperService.activePages.clear();
    await Promise.all(pages.map((page) => ScraperService.safeClosePage(page)));
    try {
      await Promise.race([
        browser.close(),
        new Promise<void>((resolve) => {
          setTimeout(resolve, DEFAULT_PAGE_CLOSE_TIMEOUT_MS);
        }),
      ]);
    } catch {
      // Ignore close errors and try to kill the process.
    } finally {
      ScraperService.browser = null;
      ScraperService.browserInit = null;
      try {
        if (browser.isConnected()) {
          browser.process()?.kill('SIGKILL');
        }
      } catch {
        // Ignore kill failures.
      }
    }
  }
}
