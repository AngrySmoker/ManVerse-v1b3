import { z } from 'zod';
import { Providers, NetworkConfigSchema } from '@manverse/core';

export const ScraperConfigSchema = NetworkConfigSchema.extend({
  baseUrl: z.string(),
});

export const AsuraScansConfigSchema = ScraperConfigSchema.extend({
  // the name has to be one of the provider and that is asurascans
  name: z.literal(Providers.AsuraScans),
  selectors: z
    .object({
      // Search page selectors
      search: z
        .object({
          resultContainer: z.string().default('div a[href^="series/"]'),
          nextButton: z.string().default('a'),
          previousButton: z.string().default('a'),
          // Search result structure selectors (for parsing nested DOM)
          structure: z
            .object({
              firstDiv: z.string().default('div'),
              innerDiv: z.string().default('div'),
              scopeDiv: z.string().default(':scope > div'),
              statusSpan: z.string().default('span'),
              image: z.string().default('img'),
              spans: z.string().default('span'),
              ratingText: z.string().default('span.ml-1'),
            })
            .default({
              firstDiv: 'div',
              innerDiv: 'div',
              scopeDiv: ':scope > div',
              statusSpan: 'span',
              image: 'img',
              spans: 'span',
              ratingText: 'span.ml-1',
            }),
          // Pagination patterns
          pagination: z
            .object({
              nextButtonText: z.string().default('Next'),
              previousButtonText: z.string().default('Previous'),
            })
            .default({
              nextButtonText: 'Next',
              previousButtonText: 'Previous',
            }),
        })
        .default({
          resultContainer: 'div a[href^="series/"]',
          nextButton: 'a',
          previousButton: 'a',
          structure: {
            firstDiv: 'div',
            innerDiv: 'div',
            scopeDiv: ':scope > div',
            statusSpan: 'span',
            image: 'img',
            spans: 'span',
            ratingText: 'span.ml-1',
          },
          pagination: {
            nextButtonText: 'Next',
            previousButtonText: 'Previous',
          },
        }),
      // Manhwa detail page selectors
      detail: z
        .object({
          title: z
            .string()
            .default(
              'h3.hover\\:text-themecolor.cursor-pointer.text-white.text-sm.shrink-0.w-\\[calc\\(100\\%-120px\\)\\].truncate',
            ),
          image: z.string().default('img[alt="poster"]'),
          status: z.string().default('h3.text-sm.text-\\[\\#A2A2A2\\]'),
          rating: z.string().default('span.ml-1.text-xs'),
          followers: z.string().default('p.text-\\[\\#A2A2A2\\].text-\\[13px\\]'),
          genres: z.string().default('.bg-\\[\\#343434\\].text-white.hover\\:text-themecolor'),
          chapters: z.string().default('div.pl-4.py-2.border.rounded-md'),
          gridElements: z.string().default('.grid.grid-cols-1.md\\:grid-cols-2 h3'),
          // Synopsis selectors
          synopsisHeading: z.string().default('h3'),
          // Chapter item structure
          chapterLink: z.string().default('a'),
          chapterTitle: z.string().default('h3'),
          chapterDate: z.string().default('h3.text-xs.text-\\[\\#A2A2A2\\]'),
        })
        .default({
          title:
            'h3.hover\\:text-themecolor.cursor-pointer.text-white.text-sm.shrink-0.w-\\[calc\\(100\\%-120px\\)\\].truncate',
          image: 'img[alt="poster"]',
          status: 'h3.text-sm.text-\\[\\#A2A2A2\\]',
          rating: 'span.ml-1.text-xs',
          followers: 'p.text-\\[\\#A2A2A2\\].text-\\[13px\\]',
          genres: '.bg-\\[\\#343434\\].text-white.hover\\:text-themecolor',
          chapters: 'div.pl-4.py-2.border.rounded-md',
          gridElements: '.grid.grid-cols-1.md\\:grid-cols-2 h3',
          synopsisHeading: 'h3',
          chapterLink: 'a',
          chapterTitle: 'h3',
          chapterDate: 'h3.text-xs.text-\\[\\#A2A2A2\\]',
        }),
      // Chapter page selectors
      chapter: z
        .object({
          images: z.string().default('img.object-cover.mx-auto'),
        })
        .default({
          images: 'img.object-cover.mx-auto',
        }),
    })
    .default({
      search: {
        resultContainer: 'div a[href^="series/"]',
        nextButton: 'a',
        previousButton: 'a',
        structure: {
          firstDiv: 'div',
          innerDiv: 'div',
          scopeDiv: ':scope > div',
          statusSpan: 'span',
          image: 'img',
          spans: 'span',
          ratingText: 'span.ml-1',
        },
        pagination: {
          nextButtonText: 'Next',
          previousButtonText: 'Previous',
        },
      },
      detail: {
        title:
          'h3.hover\\:text-themecolor.cursor-pointer.text-white.text-sm.shrink-0.w-\\[calc\\(100\\%-120px\\)\\].truncate',
        image: 'img[alt="poster"]',
        status: 'h3.text-sm.text-\\[\\#A2A2A2\\]',
        rating: 'span.ml-1.text-xs',
        followers: 'p.text-\\[\\#A2A2A2\\].text-\\[13px\\]',
        genres: '.bg-\\[\\#343434\\].text-white.hover\\:text-themecolor',
        chapters: 'div.pl-4.py-2.border.rounded-md',
        gridElements: '.grid.grid-cols-1.md\\:grid-cols-2 h3',
        synopsisHeading: 'h3',
        chapterLink: 'a',
        chapterTitle: 'h3',
        chapterDate: 'h3.text-xs.text-\\[\\#A2A2A2\\]',
      },
      chapter: {
        images: 'img.object-cover.mx-auto',
      },
    }),
  // Output configuration for downloaded files
  output: z
    .object({
      directory: z.string().default('man'),
      fileExtension: z.string().default('.webp'),
      filenamePadding: z.number().default(3),
    })
    .default({
      directory: 'man',
      fileExtension: '.webp',
      filenamePadding: 3,
    }),
});

