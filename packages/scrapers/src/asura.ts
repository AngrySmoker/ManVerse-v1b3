import type { Page } from 'puppeteer';
import type { Manhwa, ManhwaChapter, SearchResult } from '@manverse/core';
import { asuraScansConfig, AsuraScansConfig } from '../config/index.ts';
import type IScraper from './scraper.ts';
import { ScraperCache } from './cache.ts';

const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';

function decodeEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ');
}

function firstMatch(html: string, patterns: RegExp[]): string {
  for (const pattern of patterns) {
    const match = html.match(pattern);
    if (match?.[1]) return decodeEntities(match[1]).trim();
  }
  return '';
}

/**
 * Asura Scans scraper for the redesigned asurascans.com site.
 *
 * The site is fully server-rendered, so all operations use plain HTTP fetches
 * instead of driving a headless browser. This makes searches and chapter loads
 * dramatically faster and avoids browser-related flakiness.
 */
export default class AsuraScansScraper implements IScraper {
  config: AsuraScansConfig;
  private cache: ScraperCache;

  constructor(config: AsuraScansConfig = asuraScansConfig) {
    this.config = config;
    this.cache = new ScraperCache('asura');
  }

  /** Drops this scraper's internal cache (see `IScraper.clearCache`). */
  clearCache(): number {
    return this.cache.clear();
  }

  private async fetchText(url: string): Promise<string> {
    const response = await fetch(url, {
      headers: {
        'User-Agent': this.config.headers?.userAgent || USER_AGENT,
        Referer: this.config.headers?.referer || this.config.baseUrl,
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      redirect: 'follow',
      signal: AbortSignal.timeout(this.config.timeout ?? 30000),
    });
    if (!response.ok) {
      throw new Error(`Asura request failed (${response.status}) for ${url}`);
    }
    return await response.text();
  }

  async search(
    consumet: boolean,
    _page: Page,
    term: string,
    pageNumber: number = 1,
  ): Promise<SearchResult> {
    if (consumet) {
      throw new Error(`Consumet should not be activated for ${this.config.baseUrl}`);
    }

    const cacheKey = `search:${term}:${pageNumber}`;
    const cached = this.cache.get<SearchResult>(cacheKey);
    if (cached) {
      return cached;
    }

    const params = new URLSearchParams({ search: term });
    if (pageNumber > 1) {
      params.set('page', String(pageNumber));
    }
    const targetUrl = `${this.config.baseUrl}browse?${params.toString()}`;
    const html = await this.fetchText(targetUrl);

    // Collect unique series links in page order.
    const seriesLinks = Array.from(
      new Set(
        Array.from(html.matchAll(/href="(\/comics\/[^"?#/]+)"/g)).map(
          (match) => match[1],
        ),
      ),
    );

    const results = seriesLinks.map((link) => {
      const absolute = `${this.config.baseUrl}${link.replace(/^\//, '')}`;
      const slug = link.replace(/^\/comics\//, '');
      const anchorStart = html.indexOf(`href="${link}"`);
      const block =
        anchorStart >= 0 ? html.slice(anchorStart, anchorStart + 3000) : '';

      const cover =
        firstMatch(block, [
          /<img[^>]+src="(https:\/\/cdn\.asurascans\.com\/[^"]+\/covers\/[^"]+)"/i,
          /<img[^>]+src="([^"]+\/covers\/[^"]+)"/i,
          /<img[^>]+src="(https:[^"]+)"/i,
        ]) || '';

      const title =
        firstMatch(block, [
          /alt="([^"]{2,120})"/i,
          /<h[1-4][^>]*>([\s\S]{2,180}?)<\/h[1-4]>/i,
        ]) || slug.replace(/-[a-f0-9]{6,}$/i, '').replace(/-/g, ' ');

      return {
        id: absolute,
        title,
        altTitles: [],
        headerForImage: { Referer: this.config.baseUrl },
        image: cover,
        slug,
      };
    });

    const hasNextPage = new RegExp(
      `href="[^"]*[?&]page=${pageNumber + 1}[&"]`,
    ).test(html);

    const result: SearchResult = {
      currentPage: pageNumber,
      hasNextPage,
      results,
    };

