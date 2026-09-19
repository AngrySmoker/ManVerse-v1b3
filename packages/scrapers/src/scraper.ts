import type { Page } from 'puppeteer';
import type { SearchResult, Manhwa, ManhwaChapter } from '@manverse/core';
import type { ScraperConfig } from '../config/types.ts';

export default interface IScraper {
  config: ScraperConfig;

  search(
    consumet: boolean,
    page: Page,
    term: string,
    pageNumber?: number,
  ): Promise<SearchResult>;
  checkManhwa(page: Page, url: string): Promise<Manhwa>;
  checkManhwaChapter(page: Page, url: string): Promise<ManhwaChapter>;

  /**
   * Drops any cache the scraper keeps internally. Callers set `refresh: true`
   * when they want fresh provider data, and the service-level caches honour
   * that flag — this hook lets the same flag reach the per-scraper cache so a
   * stale payload cannot survive a refresh.
   */
  clearCache?(): number;
}