export const ToonilyConfigSchema = ScraperConfigSchema.extend({
  name: z.literal(Providers.Toonily),
  selectors: z
    .object({
      search: z
        .object({
          resultContainer: z
            .string()
            .default(
              '.page-item-detail, .page-item-detail.manga, .manga-item, .post-content, .row.c-tabs-item, .c-tabs-item__content',
            ),
          link: z.string().default('.item-thumb a, .post-title a, a[href*="/serie/"]'),
          image: z.string().default('.item-thumb img, img'),
          title: z.string().default('.post-title a, .post-title h3 a, h3 a, h4 a, a'),
          rating: z
            .string()
            .default('[property="ratingValue"], #averagerate, .post-total-rating, .score, .rating'),
          chapters: z
            .string()
            .default('.chapter, .post-total-chapter, .chapter-item, .latest-chapter, .chapters'),
          nextButton: z
            .string()
            .default('a.next, a.page-numbers.next, a[rel="next"], a.pagination-next'),
        })
        .default({
          resultContainer:
            '.page-item-detail, .page-item-detail.manga, .manga-item, .post-content, .row.c-tabs-item, .c-tabs-item__content',
          link: '.item-thumb a, .post-title a, a[href*="/serie/"]',
          image: '.item-thumb img, img',
          title: '.post-title a, .post-title h3 a, h3 a, h4 a, a',
          rating: '[property="ratingValue"], #averagerate, .post-total-rating, .score, .rating',
          chapters: '.chapter, .post-total-chapter, .chapter-item, .latest-chapter, .chapters',
          nextButton: 'a.next, a.page-numbers.next, a[rel="next"], a.pagination-next',
        }),
      detail: z
        .object({
          title: z.string().default('h1, .post-title h1, .manga-title h1'),
          image: z.string().default('.summary_image img, .summary_image a img, .summary_image img'),
          description: z
            .string()
            .default('.description-summary, .summary__content, .summary__content p'),
          genres: z
            .string()
            .default('.genres-content a, .genres a, .tags-content a, .summary-content a[rel="tag"]'),
          infoItem: z.string().default('.post-content_item, .summary-list li, .manga-info-row'),
          infoLabel: z.string().default('.summary-heading, .summary-label, .info-label'),
          infoValue: z.string().default('.summary-content, .summary-value, .info-value'),
          chapters: z
            .string()
            .default('li.wp-manga-chapter, .listing-chapters_wrap li, .chapter-list li'),
          chapterLink: z.string().default('a'),
          chapterDate: z
            .string()
            .default('.chapter-release-date, .chapter-release, .chapter-time, .post-on'),
        })
        .default({
          title: 'h1, .post-title h1, .manga-title h1',
          image: '.summary_image img, .summary_image a img, .summary_image img',
          description: '.description-summary, .summary__content, .summary__content p',
          genres: '.genres-content a, .genres a, .tags-content a, .summary-content a[rel="tag"]',
          infoItem: '.post-content_item, .summary-list li, .manga-info-row',
          infoLabel: '.summary-heading, .summary-label, .info-label',
          infoValue: '.summary-content, .summary-value, .info-value',
          chapters: 'li.wp-manga-chapter, .listing-chapters_wrap li, .chapter-list li',
          chapterLink: 'a',
          chapterDate: '.chapter-release-date, .chapter-release, .chapter-time, .post-on',
        }),
      chapter: z
        .object({
          images: z.string().default('.reading-content img, .wp-manga-chapter-img img, img'),
        })
        .default({
          images: '.reading-content img, .wp-manga-chapter-img img, img',
        }),
    })
    .default({
      search: {
        resultContainer:
          '.page-item-detail, .c-tabs-item__content, .manga-item, .post-content, .row.c-tabs-item',
        link: 'a[href*="/serie/"]',
        image: 'img',
        title: 'h3, h4, a',
        rating: '.post-total-rating, .score, .rating',
        chapters: '.chapter, .post-total-chapter, .chapter-item',
        nextButton: 'a.next, a.page-numbers.next, a[rel="next"], a.pagination-next',
      },
      detail: {
        title: 'h1, .post-title h1, .manga-title h1',
        image: '.summary_image img, .summary_image a img, .summary_image img',
        description: '.description-summary, .summary__content, .summary__content p',
        genres: '.genres-content a, .genres a, .tags-content a, .summary-content a[rel="tag"]',
        infoItem: '.post-content_item, .summary-list li, .manga-info-row',
        infoLabel: '.summary-heading, .summary-label, .info-label',
        infoValue: '.summary-content, .summary-value, .info-value',
        chapters: 'li.wp-manga-chapter, .listing-chapters_wrap li, .chapter-list li',
        chapterLink: 'a',
        chapterDate: '.chapter-release-date, .chapter-release, .chapter-time, .post-on',
      },
      chapter: {
        images: '.reading-content img, .wp-manga-chapter-img img, img',
      },
    }),
  output: z
    .object({
      directory: z.string().default('toonily'),
      fileExtension: z.string().default('.jpg'),
      filenamePadding: z.number().default(3),
    })
    .default({
      directory: 'toonily',
      fileExtension: '.jpg',
      filenamePadding: 3,
    }),
});