    // Only cache successful non-empty results so transient failures or
    // markup changes never poison the cache with empty payloads.
    if (results.length > 0 || pageNumber > 1) {
      this.cache.set(cacheKey, result);
    }
    return result;
  }

  async checkManhwa(_page: Page, url: string): Promise<Manhwa> {
    if (!url.includes('/comics/')) {
      throw new Error(`Not a series URL: ${url}`);
    }

    const cacheKey = `details:${url}`;
    const cached = this.cache.get<Manhwa>(cacheKey);
    if (cached) {
      return cached;
    }

    const html = await this.fetchText(url);

    const title =
      firstMatch(html, [
        /<h1[^>]*>([\s\S]{2,200}?)<\/h1>/i,
        /<title>([\s\S]{2,200}?)<\/title>/i,
      ]).replace(/\s*-\s*Asura Scans\s*$/i, '') || 'Unknown series';

    const image =
      firstMatch(html, [
        /<img[^>]+src="(https:\/\/cdn\.asurascans\.com\/[^"]+\/covers\/[^"]+)"/i,
        /<img[^>]+src="([^"]+\/covers\/[^"]+)"/i,
      ]) || '';

    const status = firstMatch(html, [
      /<span[^>]*>\s*(Completo|Completed|Ongoing|Hiatus|Dropped|Cancelled)\s*<\/span>/i,
    ]).toLowerCase();

    // Author / artist are rendered as labelled links.
    const author = firstMatch(html, [
      /Author<\/span>\s*<\/div>\s*<a[^>]*>([^<]{1,120})<\/a>/i,
    ]);
    const artist = firstMatch(html, [
      /Artist<\/span>\s*<\/div>\s*<a[^>]*>([^<]{1,120})<\/a>/i,
    ]);

    const genres = Array.from(
      new Set(
        Array.from(
          html.matchAll(/href="\/browse\?genres=[a-z0-9-]+"[^>]*>\s*([A-Za-z][^<]{0,40}?)\s*<\/a>/g),
        ).map((match) => decodeEntities(match[1]).trim()),
      ),
    ).filter(Boolean);

    const description = firstMatch(html, [
      /<meta[^>]+name="description"[^>]+content="([^"]{20,800})"/i,
    ]);

    const chapterPaths = Array.from(
      new Set(
        Array.from(html.matchAll(/href="(\/comics\/[^"?#/]+\/chapter\/[^"?#/]+)"/g)).map(
          (match) => match[1],
        ),
      ),
    );

    const seriesPath = url.replace(/^https?:\/\/[^/]+\//, '').replace(/\/$/, '');
    const seriesSlug = seriesPath.replace(/^comics\//, '');
    const chapters = chapterPaths.map((chapterPath) => {
      const chapterNumber = chapterPath.split('/chapter/')[1] || '';
      const chapterUrl = `${this.config.baseUrl}${chapterPath.replace(/^\//, '')}`;
      return {
        chapterNumber,
        chapterTitle: `Chapter ${chapterNumber}`,
        chapterUrl,
      };
    });

    const manhwa: Manhwa = {
      id: url,
      title,
      description: decodeEntities(description),
      image,
      headerForImage: { Referer: this.config.baseUrl },
      status: status ? status.charAt(0).toUpperCase() + status.slice(1) : 'Unknown',
      genres,
      chapters,
      slug: seriesSlug,
      author,
      artist: artist || author,
      totalChapters: chapters.length,
    };

    // Never cache empty details (site changes would otherwise persist).
    if (chapters.length > 0) {
      this.cache.set(cacheKey, manhwa);
    }
    return manhwa;
  }

  async checkManhwaChapter(_page: Page, url: string): Promise<ManhwaChapter> {
    const cacheKey = `chapter:${url}`;
    const cached = this.cache.get<ManhwaChapter>(cacheKey);
    if (cached) {
      return cached;
    }

    const html = await this.fetchText(url);

    const images: string[] = [];
    for (const match of html.matchAll(/<img[^>]+>/g)) {
      const tag = match[0];
      if (!/data-page-index/i.test(tag)) continue;
      const src =
        tag.match(/src="(https:\/\/cdn\.asurascans\.com\/[^"]+\/chapters\/[^"]+)"/i)?.[1] ||
        tag.match(/data-src="([^"]+\/chapters\/[^"]+)"/i)?.[1] ||
        tag.match(/src="([^"]+)"/i)?.[1] ||
        '';
      if (src) {
        images.push(decodeEntities(src));
      }
    }
    // Server-rendered pages list pages in order; dedupe defensively.
    const uniqueImages = Array.from(new Set(images));

    const chapter: ManhwaChapter = uniqueImages.map((src, index) => ({
      page: index + 1,
      img: src,
      headerForImage: this.config.baseUrl,
    }));

    if (chapter.length === 0) {
      console.warn('No chapter images found. The page may have failed to load.');
    }

    if (chapter.length > 0) {
      this.cache.set(cacheKey, chapter, 30 * 60 * 1000);
    }
    return chapter;
  }
}
