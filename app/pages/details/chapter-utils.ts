import type { Chapter, SeriesDetails } from '../../types';

export const parseChapterNumber = (value: string) => {
  const parsed = parseFloat(value.replace(/[^0-9.]/g, ''));
  return Number.isNaN(parsed) ? null : parsed;
};

export const getLatestChapter = (chapters: SeriesDetails['chapters']) => {
  let best = chapters[0];
  let bestNum = best ? parseChapterNumber(best.number) ?? -Infinity : -Infinity;
  for (const chapter of chapters) {
    const num = parseChapterNumber(chapter.number);
    if (num !== null && num > bestNum) {
      best = chapter;
      bestNum = num;
    }
  }
  return best;
};

export const getChapterByProgress = (chapters: SeriesDetails['chapters'], progress: number) => {
  let best: Chapter | null = null;
  let bestNum = -Infinity;
  for (const chapter of chapters) {
    const num = parseChapterNumber(chapter.number);
    if (num === null || num > progress) continue;
    if (num >= bestNum) {
      bestNum = num;
      best = chapter;
    }
  }
  return best;
};

export const getReadIdsForProgress = (chapters: SeriesDetails['chapters'], progress: number) => {
  const ids: string[] = [];
  for (const chapter of chapters) {
    const num = parseChapterNumber(chapter.number);
    if (num !== null && num <= progress) {
      ids.push(chapter.id);
    }
  }
  return ids;
};

export const getChapterOrder = (chapters: SeriesDetails['chapters']) => {
  let previous: number | null = null;
  for (const chapter of chapters) {
    const num = parseChapterNumber(chapter.number);
    if (num === null) continue;
    if (previous === null) {
      previous = num;
      continue;
    }
    if (num < previous) return 'desc';
    if (num > previous) return 'asc';
  }
  return 'desc';
};
