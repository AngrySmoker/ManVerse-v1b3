import type { SeriesDetails } from '../../types';

export type ReconcileChoice = 'higher' | 'provider' | 'anilist' | 'none';

export type ReconcileContext = {
  swapType: 'anilist' | 'provider';
  anilistId: string;
  anilistTitle?: string;
  anilistImage?: string;
  providerId: string;
  providerMangaId?: number;
  providerDetails?: SeriesDetails | null;
  localProgress: number | null;
  remoteProgress: number | null;
};