export const MangaGGConfigSchema = ScraperConfigSchema.extend({
  name: z.literal(Providers.MangaGG),
  selectors: z
    .object({
      search: z
        .object({
          resultContainer: z
            .string()
            .default(
              '.c-tabs-item__content, .page-item-detail, .page-item-detail.manga, .c-tabs-item__content .row',
            ),
          link: z.string().default('a[href*="/comic/"]'),
          image: z.string().default('.item-thumb img, img'),
          title: z.string().default('.post-title a, .post-title h3 a, h3 a, h4 a'),
          rating: z
            .string()
            .default('[property="ratingValue"], #averagerate, .post-total-rating, .score, .rating'),
          chapters: z
            .string()
            .default('.latest-chap a, .latest-chapter a, .chapter a, .chapter-item a, .latest-chapter'),
          nextButton: z
            .string()
            .default('a.next, a.page-numbers.next, a[rel="next"], a.pagination-next'),
        })
        .default({
          resultContainer:
            '.c-tabs-item__content, .page-item-detail, .page-item-detail.manga, .c-tabs-item__content .row',
          link: 'a[href*="/comic/"]',
          image: '.item-thumb img, img',
          title: '.post-title a, .post-title h3 a, h3 a, h4 a',
          rating: '[property="ratingValue"], #averagerate, .post-total-rating, .score, .rating',
          chapters: '.latest-chap a, .latest-chapter a, .chapter a, .chapter-item a, .latest-chapter',
          nextButton: 'a.next, a.page-numbers.next, a[rel="next"], a.pagination-next',
        }),
      detail: z
        .object({
          title: z.string().default('h1, .post-title h1, .manga-title h1'),
          image: z.string().default('.summary_image img, .summary_image a img, .manga-thumbnail img'),
          description: z
            .string()
            .default('.summary__content, .summary__content p, .description-summary'),
          genres: z
            .string()
            .default('.genres-content a, .genres a, .tags-content a, .summary-content a[rel="tag"]'),
          infoItem: z.string().default('.post-content_item, .summary-list li, .manga-info-row'),
          infoLabel: z.string().default('.summary-heading, .summary-label, .info-label'),
          infoValue: z.string().default('.summary-content, .summary-value, .info-value'),
          chapters: z
            .string()
            .default('li.wp-manga-chapter, .listing-chapters_wrap li, .chapter-list li'),
          chapterLink: z.string().default('a'),
          chapterDate: z
            .string()
            .default('.chapter-release-date, .chapter-release, .chapter-time, .post-on'),
        })
        .default({
          title: 'h1, .post-title h1, .manga-title h1',
          image: '.summary_image img, .summary_image a img, .manga-thumbnail img',
          description: '.summary__content, .summary__content p, .description-summary',
          genres: '.genres-content a, .genres a, .tags-content a, .summary-content a[rel="tag"]',
          infoItem: '.post-content_item, .summary-list li, .manga-info-row',
          infoLabel: '.summary-heading, .summary-label, .info-label',
          infoValue: '.summary-content, .summary-value, .info-value',
          chapters: 'li.wp-manga-chapter, .listing-chapters_wrap li, .chapter-list li',
          chapterLink: 'a',
          chapterDate: '.chapter-release-date, .chapter-release, .chapter-time, .post-on',
        }),
      chapter: z
        .object({
          images: z.string().default('.reading-content img, .wp-manga-chapter-img img, img'),
        })
        .default({
          images: '.reading-content img, .wp-manga-chapter-img img, img',
        }),
    })
    .default({
      search: {
        resultContainer:
          '.c-tabs-item__content, .page-item-detail, .page-item-detail.manga, .c-tabs-item__content .row',
        link: 'a[href*="/comic/"]',
        image: '.item-thumb img, img',
        title: '.post-title a, .post-title h3 a, h3 a, h4 a',
        rating: '[property="ratingValue"], #averagerate, .post-total-rating, .score, .rating',
        chapters: '.latest-chap a, .latest-chapter a, .chapter a, .chapter-item a, .latest-chapter',
        nextButton: 'a.next, a.page-numbers.next, a[rel="next"], a.pagination-next',
      },
      detail: {
        title: 'h1, .post-title h1, .manga-title h1',
        image: '.summary_image img, .summary_image a img, .manga-thumbnail img',
        description: '.summary__content, .summary__content p, .description-summary',
        genres: '.genres-content a, .genres a, .tags-content a, .summary-content a[rel="tag"]',
        infoItem: '.post-content_item, .summary-list li, .manga-info-row',
        infoLabel: '.summary-heading, .summary-label, .info-label',
        infoValue: '.summary-content, .summary-value, .info-value',
        chapters: 'li.wp-manga-chapter, .listing-chapters_wrap li, .chapter-list li',
        chapterLink: 'a',
        chapterDate: '.chapter-release-date, .chapter-release, .chapter-time, .post-on',
      },
      chapter: {
        images: '.reading-content img, .wp-manga-chapter-img img, img',
      },
    }),
  output: z
    .object({
      directory: z.string().default('mangagg'),
      fileExtension: z.string().default('.jpg'),
      filenamePadding: z.number().default(3),
    })
    .default({
      directory: 'mangagg',
      fileExtension: '.jpg',
      filenamePadding: 3,
    }),
});

