import {
  type VortexScansConfig,
  VORTEX_SEARCH_SELECTOR_DEFAULTS,
  VORTEX_DETAIL_SELECTOR_DEFAULTS,
  VORTEX_CHAPTER_SELECTOR_DEFAULTS,
} from './types.ts';
import { Providers } from '@manverse/core';

/**
 * Vortex Scans Scraper Configuration
 * Madara/WordPress theme; Cloudflare-guarded so it renders via Puppeteer.
 * Selectors use broad theme fallbacks (tunable in types.ts defaults).
 */
export const vortexScansConfig: VortexScansConfig = {
  name: Providers.VortexScans,
  baseUrl: 'https://vortexscans.org/',
  timeout: 60000,
  retries: 3,
  headers: {
    referer: 'https://vortexscans.org/',
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  },
  selectors: {
    search: { ...VORTEX_SEARCH_SELECTOR_DEFAULTS },
    detail: { ...VORTEX_DETAIL_SELECTOR_DEFAULTS },
    chapter: { ...VORTEX_CHAPTER_SELECTOR_DEFAULTS },
  },
  output: {
    directory: 'vortex',
    fileExtension: '.jpg',
    filenamePadding: 3,
  },
};
