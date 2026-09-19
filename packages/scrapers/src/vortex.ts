import type { Page } from 'puppeteer';
import type { Manhwa, ManhwaChapter, SearchResult } from '@manverse/core';
import { Providers } from '@manverse/core';
import { vortexScansConfig, type VortexScansConfig } from '../config/index.ts';
import type IScraper from './scraper.ts';
import { ScraperCache } from './cache.ts';
import { optimizePage } from './utils.ts';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';

/**
 * Vortex Scans scraper (vortexscans.org — Madara/WordPress manga theme).
 *
 * The site is Cloudflare-guarded and renders content via JavaScript, so every
 * operation runs through a headless browser. Selectors are configurable via
 * `vortex.config.ts` with broad Madara-theme fallbacks and tuned as needed.
 */
export default class VortexScansScraper implements IScraper {
  config: VortexScansConfig;
  private cache: ScraperCache;

  constructor(config: VortexScansConfig = vortexScansConfig) {
    this.config = config;
    this.cache = new ScraperCache('vortex');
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

  /**
   * Keeps chapter images clean: Vortex's reader mixes page images on the
   * storage CDN with UI icons / ad creatives served from other hosts
   * (e.g. `api.iconify.design`). When an image-host allowlist is configured,
   * restrict results to it; otherwise pass everything through.
   */
  private filterImagesByHost(images: string[]): string[] {
    const raw = this.config.selectors.chapter?.imageHosts || '';
    const allowed = raw.split(',').map((entry) => entry.trim().toLowerCase()).filter(Boolean);
    if (allowed.length === 0) return images;
    const filtered = images.filter((src) => {
      try {
        const host = new URL(src).hostname.toLowerCase();
        return allowed.some((entry) => host === entry || host.endsWith(`.${entry}`));
      } catch {
        return false;
      }
    });
    return filtered.length > 0 ? filtered : images;
  }

  private async isChallengePage(page: Page): Promise<boolean> {
    try {
      const title = await page.evaluate(() => document.title || '');
      const body = await page.evaluate(() => document.body?.innerText ?? '');
      return /just a moment|checking your browser|verify you are human|cloudflare|sorry, this page/is.test(`${title} ${body}`);
    } catch {
      // A Cloudflare interstitial redirects itself via JS, which can detach the
      // frame while the evaluate above is in flight. Treat that race as "still
      // challenged" so the caller keeps waiting instead of surfacing the opaque
      // "Attempted to use detached Frame" error.
      return true;
    }
  }

  private async passChallenge(page: Page): Promise<void> {
    const deadline = Date.now() + 25000;
    while (Date.now() < deadline) {
      if (page.isClosed()) return;
      // eslint-disable-next-line no-await-in-loop
      if (!(await this.isChallengePage(page))) return;
      // eslint-disable-next-line no-await-in-loop
      await this.sleep(2000);
      if (page.isClosed()) return;
      // The interstitial normally auto-redirects on its own; nudge it with a
      // reload only while it is still stuck. Frame-detach races are swallowed.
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

    // Navigate with a bounded wait. A navigation that never settles leaves the
    // main frame detached, and any later evaluate would surface as the opaque
    // "Attempted to use detached Frame" error — so fail loudly and early here
    // instead, which lets runQueuedWithRetry surface a real message.
    // Capped at 30s so navigation failures resolve before the page budget expires.
    const navTimeout = Math.max(15000, Math.min(this.config.timeout, 30000));
    let lastError: unknown = null;
    const attempts: Array<'domcontentloaded' | 'networkidle2'> = [
      'domcontentloaded',
      'networkidle2',
    ];
    let navigated = false;
    for (const waitUntil of attempts) {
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
        `${Providers.VortexScans}: could not load ${url} (${reason}). ` +
          'The site may be blocking this network/region.',
      );
    }

    if (await this.isChallengePage(page)) {
      await this.passChallenge(page);
    }
  }

  /** ------------------------------------------------------------------ */
  /** SEARCH                                                             */
  /** ------------------------------------------------------------------ */
  /**
   * Vortex has no server-rendered search page: `?s=` redirects to the homepage
   * and the UI searches through a JSON API (`api.vortexscans.org/api/query`).
   * Hit that API directly — no headless browser, no Cloudflare challenge, and
   * the response is already structured (id, title, cover, rating, chapters).
   */
  async search(
    consumet: boolean,
    _page: Page,
    term: string,
    pageNumber: number = 1,
  ): Promise<SearchResult> {
    if (consumet) {
      throw new Error(`Consumet is not supported for ${Providers.VortexScans}`);
    }

    const cacheKey = `search:${term}:${pageNumber}`;
    const cached = this.cache.get<SearchResult>(cacheKey);
    if (cached && cached.results.length > 0) {
      return cached;
    }

    const perPage = 24;
    const url = new URL('https://api.vortexscans.org/api/query');
    url.searchParams.set('searchTerm', term.trim());
    url.searchParams.set('perPage', String(perPage));
    url.searchParams.set('page', String(pageNumber));

    let response: Response;
    try {
      response = await fetch(url, {
        headers: {
          'User-Agent': this.config.headers?.userAgent || USER_AGENT,
          Accept: 'application/json',
        },
        signal: AbortSignal.timeout(20000),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(`${Providers.VortexScans}: search request failed (${reason})`);
    }
    if (!response.ok) {
      throw new Error(
        `${Providers.VortexScans}: search failed (HTTP ${response.status})`,
      );
    }

    const data = (await response.json()) as {
      posts?: Array<{
        slug: string;
        postTitle: string;
        featuredImage?: string | null;
        seriesStatus?: string | null;
        averageRating?: number | null;
        chapters?: Array<{ number?: number | string }>;
      }>;
      totalCount?: number;
    };

    const posts = data.posts ?? [];
    const totalCount = typeof data.totalCount === 'number' ? data.totalCount : posts.length;
    const base = this.baseRoot();

    const results = posts.map((post) => ({
      id: `${base}/series/${post.slug}`,
      title: post.postTitle,
      altTitles: [],
      headerForImage: { Referer: this.config.baseUrl },
      image: post.featuredImage || '',
      status: post.seriesStatus || '',
      chapters: post.chapters?.length ? String(post.chapters[0].number ?? '') : '',
      rating: post.averageRating ? String(post.averageRating) : undefined,
    }));

    const result: SearchResult = {
      currentPage: pageNumber,
      hasNextPage: pageNumber * perPage < totalCount,
      results,
    };

    if (result.results.length > 0) {
      this.cache.set(cacheKey, result, 4 * 3600_000);
    }
    return result;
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
      // fallback parse
    }

    // The chapter grid initially renders only the newest ~26 entries; a
    // "Show All" control expands it to the full list. Click every matching
    // control (there can be more than one) and let the grid settle.
    const expandSelector = this.config.selectors.detail.expandChapters;
    if (expandSelector) {
      try {
        const clicked = await page.evaluate((sel: string) => {
          let count = 0;
          const nodes = Array.from(document.querySelectorAll(sel));
          for (const node of nodes) {
            const label = (node.textContent || '').replace(/\s+/g, ' ').trim().toLowerCase();
            if (!/show all|view all|load more|see all|more chapters/.test(label)) continue;
            try {
              (node as HTMLElement).click();
              count += 1;
            } catch {
              // ignore individual click failures
            }
          }
          return count;
        }, expandSelector);
        if (clicked > 0) {
          await this.sleep(2500);
        }
      } catch {
        // Expansion is an enhancement; fall back to whatever is rendered.
      }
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

                    // Vortex's genre tags are filter anchors like "?genres=%2B3"; the list can
      // also contain non-genre badges (e.g. "+100 Chapter"). Drop those so only
      // real genres surface.
      const genres = sqa(document, selectors.genres)
        .map((el) => normalizeText(el.textContent))
        .filter((value) => {
          if (!value) return false;
          const v = value.toLowerCase();
          if (v === 'trending') return false;
          // Badge-style tags (e.g. "+100 Chapter", "+Popular") are not genres.
          if (v.startsWith('+')) return false;
          return true;
        });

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
        // `selectors.chapters` may match the anchor itself (this theme) or a
        // list item that contains one (generic themes). Handle both.
        const linkEl = (
          node.tagName === 'A' ? node : sq(node, selectors.chapterLink || 'a')
        ) as HTMLAnchorElement | null;
        const href = linkEl?.href ?? '';
        if (!href) continue;

        const rawTitle = normalizeText(linkEl?.textContent || node.textContent);
        // Prefer the number encoded in the URL (`/chapter-108`) because the
        // visible text concatenates the number and the relative date
        // (e.g. "Chapter 1087 days" == "Chapter 108" + "7 days").
        const hrefMatch = href.match(/chapter[-/](\d+(?:[.-]\d+)?)/i);
        const textMatch = rawTitle.match(/(?:chapter|ch\.?)\s*([0-9]+(?:\.[0-9]+)?)/i);
        const numberMatch = hrefMatch || textMatch;
        const chapterNumber = numberMatch ? numberMatch[1].replace('-', '.') : rawTitle;
        if (!chapterNumber) continue;

        // Strip a leading "Read " verb so titles stay tidy.
        const chapterTitle = rawTitle.replace(/^\s*read\s+/i, '').trim() || rawTitle;

        // The date is whatever trails the chapter number in the label.
        let releaseDate = '';
        if (numberMatch) {
          // Slice past the numeric token; the full match (e.g. "chapter-108")
          // won't appear verbatim in the label ("Chapter 1087 days"), so slice
          // after the numeric part instead.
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

  /** CHAPTER (reader page → image list) */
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
    const images = await page.evaluate((selectors, base) => {
      const normalizeUrl = (src: string) => {
        if (!src) return '';
        if (src.startsWith('data:') || src.startsWith('blob:')) return '';
        if (src.startsWith('http')) return src;
        if (src.startsWith('//')) return `https:${src}`;
        const clean = src.startsWith('/') ? src : `/${src}`;
        return `${base}${clean}`;
      };

      const results: string[] = [];
      const seen = new Set<string>();
      const push = (src: string) => {
        const norm = normalizeUrl(src);
        if (norm && !seen.has(norm)) {
          seen.add(norm);
          results.push(norm);
        }
        return norm;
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
          (srcFromSet ? srcFromSet.split(',').pop()?.trim().split(' ')[0] || '' : '') ||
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
          if (/storage\.vortexscans\.org/i.test(url)) push(url);
        });
      }
      return results;
    }, this.config.selectors.chapter, baseUrl);

                        const filteredImages = this.filterImagesByHost(images);
    const result: ManhwaChapter = filteredImages.map((src, index) => ({
      page: index + 1,
      img: src,
      headerForImage: this.config.baseUrl,
    }));

    if (result.length === 0) {
      console.warn('[VortexScans] No chapter images found — page may have failed to render.');
    }

    this.cache.set(cacheKey, result, 2 * 3600_000);
    return result;
  }
}