export const MangaFireConfigSchema = ScraperConfigSchema.extend({
  name: z.literal(Providers.MangaFire),
  selectors: z
    .object({
      search: z
        .object({
          form: z.string().default('form[action="filter"]'),
          keywordInput: z.string().default('input[name="keyword"]'),
          resultContainer: z.string().default('.unit'),
          link: z.string().default('a[href^="/manga/"]'),
          image: z.string().default('a.poster img, img'),
          title: z.string().default('.info > a, .info a'),
          rating: z.string().default('.live-score, .rating, .score'),
          chapters: z.string().default('.content[data-name="chap"]'),
          nextButton: z.string().default('a[rel="next"], a.next'),
        })
        .default({
          form: 'form[action="filter"]',
          keywordInput: 'input[name="keyword"]',
          resultContainer: '.unit',
          link: 'a[href^="/manga/"]',
          image: 'a.poster img, img',
          title: '.info > a, .info a',
          rating: '.live-score, .rating, .score',
          chapters: '.content[data-name="chap"]',
          nextButton: 'a[rel="next"], a.next',
        }),
      detail: z
        .object({
          title: z.string().default('h1[itemprop="name"], h1'),
          image: z.string().default('.poster img[itemprop="image"], .poster img'),
          description: z.string().default('.description'),
          status: z.string().default('.info p'),
          rating: z.string().default('.rating-box .live-score'),
          metaItem: z.string().default('.meta > div'),
          metaLabel: z.string().default('.meta > div > span:first-child'),
          metaValue: z.string().default('.meta > div > span:last-child'),
          genres: z.string().default('.meta a[href^="/genre/"]'),
          chapters: z.string().default('.list-body ul.scroll-sm li.item'),
          chapterLink: z.string().default('a'),
          chapterTitle: z.string().default('span'),
          chapterDate: z.string().default('span:nth-of-type(2)'),
        })
        .default({
          title: 'h1[itemprop="name"], h1',
          image: '.poster img[itemprop="image"], .poster img',
          description: '.description',
          status: '.info p',
          rating: '.rating-box .live-score',
          metaItem: '.meta > div',
          metaLabel: '.meta > div > span:first-child',
          metaValue: '.meta > div > span:last-child',
          genres: '.meta a[href^="/genre/"]',
          chapters: '.list-body ul.scroll-sm li.item',
          chapterLink: 'a',
          chapterTitle: 'span',
          chapterDate: 'span:nth-of-type(2)',
        }),
      chapter: z
        .object({
          images: z.string().default('img'),
        })
        .default({
          images: 'img',
        }),
    })
    .default({
      search: {
        form: 'form[action="filter"]',
        keywordInput: 'input[name="keyword"]',
        resultContainer: '.unit',
        link: 'a[href^="/manga/"]',
        image: 'a.poster img, img',
        title: '.info > a, .info a',
        rating: '.live-score, .rating, .score',
        chapters: '.content[data-name="chap"]',
        nextButton: 'a[rel="next"], a.next',
      },
      detail: {
        title: 'h1[itemprop="name"], h1',
        image: '.poster img[itemprop="image"], .poster img',
        description: '.description',
        status: '.info p',
        rating: '.rating-box .live-score',
        metaItem: '.meta > div',
        metaLabel: '.meta > div > span:first-child',
        metaValue: '.meta > div > span:last-child',
        genres: '.meta a[href^="/genre/"]',
        chapters: '.list-body ul.scroll-sm li.item',
        chapterLink: 'a',
        chapterTitle: 'span',
        chapterDate: 'span:nth-of-type(2)',
      },
      chapter: {
        images: 'img',
      },
    }),
  output: z
    .object({
      directory: z.string().default('mangafire'),
      fileExtension: z.string().default('.jpg'),
      filenamePadding: z.number().default(3),
    })
    .default({
      directory: 'mangafire',
      fileExtension: '.jpg',
      filenamePadding: 3,
    }),
});

