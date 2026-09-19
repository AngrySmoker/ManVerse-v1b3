import type { HomeTab } from './types';

export const HOME_TABS = ['Newest', 'Popular', 'Top Rated'] as const satisfies ReadonlyArray<HomeTab>;

export const PREFETCH_CACHE_KEY = 'manverse_smart_prefetch_v1';
export const PREFETCH_TTL_MS = 12 * 60 * 60 * 1000;
export const ACTIVE_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
export const HOME_STATE_KEY = 'manverse_home_state_v2';
export const SEARCH_DEBOUNCE_MS = 350;
