/**
 * Selector helpers shared by the Puppeteer-backed scrapers.
 *
 * Config selectors are tuneable strings and several are legitimately empty (for
 * example `search.rating` on themes that expose no score). Passing an empty
 * string to `querySelector` throws a SyntaxError inside `page.evaluate`, which
 * aborts the whole scrape. These helpers treat an empty selector as "no element"
 * rather than an error.
 *
 * IMPORTANT: `page.evaluate` callbacks are serialized by Puppeteer and run in the
 * browser, so imported functions are NOT in scope there. The in-page helpers are
 * therefore exported as source text (`SELECTOR_HELPERS_SOURCE`) and inlined at
 * the top of each evaluate callback. The Node-side helpers below are for use in
 * the scraper classes themselves.
 */

/** Collapse whitespace and trim; `''` for null/undefined. */
export function collapseText(value?: string | null): string {
  return value?.replace(/\s+/g, ' ').trim() ?? '';
}

/** Resolve a possibly-relative URL against a base; drop inline data URLs. */
export function absolutizeUrl(src: string | null | undefined, base: string): string {
  if (!src) return '';
  if (src.startsWith('data:') || src.startsWith('blob:')) return '';
  if (src.startsWith('http')) return src;
  if (src.startsWith('//')) return `https:${src}`;
  const clean = src.startsWith('/') ? src : `/${src}`;
  return `${base}${clean}`;
}

/**
 * Source text for the in-page helpers. Inline this verbatim at the top of a
 * `page.evaluate` callback body to get `sq`, `sqa`, `sclosest`, `normText`,
 * `normUrl` and `bestImg` in scope.
 */
export const SELECTOR_HELPERS_SOURCE = `
  const sq = (root, selector) => {
    if (!root || !selector) return null;
    try { return root.querySelector(selector); } catch (e) { return null; }
  };
  const sqa = (root, selector) => {
    if (!root || !selector) return [];
    try { return Array.from(root.querySelectorAll(selector)); } catch (e) { return []; }
  };
  const sclosest = (el, selector) => {
    if (!el || !selector) return null;
    try { return el.closest(selector); } catch (e) { return null; }
  };
  const normText = (v) => (v == null ? '' : String(v).replace(/\\s+/g, ' ').trim());
  const normUrl = (src, base) => {
    if (!src) return '';
    if (src.startsWith('data:') || src.startsWith('blob:')) return '';
    if (src.startsWith('http')) return src;
    if (src.startsWith('//')) return 'https:' + src;
    return base + (src.startsWith('/') ? src : '/' + src);
  };
  const bestImg = (img) => {
    if (!img) return '';
    const srcset = img.getAttribute('data-srcset') || img.getAttribute('data-lazy-srcset') || img.getAttribute('srcset');
    return img.getAttribute('data-src')
      || img.getAttribute('data-lazy-src')
      || img.getAttribute('data-original')
      || img.getAttribute('data-orig-file')
      || (srcset ? (srcset.split(',').pop() || '').trim().split(' ')[0] : '')
      || img.currentSrc
      || img.getAttribute('src')
      || '';
  };
`;
