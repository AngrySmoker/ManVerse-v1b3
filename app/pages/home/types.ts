import type { Source } from '../../lib/providers';

export interface ContinueItem {
  id: string;
  anilistId?: string;
  providerSeriesId?: string;
  title: string;
  image: string;
  chapterNumber: string | number;
  chapterId?: string;
  timestamp: number;
  source: Source;
  progressSource: 'AniList' | 'Local';
}

export type HomeTab = 'Newest' | 'Popular' | 'Top Rated';
