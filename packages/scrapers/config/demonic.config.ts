import {
  type DemonicScansConfig,
  DEMONIC_SEARCH_SELECTOR_DEFAULTS,
  DEMONIC_DETAIL_SELECTOR_DEFAULTS,
  DEMONIC_CHAPTER_SELECTOR_DEFAULTS,
} from './types.ts';
import { Providers } from '@manverse/core';

/**
 * Demonic Scans Scraper Configuration
 * Manga-Demon WordPress theme. Images are rendered client-side via JS,
 * so the scraper runs through a Puppeteer page (see src/demonic.ts).
 */
export const demonicScansConfig: DemonicScansConfig = {
  name: Providers.DemonicScans,
  baseUrl: 'https://demonicscans.org/',
  timeout: 60000,
  retries: 3,
  headers: {
    referer: 'https://demonicscans.org/',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  },
  selectors: {
    search: { ...DEMONIC_SEARCH_SELECTOR_DEFAULTS },
    detail: { ...DEMONIC_DETAIL_SELECTOR_DEFAULTS },
    chapter: { ...DEMONIC_CHAPTER_SELECTOR_DEFAULTS },
  },
  output: {
    directory: 'demonic',
    fileExtension: '.jpg',
    filenamePadding: 3,
  },
};
