import type { Chapter } from '../types';
import { allProviderOptions, type Source } from './providers';

export type View =
  | 'home'
  | 'details'
  | 'reader'
  | 'login'
  | 'library'
  | 'recommendations'
  | 'recent-reads'
  | 'settings';

export interface ReaderViewData {
  chapterId: string;
  seriesId: string;
  anilistId?: string;
  providerSeriesId?: string;
  chapterNumber?: number;
  chapters?: Chapter[];
  seriesTitle?: string;
  seriesImage?: string;
  source?: Source;
}

export interface DetailsViewData {
  id: string;
  source?: Source;
}

export type NavState = {
  app: true;
  view: View;
  data?: unknown;
  index: number;
};

export type NavOptions = {
  replace?: boolean;
};

export const NAV_STATE_KEY = 'manverse_nav_state_v1';
export const HOME_STATE_KEY = 'manverse_home_state_v2';
export const RECOMMEND_STATE_KEY = 'manverse_recommendations_state_v1';

const ALLOWED_VIEWS: ReadonlyArray<View> = [
  'home',
  'details',
  'reader',
  'login',
  'library',
  'recommendations',
  'recent-reads',
  'settings',
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isSource = (value: unknown): value is Source =>
  value === 'AniList' || (typeof value === 'string' && allProviderOptions.some((provider) => provider.id === value));

const isView = (value: string): value is View =>
  ALLOWED_VIEWS.includes(value as View);

export const toDetailsViewData = (value: unknown): DetailsViewData | null => {
  if (typeof value === 'string') {
    return { id: value };
  }
  if (!isRecord(value) || typeof value.id !== 'string') {
    return null;
  }
  return {
    id: value.id,
    source: isSource(value.source) ? value.source : undefined,
  };
};

export const toReaderViewData = (value: unknown): ReaderViewData | null => {
  if (!isRecord(value)) return null;
  if (typeof value.chapterId !== 'string' || typeof value.seriesId !== 'string') {
    return null;
  }
  return {
    chapterId: value.chapterId,
    seriesId: value.seriesId,
    anilistId: typeof value.anilistId === 'string' ? value.anilistId : undefined,
    providerSeriesId: typeof value.providerSeriesId === 'string' ? value.providerSeriesId : undefined,
    chapterNumber:
      typeof value.chapterNumber === 'number' && Number.isFinite(value.chapterNumber)
        ? value.chapterNumber
        : undefined,
    chapters: Array.isArray(value.chapters) ? (value.chapters as Chapter[]) : undefined,
    seriesTitle: typeof value.seriesTitle === 'string' ? value.seriesTitle : undefined,
    seriesImage: typeof value.seriesImage === 'string' ? value.seriesImage : undefined,
    source: isSource(value.source) ? value.source : undefined,
  };
};

export const persistScrollForView = (view: View) => {
  if (typeof window === 'undefined') return;
  if (view === 'home') {
    try {
      const raw = sessionStorage.getItem(HOME_STATE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      const scrollY = window.scrollY;
      saved.scrollY = scrollY;
      saved.searchScrollY = scrollY;
      sessionStorage.setItem(HOME_STATE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors.
    }
    return;
  }

  if (view === 'recommendations') {
    try {
      const raw = sessionStorage.getItem(RECOMMEND_STATE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      saved.scrollY = window.scrollY;
      sessionStorage.setItem(RECOMMEND_STATE_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage errors.
    }
  }
};

export const loadStoredNavState = () => {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(NAV_STATE_KEY);
    return raw ? (JSON.parse(raw) as NavState) : null;
  } catch {
    return null;
  }
};

export const saveNavState = (state: NavState) => {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(NAV_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage errors.
  }
};

export const buildUrl = (view: View, data?: unknown) => {
  const params = new URLSearchParams();
  if (view !== 'home') {
    params.set('view', view);
  }

  if (view === 'details') {
    const detailsData = toDetailsViewData(data);
    if (detailsData?.id) {
      params.set('id', detailsData.id);
    }
    if (detailsData?.source) {
      params.set('source', detailsData.source);
    }
  }

  if (view === 'reader') {
    const readerData = toReaderViewData(data);
    if (readerData?.chapterId) params.set('chapterId', readerData.chapterId);
    if (readerData?.seriesId) params.set('seriesId', readerData.seriesId);
    if (readerData?.anilistId) params.set('anilistId', readerData.anilistId);
    if (readerData?.providerSeriesId) params.set('providerSeriesId', readerData.providerSeriesId);
    if (readerData?.chapterNumber !== undefined) params.set('chapterNumber', String(readerData.chapterNumber));
    if (readerData?.source) params.set('source', readerData.source);
  }

  const query = params.toString();
  return query ? `/?${query}` : '/';
};

type ParsedRoute = { view: View; data?: unknown };

export const parseRouteFromParams = (params: URLSearchParams): ParsedRoute => {
  const rawView = params.get('view');
  if (rawView && !isView(rawView)) {
    return { view: 'home' };
  }

  const view: View = rawView && isView(rawView) ? rawView : 'home';

  if (view === 'details') {
    const id = params.get('id');
    if (!id) return { view: 'home' };
    const sourceParam = params.get('source');
    const source =
      sourceParam === 'AniList'
        ? ('AniList' as Source)
        : allProviderOptions.some((provider) => provider.id === sourceParam)
          ? (sourceParam as Source)
          : undefined;
    return { view, data: source ? { id, source } : id };
  }

  if (view === 'reader') {
    const chapterId = params.get('chapterId');
    const seriesId = params.get('seriesId');
    if (!chapterId || !seriesId) return { view: 'home' };
    const chapterNumberRaw = params.get('chapterNumber');
    const chapterNumber = chapterNumberRaw ? Number(chapterNumberRaw) : undefined;
    const sourceParam = params.get('source');
    const source =
      sourceParam === 'AniList'
        ? ('AniList' as Source)
        : allProviderOptions.some((provider) => provider.id === sourceParam)
          ? (sourceParam as Source)
          : undefined;
    return {
      view,
      data: {
        chapterId,
        seriesId,
        anilistId: params.get('anilistId') || undefined,
        providerSeriesId: params.get('providerSeriesId') || undefined,
        chapterNumber: Number.isFinite(chapterNumber) ? chapterNumber : undefined,
        source,
      },
    };
  }

  return { view };
};

export const mergeReaderState = (
  routeState: ParsedRoute,
  storedState: NavState | null,
): ParsedRoute => {
  if (routeState.view !== 'reader' || storedState?.view !== 'reader') {
    return routeState;
  }
  const routeData = toReaderViewData(routeState.data);
  const storedData = toReaderViewData(storedState.data);
  if (!routeData || !storedData) return routeState;
  if (routeData.chapterId !== storedData.chapterId || routeData.seriesId !== storedData.seriesId) {
    return routeState;
  }
  return {
    ...routeState,
    data: {
      ...storedData,
      ...routeData,
    },
  };
};

export const resolveInitialState = (
  params: URLSearchParams,
  options: { ignoreStored?: boolean } = {},
): NavState => {
  if (typeof window !== 'undefined') {
    const historyState = window.history.state as NavState | null;
    if (historyState?.app) {
      return historyState;
    }
  }

  const storedState = options.ignoreStored ? null : loadStoredNavState();
  const parsed = parseRouteFromParams(params);
  const merged = mergeReaderState(parsed, storedState);

  if (merged.view === 'home' && !merged.data && storedState?.app && !options.ignoreStored) {
    return {
      ...storedState,
      index: 0,
    };
  }

  return {
    app: true,
    view: merged.view,
    data: merged.data ?? null,
    index: 0,
  };
};
