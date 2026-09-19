import { Page } from 'puppeteer';

/**
 * Optimizes the puppeteer page by blocking unnecessary resources.
 * This can speed up scraping by 3x-10x.
 */
export async function optimizePage(page: Page): Promise<void> {
  await page.setRequestInterception(true);

  page.on('request', (req) => {
    const resourceType = req.resourceType();
    void (async () => {
      try {
        if (req.isInterceptResolutionHandled?.()) return;
        if (['image', 'stylesheet', 'font', 'media'].includes(resourceType)) {
          await req.abort();
          return;
        }
        await req.continue();
      } catch {
        // Ignore interception races — Puppeteer throws "Request is already
        // handled!" when a concurrent handler wins the race.
      }
    })();
  });
}