// ---------------------------------------------------------------------------
// Demonic Scans config schema (Manga-Demon WordPress theme).
// Series pages: /manga/{slug}; chapter reader uses JS to render images
// (loaded from demoniclibs.com) so this scraper runs in a browser context.
// ---------------------------------------------------------------------------
export const DEMONIC_SEARCH_SELECTOR_DEFAULTS = {
  searchUrl: '/newmangalist.php',
  resultContainer: '.col-1 , .serie-list, .c-tabs-item__content, .post-content',
  link: 'a[href*="/manga/"]',
  image: 'img, .thumb img',
  title: '.title, .post-title a, a, h3',
  chapters: '.chapter, .latest-chap, .chapter-item',
  rating: '',
  nextButton: 'a.next, a.page-numbers.next, a[rel="next"]',
} as const;

export const DEMONIC_DETAIL_SELECTOR_DEFAULTS = {
  title: '#manga-info-rightColumn h1, h1',
  image: 'img.border-box, .manga-info-poster img, #manga-info-rightColumn img',
  description: '.manga-summary, #manga-info-rightColumn p, .summary',
  genres: '.genres-list li, .genres-content a, .genres a',
  // The theme renders each metadata row as `#manga-info-stats > .flex.flex-row`
  // holding two `<li>`s: the label (Author/Rating/Status/...) then the value.
  infoItem: '#manga-info-stats .flex.flex-row, #manga-info-stats > div, #manga-info-rightColumn .manga-info-row',
  infoLabel: 'li:first-child, .summary-heading, .summary-label, .info-label',
  infoValue: 'li:nth-child(2), .summary-content, .summary-value, .info-value',
  chapters: '#chapters-list li, li.wp-manga-chapter, .chapter-list li',
  chapterLink: 'a',
  chapterDate: 'span, .chapter-time, .post-on',
} as const;

