import type { Page } from 'puppeteer';
import type { Manhwa, ManhwaChapter, SearchResult } from '@manverse/core';
import { Providers } from '@manverse/core';
import { demonicScansConfig, type DemonicScansConfig } from '../config/index.ts';
import type IScraper from './scraper.ts';
import { ScraperCache } from './cache.ts';
import { optimizePage } from './utils.ts';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

/**
 * Demonic Scans scraper (demonicscans.org — Manga-Demon WordPress theme).
 *
 * The site renders search results and chapter images with JavaScript, so a
 * headless browser is required for every operation. Selectors are configurable
 * via `demonic.config.ts` and fall back to theme-wide defaults.
 */
export default class DemonicScansScraper implements IScraper {
  config: DemonicScansConfig;
  private cache: ScraperCache;

  constructor(config: DemonicScansConfig = demonicScansConfig) {
    this.config = config;
    this.cache = new ScraperCache('demonic');
  }

  /** Drops this scraper's internal cache (see `IScraper.clearCache`). */
  clearCache(): number {
    return this.cache.clear();
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  private baseRoot(): string {
    const base = this.config.baseUrl.endsWith('/')
      ? this.config.baseUrl.slice(0, -1)
      : this.config.baseUrl;
    return base;
  }

  private async isChallengePage(page: Page): Promise<boolean> {
    try {
      const title = await page.evaluate(() => document.title || '');
      const body = await page.evaluate(() => document.body?.innerText ?? '');
      return /just a moment|checking your browser|verify you are human|cloudflare|sorry, this page/is.test(`${title} ${body}`);
    } catch {
      // A challenge/interstitial redirect can detach the frame mid-evaluate; treat
      // that race as "still challenged" rather than propagating an opaque error.
      return true;
    }
  }

  private async passChallenge(page: Page): Promise<void> {
    const deadline = Date.now() + 20000;
    while (Date.now() < deadline) {
      if (page.isClosed()) return;
      // eslint-disable-next-line no-await-in-loop
      if (!(await this.isChallengePage(page))) return;
      // eslint-disable-next-line no-await-in-loop
      await this.sleep(2000);
      if (page.isClosed()) return;
      try {
        // eslint-disable-next-line no-await-in-loop
        await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 });
      } catch {
        // ignore: a concurrent redirect may have detached the frame
      }
    }
  }

  private async loadPage(page: Page, url: string): Promise<void> {
    try {
      await page.setUserAgent(this.config.headers?.userAgent || USER_AGENT);
      if (this.config.headers?.referer) {
        await page.setExtraHTTPHeaders({ Referer: this.config.headers.referer });
      }
    } catch {
      // already configured
    }

    // See vortex.ts: a navigation that never settles leaves the frame detached and
    // any later evaluate fails with "Attempted to use detached Frame", so surface a
    // descriptive error at the navigation step instead.
    const navTimeout = Math.max(15000, Math.min(this.config.timeout, 45000));
    let lastError: unknown = null;
    let navigated = false;
    for (const waitUntil of ['domcontentloaded', 'networkidle2'] as const) {
      try {
        // eslint-disable-next-line no-await-in-loop
        await page.goto(url, { waitUntil, timeout: navTimeout });
        navigated = true;
        break;
      } catch (error) {
        lastError = error;
      }
    }

    let detached = false;
    try {
      detached = page.mainFrame().detached;
    } catch {
      detached = true;
    }
    if (!navigated || detached) {
      const reason = lastError instanceof Error ? lastError.message : 'navigation failed';
      throw new Error(
        `${Providers.DemonicScans}: could not load ${url} (${reason}).`,
      );
    }

    if (await this.isChallengePage(page)) {
      await this.passChallenge(page);
    }
  }

  /** ------------------------------------------------------------------ */
  /** SEARCH                                                             */
  /** ------------------------------------------------------------------ */
  async search(
    consumet: boolean,
    page: Page,
    term: string,
    pageNumber: number = 1,
  ): Promise<SearchResult> {
    if (consumet) {
      throw new Error(`Consumet is not supported for ${Providers.DemonicScans}`);
    }

    const cacheKey = `search:${term}:${pageNumber}`;
    const cached = this.cache.get<SearchResult>(cacheKey);
    if (cached && cached.results.length > 0) {
      return cached;
    }

    const query = encodeURIComponent(term.trim()).replace(/%20/g, '+');
    const baseUrl = this.baseRoot();
    const searchPath = this.config.selectors.search?.searchUrl || '/newmangalist.php';
    const targetUrl =
      pageNumber > 1
        ? `${baseUrl}${searchPath}?s=${query}&page=${pageNumber}`
        : `${baseUrl}${searchPath}?s=${query}`;

    await this.loadPage(page, targetUrl);

    try {
      await page.waitForSelector(this.config.selectors.search.resultContainer, {
        timeout: Math.min(10000, this.config.timeout),
      });
    } catch {
      // Allow fallback parsing
    }

    const selectors = this.config.selectors;
    const results = await page.evaluate((sel, base) => {
      const normalizeUrl = (src: string) => {
        if (!src) return '';
        if (src.startsWith('http')) return src;
        if (src.startsWith('//')) return `https:${src}`;
        const clean = src.startsWith('/') ? src : `/${src}`;
        return `${base}${clean}`;
      };
      const normalizeText = (v?: string | null) => (v?.replace(/\s+/g, ' ').trim() ?? '');

      // Search listings commonly render two anchors per series (a cover link with
      // no text, then a title link). Collect by URL and backfill the best fields
      // rather than deduping on first sight, otherwise the empty cover anchor wins
      // and the titled anchor is discarded as a duplicate.
      interface Entry {
        link: string;
        title: string;
        image: string;
        chapters: string;
        rating: string;
      }
      const byLink = new Map<string, Entry>();
      const linkSel = sel.link || 'a[href*="/manga/"]';
      const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>(linkSel));

      anchors.forEach((anchor) => {
        const link = normalizeUrl(anchor.getAttribute('href') || '');
        if (!link || !link.includes('/manga/')) return;

        const root =
          (sel.resultContainer ? anchor.closest(sel.resultContainer) : null) ?? anchor;
        const imgEl = sel.image ? root.querySelector<HTMLImageElement>(sel.image) : null;
        const image = normalizeUrl(
          imgEl?.getAttribute('data-src') || imgEl?.getAttribute('src') || '',
        );
        const title =
          normalizeText(anchor.getAttribute('title') || anchor.textContent || '') ||
          normalizeText(root.querySelector(sel.title || 'a, h3')?.textContent);
        const chaptersEl = sel.chapters ? root.querySelector(sel.chapters) : null;
        const chapters = chaptersEl ? normalizeText(chaptersEl.textContent) : '';
        const ratingEl = sel.rating ? root.querySelector(sel.rating) : null;
        const rating = ratingEl ? normalizeText(ratingEl.textContent) : '';

        const existing = byLink.get(link);
        if (!existing) {
          byLink.set(link, { link, title, image, chapters, rating });
          return;
        }
        if (!existing.title && title) existing.title = title;
        if (!existing.image && image) existing.image = image;
        if (!existing.chapters && chapters) existing.chapters = chapters;
        if (!existing.rating && rating) existing.rating = rating;
      });

      return Array.from(byLink.values()).filter((item) => Boolean(item.title));
    }, selectors.search, baseUrl);

    const hasNextPage = await page.evaluate((sel: string) => {
      const nxt = document.querySelector(sel) as HTMLAnchorElement | null;
      if (nxt) return true;
      return Array.from(document.querySelectorAll('a')).some((a) => /next|»/i.test((a as HTMLAnchorElement).textContent || ''));
    }, selectors.search.nextButton);

    const response: SearchResult = {
      currentPage: pageNumber,
      hasNextPage: Boolean(hasNextPage),
      results: results.map((item) => ({
        id: item.link,
        title: item.title,
        altTitles: [],
        headerForImage: { Referer: this.config.baseUrl },
        image: item.image,
        status: '',
        chapters: item.chapters,
        rating: item.rating || undefined,
      })),
    };

    if (response.results.length > 0) {
      this.cache.set(cacheKey, response, 4 * 3600_000);
    }
    return response;
  }

  /** DETAILS (series page) */
  async checkManhwa(page: Page, url: string): Promise<Manhwa> {
    const cacheKey = `manhwa:${url}`;
    const cached = this.cache.get<Manhwa>(cacheKey);
    if (cached) return cached;

    await this.loadPage(page, url);
    try {
      await page.waitForSelector(this.config.selectors.detail.title, {
        timeout: Math.min(12000, this.config.timeout),
      });
        } catch {
      // Allow fallback parse
    }

    const details = await page.evaluate((selectors) => {
      const sq = (root: ParentNode | null | undefined, selector: string | null | undefined) => {
        if (!root || !selector) return null;
        try {
          return root.querySelector(selector);
        } catch {
          return null;
        }
      };
      const sqa = (root: ParentNode | null | undefined, selector: string | null | undefined) => {
        if (!root || !selector) return [] as Element[];
        try {
          return Array.from(root.querySelectorAll(selector));
        } catch {
          return [] as Element[];
        }
      };
      const normalizeText = (v?: string | null) => (v?.replace(/\s+/g, ' ').trim() ?? '');
      const getMeta = (property: string) => {
        const m = sq(document, `meta[property="${property}"]`) as HTMLMetaElement | null;
        return m?.content?.trim() ?? '';
      };

      const titleEl = sq(document, selectors.title);
      const title = normalizeText(titleEl?.textContent) || getMeta('og:title');

      const imageEl = sq(document, selectors.image) as HTMLImageElement | null;
      const image =
        imageEl?.getAttribute('data-src') ||
        imageEl?.getAttribute('data-lazy-src') ||
        imageEl?.getAttribute('src') ||
        getMeta('og:image');

      const descriptionEl = sq(document, selectors.description);
      const description = normalizeText(descriptionEl?.textContent) || getMeta('og:description');

      const genres = sqa(document, selectors.genres)
        .map((el) => normalizeText(el.textContent))
        // `.genres-list` renders the literal placeholder "Coming Soon" when the
        // series has no genres assigned, so treat it as "no genres" instead of
        // surfacing it as a real tag.
        .filter((value) => Boolean(value) && !/^coming soon$/i.test(value));

      let status = '';
      let rating = '';
      let author = '';
      let artist = '';
      let followers = '';

      const infoItems = sqa(document, selectors.infoItem);
      for (const item of infoItems) {
        const label = normalizeText(
          (sq(item, selectors.infoLabel) as HTMLElement | null)?.textContent,
        ).toLowerCase();
        const value = normalizeText(
          (sq(item, selectors.infoValue) as HTMLElement | null)?.textContent || item.textContent,
        );
        if (!label || !value) continue;
        if (label.includes('status')) status = value;
        if (label.includes('rating')) rating = value;
        if (label.includes('author')) author = value;
        if (label.includes('artist')) artist = value;
        if (label.includes('follow')) followers = value;
      }

      const chapterNodes = sqa(document, selectors.chapters);
      const chapterByKey = new Map<string, {
        chapterNumber: string;
        chapterTitle: string;
        chapterUrl: string;
        releaseDate: string;
      }>();

      for (const node of chapterNodes) {
        // `selectors.chapters` may match the anchor itself or a list item that
        // contains one; handle both shapes.
        const linkEl = (
          node.tagName === 'A' ? node : sq(node, selectors.chapterLink || 'a')
        ) as HTMLAnchorElement | null;
        const href = linkEl?.href ?? '';
        if (!href) continue;

        const rawTitle = normalizeText(linkEl?.textContent || node.textContent);
        // Prefer the number encoded in the URL when present: the visible label
        // can concatenate the number and the release date ("Chapter 32 2026-09-11").
        const hrefMatch = href.match(/chapter[=/](\d+(?:[.-]\d+)?)/i);
        const textMatch = rawTitle.match(/(?:chapter|ch\.?)\s*([0-9]+(?:\.[0-9]+)?)/i);
        const numberMatch = hrefMatch || textMatch;
        const chapterNumber = numberMatch ? numberMatch[1].replace('-', '.') : rawTitle;
        if (!chapterNumber) continue;

        const chapterTitle = rawTitle.replace(/^\s*read\s+/i, '').trim() || rawTitle;

        let releaseDate = '';
        if (numberMatch) {
          // Slice past the *numeric token* rather than the whole match: the
          // match can come from the URL ("chapter=32") and never appear in the
          // visible label, which would otherwise slice from the wrong offset.
          const token = numberMatch[1];
          const idx = rawTitle.toLowerCase().indexOf(token.toLowerCase());
          releaseDate = idx >= 0 ? normalizeText(rawTitle.slice(idx + token.length)) : '';
        }
        if (!releaseDate) {
          releaseDate = normalizeText((sq(node, selectors.chapterDate) as HTMLElement | null)?.textContent);
        }

        const key = `${chapterNumber}|${href}`;
        if (chapterByKey.has(key)) continue;
        chapterByKey.set(key, { chapterNumber, chapterTitle, chapterUrl: href, releaseDate });
      }

      const chapters = Array.from(chapterByKey.values());

      return { title, image, description, status, rating, genres, author, artist, followers, chapters };
    }, this.config.selectors.detail);

    const result: Manhwa = {
      id: url,
      title: details.title,
      description: details.description,
      image: details.image,
      headerForImage: { Referer: this.config.baseUrl },
      status: details.status || 'Unknown',
      rating: details.rating || undefined,
      genres: details.genres,
      chapters: details.chapters,
      followers: details.followers,
      author: details.author,
      artist: details.artist,
    };

        this.cache.set(cacheKey, result, 4 * 3600_000);
    return result;
  }

  /** ------------------------------------------------------------------ */
  /** CHAPTER (reader page → image list)                                 */
  /** ------------------------------------------------------------------ */
  async checkManhwaChapter(page: Page, url: string): Promise<ManhwaChapter> {
    const cacheKey = `chapter:${url}`;
    const cached = this.cache.get<ManhwaChapter>(cacheKey);
    if (cached && cached.length > 0) {
      return cached;
    }

    try {
      await optimizePage(page);
    } catch {
      // continue without optimization
    }

    await this.loadPage(page, url);
    await page.waitForSelector(this.config.selectors.chapter.images, {
      timeout: Math.min(15000, this.config.timeout),
    }).catch(() => undefined);

    // Demonic renders images lazily; scroll to trigger load.
    try {
      await page.evaluate(async () => {
        await new Promise<void>((resolve) => {
          let total = 0;
          const distance = 600;
          const timer = window.setInterval(() => {
            const { scrollHeight } = document.body;
            window.scrollBy(0, distance);
            total += distance;
            if (total >= scrollHeight - window.innerHeight) {
              window.clearInterval(timer);
              resolve();
            }
          }, 200);
        });
      });
    } catch {
      // scrolling locked
    }
        await this.sleep(800);

    const baseUrl = this.baseRoot();
    const rawImages = await page.evaluate((selectors, base) => {
      // Page images live at paths containing the series title, e.g.
      // `https://cdn.demoniclibs.com/Decide to Be a Villain/38/0.jpg?v=...`.
      // The raw DOM attribute keeps the spaces, so re-serialize through URL to
      // percent-encode them — otherwise server-side image fetches fail.
      const encodeUnsafe = (value: string) => {
        if (!/[\s<>"{}|\\^`]/.test(value)) return value;
        try {
          return new URL(value).toString();
        } catch {
          return value.replace(/ /g, '%20');
        }
      };

      const normalizeUrl = (src: string) => {
        if (!src) return '';
        if (src.startsWith('data:') || src.startsWith('blob:')) return '';
        if (src.startsWith('http')) return encodeUnsafe(src);
        if (src.startsWith('//')) return encodeUnsafe(`https:${src}`);
        const clean = src.startsWith('/') ? src : `/${src}`;
        return encodeUnsafe(`${base}${clean}`);
      };

      const results: string[] = [];
      const seen = new Set<string>();
      const push = (src: string) => {
        const normalized = normalizeUrl(src);
        if (normalized && !seen.has(normalized)) {
          seen.add(normalized);
          results.push(normalized);
        }
        return normalized;
      };

      const fromImages = (() => {
        if (!selectors.images) return [] as Element[];
        try {
          return Array.from(document.querySelectorAll(selectors.images));
        } catch {
          return [] as Element[];
        }
      })();
      fromImages.forEach((img) => {
        const el = img as HTMLImageElement;
        const srcFromSet =
          el.getAttribute('data-srcset') ||
          el.getAttribute('data-lazy-srcset') ||
          el.getAttribute('srcset');
        const src =
          el.getAttribute('data-src') ||
          el.getAttribute('data-lazy-src') ||
          el.getAttribute('data-original') ||
          el.getAttribute('data-orig-file') ||
          (srcFromSet
            ? srcFromSet.split(',').pop()?.trim().split(' ')[0] || ''
            : '') ||
          el.currentSrc ||
          el.getAttribute('src') ||
          '';
        push(src);
      });

      if (results.length === 0) {
        const win = window as unknown as {
          chapter_preloaded_images?: string[];
          ts_reader?: { params?: { sources?: Array<{ images?: string[]; source?: string[] }> } };
        };
        win.chapter_preloaded_images?.forEach((s) => push(s));
        win.ts_reader?.params?.sources?.forEach((source) => {
          source.images?.forEach((s) => push(s));
          source.source?.forEach((s) => push(s));
        });
      }

      if (results.length === 0) {
        const noscripts = Array.from(document.querySelectorAll('noscript'));
        for (const node of noscripts) {
          const html = node.innerHTML || '';
          const match = html.match(/src=["']([^"']+)["']/i) || html.match(/<img[^>]+src=["']([^"']+)["']/i);
          if (match?.[1]) push(match[1]);
        }
      }

      if (results.length === 0) {
        const html = document.documentElement?.innerHTML || '';
        html.match(/https?:\/\/[^"'\s)]+/g)?.forEach((url) => {
          if (/demoniclibs\.com|mangafirst\.org|readermc\.org/i.test(url)) push(url);
        });
      }
      return results;
    }, this.config.selectors.chapter, baseUrl);

    // The theme attaches an `onerror` handler that rewrites the image CDN host
    // from demoniclibs.com to librarydm.com whenever a page image fails to load.
    // That fires here because we block image requests during scraping, and
    // librarydm.com does not serve a valid TLS chain, so map the host back to
    // the canonical CDN before filtering.
    const canonicalize = (src: string) => {
      try {
        const parsed = new URL(src);
        if (/(^|\.)librarydm\.com$/i.test(parsed.hostname)) {
          parsed.hostname = parsed.hostname.replace(/librarydm\.com$/i, 'demoniclibs.com');
          return parsed.toString();
        }
        return src;
      } catch {
        return src;
      }
    };
    const images = rawImages.map(canonicalize);

    // Second-stage filter: the chapter page mixes page images with ad creatives and
    // icon sprites. Keep only images served from the configured content CDN(s);
    // if that would discard everything, keep the unfiltered list so a CDN change
    // degrades to "noisy" rather than "empty".
    const allowedHosts = (this.config.selectors.chapter.imageHosts || '')
      .split(',')
      .map((entry) => entry.trim().toLowerCase())
      .filter(Boolean);
    const filtered =
      allowedHosts.length === 0
        ? images
        : images.filter((src) => {
            try {
              const host = new URL(src).hostname.toLowerCase();
              return allowedHosts.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
            } catch {
              return false;
            }
          });
    const finalImages = filtered.length > 0 ? filtered : images;

    const result: ManhwaChapter = finalImages.map((src, index) => ({
      page: index + 1,
      img: src,
      headerForImage: this.config.baseUrl,
    }));

    if (result.length === 0) {
      console.warn('[DemonicScans] No chapter images found — page may have failed to render.');
    }

    this.cache.set(cacheKey, result, 2 * 3600_000);
    return result;
  }
}



