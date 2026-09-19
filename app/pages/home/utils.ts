import type { Series } from '../../types';

export const parseChapterNumber = (value?: string | number) => {
  if (value === undefined || value === null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  const cleaned = value.replace(/[^0-9.]/g, '');
  if (!cleaned) return null;

  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : null;
};

const parseChapterSortValue = (value?: string) => {
  if (!value) return 0;
  const match = value.match(/(\d+(?:\.\d+)?)/);
  return match ? Number.parseFloat(match[1]) : 0;
};

export const sortProviderSearchResults = (items: Series[], sort: string) => {
  if (sort === 'Chapters (High)') {
    return [...items].sort(
      (a, b) => parseChapterSortValue(b.latestChapter) - parseChapterSortValue(a.latestChapter),
    );
  }

  if (sort === 'Chapters (Low)') {
    return [...items].sort(
      (a, b) => parseChapterSortValue(a.latestChapter) - parseChapterSortValue(b.latestChapter),
    );
  }

  if (sort === 'Title') {
    return [...items].sort((a, b) => a.title.localeCompare(b.title));
  }

  return items;
};