export const DEMONIC_CHAPTER_SELECTOR_DEFAULTS = {
  // Manga-Demon renders each page as `img.imgholder` inside `div.main-width.center-m`.
  // The bare `img` catch-all is intentionally NOT used here: it pulls in the site
  // logo, ad creatives and icon sprites (see `imageHosts` for the second filter).
  images: 'div.main-width.center-m img.imgholder, img.imgholder, img.chapter-img, .reading-content img',
  // Chapter pages are served from `cdn.demoniclibs.com`. The site's `onerror`
  // handler rewrites that host to `librarydm.com`, which `canonicalize()` in
  // src/demonic.ts maps back, so only the canonical host belongs here.
  imageHosts: 'demoniclibs.com',
} as const;

export const DemonicScansConfigSchema = ScraperConfigSchema.extend({
  name: z.literal(Providers.DemonicScans),
  baseUrl: z.string(),
  selectors: z
    .object({
      search: z
        .object({
          searchUrl: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.searchUrl),
          resultContainer: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.resultContainer),
          link: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.link),
          image: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.image),
          title: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.title),
          chapters: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.chapters),
          rating: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.rating),
          nextButton: z.string().default(DEMONIC_SEARCH_SELECTOR_DEFAULTS.nextButton),
        })
        .default({ ...DEMONIC_SEARCH_SELECTOR_DEFAULTS }),
      detail: z
        .object({
          title: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.title),
          image: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.image),
          description: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.description),
          genres: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.genres),
          infoItem: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.infoItem),
          infoLabel: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.infoLabel),
          infoValue: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.infoValue),
          chapters: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.chapters),
          chapterLink: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.chapterLink),
          chapterDate: z.string().default(DEMONIC_DETAIL_SELECTOR_DEFAULTS.chapterDate),
        })
        .default({ ...DEMONIC_DETAIL_SELECTOR_DEFAULTS }),
      chapter: z
        .object({
          images: z.string().default(DEMONIC_CHAPTER_SELECTOR_DEFAULTS.images),
          imageHosts: z.string().default(DEMONIC_CHAPTER_SELECTOR_DEFAULTS.imageHosts),
        })
        .default({ ...DEMONIC_CHAPTER_SELECTOR_DEFAULTS }),
    })
    .default({
      search: { ...DEMONIC_SEARCH_SELECTOR_DEFAULTS },
      detail: { ...DEMONIC_DETAIL_SELECTOR_DEFAULTS },
      chapter: { ...DEMONIC_CHAPTER_SELECTOR_DEFAULTS },
    }),
  output: z
    .object({
      directory: z.string().default('demonic'),
      fileExtension: z.string().default('.jpg'),
      filenamePadding: z.number().default(3),
    })
    .default({
      directory: 'demonic',
      fileExtension: '.jpg',
      filenamePadding: 3,
    }),
});

// ---------------------------------------------------------------------------
// Vortex Scans config schema (Madara/WordPress theme; CF-guarded).
// Uses broad selector fallbacks so it can be tuned per-theme without code edits.
//
// NOTE: every nested field carries its own Zod default, which means the derived
// *output* type has all fields required. Object-level `.default({})` therefore
// does not typecheck — the full expanded object must be supplied. These shared
// constants keep the field defaults and the object defaults from drifting apart.
// ---------------------------------------------------------------------------
export const VORTEX_SEARCH_SELECTOR_DEFAULTS = {
  resultContainer: 'div[class*="rounded"], .page-item-detail, .manga-item, .c-tabs-item__content',
  link: 'a[href*="/series/"]',
  image: 'img',
   // Vortex's search/series cards render the title in a Tailwind `font-bold`
   // heading div (not h3/h4/post-title), and the anchor's textContent also
   // concatenates chapter/genre badges — so scope the title to the heading node.
  title: '.font-bold, h3, h4, .post-title, .title',
  chapters: '.chapter, .latest-chapter, .chapter-item',
  rating: '',
  nextButton: 'a.next, a.page-numbers.next, a[rel="next"], a.pagination-next',
} as const;

export const VORTEX_DETAIL_SELECTOR_DEFAULTS = {
  title: 'h1',
  image: '.poster img, img[itemprop="image"], img[alt]',
  description: '.description-summary, .summary__content, .description',
    // Genres are rendered as filter-tag anchors (`?genres=%2B3` → "Shounen").
  genres: 'a[href*="genres="]',
  infoItem: 'dl > div, .post-content_item, .summary-list li',
  infoLabel: 'dt, .summary-heading, .summary-label',
  infoValue: 'dd, .summary-content, .summary-value',
  chapters: 'a[href*="/chapter-"], li.wp-manga-chapter, .chapter-list li',
  chapterLink: 'a',
  chapterDate: '',
  // The chapter grid renders only the newest ~26 entries until "Show All" is
  // clicked; the scraper clicks this control before parsing the full list.
  expandChapters: 'button',
} as const;

export const VORTEX_CHAPTER_SELECTOR_DEFAULTS = {
  images: '.reading-content img, .wp-manga-chapter-img img, .chapter-img',
  // Page images live on the storage CDN. The bare `img` catch-all was removed
  // because it also matched the `api.iconify.design` icon sprites used by the UI.
  imageHosts: 'storage.vortexscans.org',
} as const;

export const VortexScansConfigSchema = ScraperConfigSchema.extend({
  name: z.literal(Providers.VortexScans),
  baseUrl: z.string(),
  selectors: z
    .object({
      search: z
        .object({
          resultContainer: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.resultContainer),
          link: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.link),
          image: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.image),
          title: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.title),
          chapters: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.chapters),
          rating: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.rating),
          nextButton: z.string().default(VORTEX_SEARCH_SELECTOR_DEFAULTS.nextButton),
        })
        .default({ ...VORTEX_SEARCH_SELECTOR_DEFAULTS }),
      detail: z
        .object({
          title: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.title),
          image: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.image),
          description: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.description),
          genres: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.genres),
          infoItem: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.infoItem),
          infoLabel: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.infoLabel),
          infoValue: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.infoValue),
          chapters: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.chapters),
          chapterLink: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.chapterLink),
          chapterDate: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.chapterDate),
          expandChapters: z.string().default(VORTEX_DETAIL_SELECTOR_DEFAULTS.expandChapters),
        })
        .default({ ...VORTEX_DETAIL_SELECTOR_DEFAULTS }),
            chapter: z
        .object({
          images: z.string().default(VORTEX_CHAPTER_SELECTOR_DEFAULTS.images),
          imageHosts: z.string().default(VORTEX_CHAPTER_SELECTOR_DEFAULTS.imageHosts),
        })
        .default({ ...VORTEX_CHAPTER_SELECTOR_DEFAULTS }),
    })
    .default({
      search: { ...VORTEX_SEARCH_SELECTOR_DEFAULTS },
      detail: { ...VORTEX_DETAIL_SELECTOR_DEFAULTS },
      chapter: { ...VORTEX_CHAPTER_SELECTOR_DEFAULTS },
    }),
  output: z
    .object({
      directory: z.string().default('vortex'),
      fileExtension: z.string().default('.jpg'),
      filenamePadding: z.number().default(3),
    })
    .default({
      directory: 'vortex',
      fileExtension: '.jpg',
      filenamePadding: 3,
    }),
});

// Type exports
export type ScraperConfig = z.infer<typeof ScraperConfigSchema>;
export type AsuraScansConfig = z.infer<typeof AsuraScansConfigSchema>;
export type ToonilyConfig = z.infer<typeof ToonilyConfigSchema>;
export type MangaGGConfig = z.infer<typeof MangaGGConfigSchema>;
export type MangaFireConfig = z.infer<typeof MangaFireConfigSchema>;
export type DemonicScansConfig = z.infer<typeof DemonicScansConfigSchema>;
export type VortexScansConfig = z.infer<typeof VortexScansConfigSchema>;
export type AnyScraperConfig =
  | AsuraScansConfig
  | ToonilyConfig
  | MangaGGConfig
  | MangaFireConfig
  | DemonicScansConfig
  | VortexScansConfig;
