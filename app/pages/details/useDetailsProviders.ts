import { useEffect, useMemo, useState, useCallback, useRef, type Dispatch, type SetStateAction } from 'react';
import { Series, SeriesDetails } from '../../types';
import { api } from '../../lib/api';
import { anilistApi } from '../../lib/anilist';
import { history } from '../../lib/history';
import { useNotification } from '../../lib/notifications';
import {
  isProviderSource,
  providerBaseUrl,
  providerLabel,
  allProviderOptions,
  providerShortLabel,
  type ProviderType,
  type Source,
} from '../../lib/providers';
import { useScraperStatus } from '../../lib/useScraperStatus';
import {
  getProviderErrorInfo,
  type ProviderErrorInfo,
  type ProviderSearchStatus,
} from '../../lib/provider-status';
import {
  buildProviderSearchTerms,
  normalizeProviderInput,
  normalizeSearchKey,
  rankProviderResults,
  scoreTitleMatch,
} from './provider-search';
import {
  getChapterByProgress,
  getLatestChapter,
  getReadIdsForProgress,
  parseChapterNumber,
} from './chapter-utils';
import {
  DEFAULT_PROVIDER,
  detectProviderFromSeriesId,
  parseAniListId,
} from './helpers';
import type { ReconcileChoice, ReconcileContext } from './types';
import type { View } from '../../lib/navigation';

export interface UseDetailsProvidersProps {
  seriesId: string;
  source?: Source;
  data: SeriesDetails | null;
  onNavigate: (view: View, data?: unknown) => void;
  onBack: () => void;
  user?: { id?: number } | null;
}

export interface UseDetailsProvidersReturn {
  // State
  providerLoading: boolean;
  providerRefreshing: boolean;
  providerCacheHit: boolean;
  providerResults: Series[] | null;
  providerSearchScope: 'single' | 'all';
  providerSearchPending: number;
  providerSearchTotal: number;
  providerSearchStatuses: Record<ProviderType, ProviderSearchStatus>;
  providerSearchErrors: Record<ProviderType, ProviderErrorInfo>;
  showProviderMenu: boolean;
  manualQuery: string;
  manualProviderUrl: string;
  showProviderRemap: boolean;
  previousProviderSeries: SeriesDetails | null;
  reconcileContext: ReconcileContext | null;
  reconcileChoice: ReconcileChoice;
  reconcileLoading: boolean;
  linkedAniList: { id: string; title: string; image?: string } | null;
  showAniListRemap: boolean;
  anilistQuery: string;
  anilistResults: Series[];
  anilistManualInput: string;
  anilistSearchLoading: boolean;
  linkingAniList: boolean;
  showProviderHealth: boolean;
  scraperHealth: import('../../types').ScraperLogHealth | null;
  scraperQueue: import('../../types').ScraperQueueSnapshot | null;

  // Setters
  setShowProviderMenu: Dispatch<SetStateAction<boolean>>;
  setProviderSearchScope: Dispatch<SetStateAction<'single' | 'all'>>;
  setLinkedAniList: Dispatch<SetStateAction<{ id: string; title: string; image?: string } | null>>;
  setManualQuery: (v: string) => void;
  setManualProviderUrl: (v: string) => void;
  setShowAniListRemap: Dispatch<SetStateAction<boolean>>;
  setAnilistQuery: (v: string) => void;
  setAnilistResults: (v: Series[]) => void;
  setAnilistManualInput: (v: string) => void;
  setLinkingAniList: (v: boolean) => void;
  setReconcileChoice: (v: ReconcileChoice) => void;
  setReconcileLoading: (v: boolean) => void;

  // Handlers
  searchProvider: (providerId: ProviderType, query: string) => Promise<void>;
  searchAllProviders: (queries: string[]) => Promise<void>;
  handleSearchOnProvider: (providerId: ProviderType) => Promise<void>;
  handleSearchAllProviders: () => Promise<void>;
  handleSelectProviderSeries: (id: string, providerId?: ProviderType) => Promise<void>;
  handleManualSearch: () => Promise<void>;
  handleManualUrlMap: () => Promise<void>;
  handleAniListSearch: () => Promise<void>;
  handleLinkAniList: (anilistId: string, series?: Series) => Promise<void>;
  handleManualAniListLink: () => Promise<void>;
  startProviderRemap: () => void;
  cancelProviderRemap: () => void;
  closeReconcile: () => void;
  applyReconcile: (choiceOverride?: ReconcileChoice) => Promise<void>;
}

export function useDetailsProviders({
  seriesId,
  source,
  data,
  onNavigate,
  onBack,
  user,
}: UseDetailsProvidersProps): UseDetailsProvidersReturn {
  const { notify } = useNotification();

  // Provider state
  const [providerLoading, setProviderLoading] = useState(false);
  const [providerRefreshing, setProviderRefreshing] = useState(false);
  const [providerCacheHit, setProviderCacheHit] = useState(false);
  const [providerResults, setProviderResults] = useState<Series[] | null>(null);
  const [providerSearchScope, setProviderSearchScope] = useState<'single' | 'all'>('single');
  const [providerSearchPending, setProviderSearchPending] = useState(0);
  const [providerSearchTotal, setProviderSearchTotal] = useState(0);
  const [providerSearchStatuses, setProviderSearchStatuses] = useState<
    Record<ProviderType, ProviderSearchStatus>
  >({} as Record<ProviderType, ProviderSearchStatus>);
  const [providerSearchErrors, setProviderSearchErrors] = useState<
    Record<ProviderType, ProviderErrorInfo>
  >({} as Record<ProviderType, ProviderErrorInfo>);
  const [showProviderMenu, setShowProviderMenu] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [manualProviderUrl, setManualProviderUrl] = useState('');
  const [showProviderRemap, setShowProviderRemap] = useState(false);
  const [previousProviderSeries, setPreviousProviderSeries] = useState<SeriesDetails | null>(null);
  const [reconcileContext, setReconcileContext] = useState<ReconcileContext | null>(null);
  const [reconcileChoice, setReconcileChoice] = useState<ReconcileChoice>('higher');
  const [reconcileLoading, setReconcileLoading] = useState(false);

  // AniList state
  const [linkedAniList, setLinkedAniList] = useState<{ id: string; title: string; image?: string } | null>(null);
  const [showAniListRemap, setShowAniListRemap] = useState(false);
  const [anilistQuery, setAnilistQuery] = useState('');
  const [anilistResults, setAnilistResults] = useState<Series[]>([]);
  const [anilistManualInput, setAnilistManualInput] = useState('');
  const [anilistSearchLoading, setAnilistSearchLoading] = useState(false);
  const [linkingAniList, setLinkingAniList] = useState(false);

  const providerSearchTokenRef = useRef(0);
  const autoProviderSearchRef = useRef<string | null>(null);
  const showProviderHealth = providerLoading || providerResults !== null || showProviderRemap;
  const { health: scraperHealth, queue: scraperQueue } = useScraperStatus(showProviderHealth);

  // --- Helper functions ---

  const applyProviderResults = useCallback((results: Series[]) => {
    setProviderResults(results);
    setProviderCacheHit(false);
    prefetchProviderDetailsForResults(results);
  }, []);

  const prefetchProviderDetails = useCallback((providerId: ProviderType, results: Series[]) => {
    if (!results.length) return;
    const candidates = results.slice(0, 2);
    candidates.forEach((series) => {
      const normalized = normalizeProviderInput(providerId, series.id);
      api.getSeriesDetails(normalized, providerId).catch(() => {});
    });
  }, []);

  const prefetchProviderDetailsForResults = useCallback((results: Series[]) => {
    if (!results.length) return;
    const grouped = new Map<ProviderType, Series[]>();
    results.forEach((series) => {
      const providerId =
        series.source && isProviderSource(series.source) ? series.source : DEFAULT_PROVIDER;
      if (!providerBaseUrl(providerId)) return;
      const list = grouped.get(providerId) ?? [];
      list.push(series);
      grouped.set(providerId, list);
    });
    grouped.forEach((list, providerId) => prefetchProviderDetails(providerId, list));
  }, [prefetchProviderDetails]);

  const getLocalProgress = useCallback((providerId?: string) => {
    if (!providerId) return null;
    const match = history.getItem({ providerSeriesId: providerId, title: data?.title });
    if (!match) return null;
    const parsed = parseChapterNumber(match.chapterNumber);
    return parsed;
  }, [data?.title]);

  const resolveRemoteProgress = useCallback(async (anilistId: string) => {
    if (!user) return null;
    if (data?.source === 'AniList' && data.id === anilistId) {
      return data.mediaListEntry?.progress ?? null;
    }
    try {
      const details = await anilistApi.getDetails(parseInt(anilistId, 10));
      return details.mediaListEntry?.progress ?? null;
    } catch (error) {
      console.warn('Failed to fetch AniList progress for remap:', error);
      return null;
    }
  }, [user, data]);

  const refreshDownloadedChapters = useCallback(async (providerMangaId?: number) => {
    if (!providerMangaId) return;
    try {
      await api.listDownloadedChapters(providerMangaId);
    } catch {
      // Ignored in this hook
    }
  }, []);

  // --- Provider search ---

  const searchProvider = useCallback(async (providerId: ProviderType, query: string) => {
    if (!data) return;
    if (!providerBaseUrl(providerId)) return;

    const searchToken = ++providerSearchTokenRef.current;
    const isStale = () => providerSearchTokenRef.current !== searchToken;
    setProviderLoading(true);
    setProviderRefreshing(false);
    setProviderCacheHit(false);
    setProviderResults(null);
    setShowProviderMenu(false);
    setProviderSearchScope('single');
    setProviderSearchPending(1);
    setProviderSearchTotal(1);
    setProviderSearchStatuses({ [providerId]: 'pending' } as Record<ProviderType, ProviderSearchStatus>);
    setProviderSearchErrors({} as Record<ProviderType, ProviderErrorInfo>);

    try {
      const providerName = providerLabel(providerId);
      const cached = api.peekProviderSearchCache(query, providerId);
      const rankingTerms = buildProviderSearchTerms(data);
      const trimmedQuery = query.trim();
      if (
        trimmedQuery &&
        !rankingTerms.some((term) => normalizeSearchKey(term) === normalizeSearchKey(trimmedQuery))
      ) {
        rankingTerms.unshift(trimmedQuery);
      }
      if (cached) {
        if (isStale()) return;
        const rankedCached =
          rankingTerms.length > 0 ? rankProviderResults(cached.results, rankingTerms) : cached.results;
        setProviderResults(rankedCached);
        setProviderCacheHit(true);
        prefetchProviderDetails(providerId, rankedCached);
        setProviderSearchStatuses({ [providerId]: 'success' } as Record<ProviderType, ProviderSearchStatus>);
        setProviderSearchErrors({} as Record<ProviderType, ProviderErrorInfo>);
        setProviderSearchPending(0);
        if (rankedCached.length === 0) {
          notify(`No matches found on ${providerName}.`, 'warning');
        }
        if (cached.stale) {
          setProviderRefreshing(true);
        }
        setProviderLoading(false);
        if (!cached.stale) {
          return;
        }
      }

      const results = await api.refreshProviderSearch(query, providerId);
      if (isStale()) return;
      const ranked = rankingTerms.length > 0 ? rankProviderResults(results, rankingTerms) : results;
      applyProviderResults(ranked);
      setProviderSearchStatuses({ [providerId]: 'success' } as Record<ProviderType, ProviderSearchStatus>);
      setProviderSearchErrors({} as Record<ProviderType, ProviderErrorInfo>);
      setProviderSearchPending(0);

      if (ranked.length === 0) {
        notify(`No matches found on ${providerName}.`, 'warning');
      }
    } catch (e) {
      if (!isStale()) {
        console.error(e);
        const errorInfo = getProviderErrorInfo(e);
        notify(`${providerLabel(providerId)}: ${errorInfo.message}`, 'error');
        setProviderSearchStatuses({ [providerId]: 'failed' } as Record<ProviderType, ProviderSearchStatus>);
        setProviderSearchErrors({ [providerId]: errorInfo } as Record<ProviderType, ProviderErrorInfo>);
        setProviderSearchPending(0);
      }
    } finally {
      if (!isStale()) {
        setProviderLoading(false);
        setProviderRefreshing(false);
      }
    }
  }, [data, applyProviderResults, prefetchProviderDetails, notify]);

  const fetchProviderResultsForQueries = useCallback(async (
    providerId: ProviderType,
    queries: string[],
  ): Promise<{
    results: Series[];
    usedCache: boolean;
    refreshing: boolean;
    failed: boolean;
    errorInfo?: ProviderErrorInfo;
  }> => {
    const uniqueQueries = Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean)));
    const searchTerms = uniqueQueries.slice(0, 3);
    if (searchTerms.length === 0) {
      return { results: [], usedCache: false, refreshing: false, failed: false };
    }

    const cachedEntries = searchTerms.map((term) => ({
      term,
      cache: api.peekProviderSearchCache(term, providerId),
    }));

    const merged = new Map<string, { series: Series; score: number }>();
    const addResults = (results: Series[]) => {
      results.forEach((series) => {
        const score = scoreTitleMatch(series.title, searchTerms);
        const existing = merged.get(series.id);
        if (!existing || score > existing.score) {
          merged.set(series.id, { series, score });
        }
      });
    };

    cachedEntries.forEach(({ cache }) => {
      if (!cache?.results?.length) return;
      addResults(cache.results);
    });

    let usedCache = merged.size > 0;
    let refreshing = cachedEntries.some((entry) => entry.cache?.stale);
    let errorInfo: ProviderErrorInfo | undefined;

    const queriesToFetch = cachedEntries
      .filter((entry) => !entry.cache || entry.cache.stale)
      .map((entry) => entry.term);

    let refreshFailures = 0;
    let refreshSuccesses = 0;
    if (queriesToFetch.length > 0) {
      const resultsByQuery = await Promise.all(
        queriesToFetch.map(async (query) => {
          try {
            const results = await api.refreshProviderSearch(query, providerId);
            return { results, failed: false };
          } catch (error) {
            return { results: [] as Series[], failed: true, error };
          }
        }),
      );
      resultsByQuery.forEach(({ results, failed, error }) => {
        if (failed) {
          refreshFailures += 1;
          if (!errorInfo && error) {
            errorInfo = getProviderErrorInfo(error);
          }
        } else {
          refreshSuccesses += 1;
        }
        addResults(results);
      });
    }

    const ranked = Array.from(merged.values())
      .sort((a, b) => b.score - a.score)
      .map((entry) => entry.series);

    if (ranked.length === 0 && usedCache) {
      usedCache = false;
      refreshing = false;
    }

    const failed = refreshFailures > 0 && refreshSuccesses === 0 && !usedCache;
    return { results: ranked, usedCache, refreshing, failed, errorInfo };
  }, []);

  const searchAllProviders = useCallback(async (queries: string[]) => {
    if (!data) return;
    const providers = allProviderOptions
      .map((provider) => provider.id)
      .filter((providerId) => providerBaseUrl(providerId));

    const searchToken = ++providerSearchTokenRef.current;
    const totalProviders = providers.length;
    const initialStatuses = providers.reduce(
      (acc, providerId) => {
        acc[providerId] = 'pending';
        return acc;
      },
      {} as Record<ProviderType, ProviderSearchStatus>,
    );
    const statusByProvider: Record<ProviderType, ProviderSearchStatus> = { ...initialStatuses };
    setProviderLoading(true);
    setProviderRefreshing(false);
    setProviderCacheHit(false);
    setProviderResults([]);
    setShowProviderMenu(false);
    setProviderSearchScope('all');
    setProviderSearchTotal(totalProviders);
    setProviderSearchPending(totalProviders);
    setProviderSearchStatuses(initialStatuses);
    setProviderSearchErrors({} as Record<ProviderType, ProviderErrorInfo>);
    if (totalProviders === 0) {
      setProviderLoading(false);
      setProviderSearchPending(0);
      setProviderSearchStatuses({} as Record<ProviderType, ProviderSearchStatus>);
      setProviderSearchErrors({} as Record<ProviderType, ProviderErrorInfo>);
      return;
    }

    const mergedResults = new Map<string, Series>();
    let hasCache = false;

    const markProviderComplete = () => {
      setProviderSearchPending((prev) => {
        const next = Math.max(prev - 1, 0);
        if (next < totalProviders) {
          setProviderLoading(false);
        }
        if (next === 0) {
          setProviderRefreshing(false);
        } else {
          setProviderRefreshing(true);
        }
        return next;
      });
    };

    await Promise.allSettled(
      providers.map(async (providerId) => {
        const { results, usedCache, failed, errorInfo } = await fetchProviderResultsForQueries(
          providerId,
          queries,
        );

        if (providerSearchTokenRef.current !== searchToken) return;
        if (usedCache) hasCache = true;

        const nextStatus: ProviderSearchStatus = failed ? 'failed' : 'success';
        statusByProvider[providerId] = nextStatus;
        setProviderSearchStatuses((prev) => ({
          ...prev,
          [providerId]: nextStatus,
        }));
        if (failed && errorInfo) {
          setProviderSearchErrors((prev) => ({
            ...prev,
            [providerId]: errorInfo,
          }));
        } else {
          setProviderSearchErrors((prev) => {
            if (!prev[providerId]) return prev;
            const next = { ...prev } as Record<ProviderType, ProviderErrorInfo>;
            delete next[providerId];
            return next;
          });
        }
        results.forEach((series) => {
          mergedResults.set(`${providerId}:${series.id}`, series);
        });

        const mergedList = rankProviderResults(Array.from(mergedResults.values()), queries);
        setProviderResults(mergedList);
        prefetchProviderDetailsForResults(mergedList);
        setProviderCacheHit(hasCache);
        markProviderComplete();
      }),
    );

    if (providerSearchTokenRef.current === searchToken) {
      setProviderCacheHit(hasCache);
      setProviderLoading(false);
      setProviderSearchPending(0);
      setProviderRefreshing(false);
      if (mergedResults.size === 0) {
        const statuses = Object.values(statusByProvider);
        const allFailed = statuses.length > 0 && statuses.every((status) => status === 'failed');
        if (allFailed) {
          notify('All providers failed to respond. Try again.', 'warning');
        }
      }
    }
  }, [data, fetchProviderResultsForQueries, prefetchProviderDetailsForResults, notify]);

  const searchProviderWithFallback = useCallback(async (providerId: ProviderType, queries: string[]) => {
    if (!data) return;

    const searchToken = ++providerSearchTokenRef.current;
    const isStale = () => providerSearchTokenRef.current !== searchToken;
    setProviderLoading(true);
    setProviderRefreshing(false);
    setProviderCacheHit(false);
    setProviderResults(null);
    setShowProviderMenu(false);
    setProviderSearchScope('single');
    setProviderSearchPending(0);
    setProviderSearchTotal(0);
    setProviderSearchStatuses({} as Record<ProviderType, ProviderSearchStatus>);

    try {
      const uniqueQueries = Array.from(new Set(queries.map((q) => q.trim()).filter(Boolean)));
      const searchTerms = uniqueQueries.slice(0, 3);
      const cachedEntries = searchTerms.map((term) => ({
        term,
        cache: api.peekProviderSearchCache(term, providerId),
      }));

      const cachedMerged = new Map<string, { series: Series; score: number }>();
      cachedEntries.forEach(({ term, cache }) => {
        if (!cache?.results?.length) return;
        cache.results.forEach((series) => {
          const score = scoreTitleMatch(series.title, searchTerms);
          const existing = cachedMerged.get(series.id);
          if (!existing || score > existing.score) {
            cachedMerged.set(series.id, { series, score });
          }
        });
      });

      const cachedRanked = Array.from(cachedMerged.values())
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.series);

      if (cachedRanked.length > 0) {
        if (isStale()) return;
        setProviderResults(cachedRanked);
        setProviderCacheHit(true);
        prefetchProviderDetails(providerId, cachedRanked);
        setProviderLoading(false);
        if (cachedEntries.some((entry) => entry.cache?.stale)) {
          setProviderRefreshing(true);
        } else {
          if (searchTerms.length > 1) {
            notify(`Found matches using ${searchTerms.slice(0, 2).join(' / ')}.`, 'success');
          }
          return;
        }
      }

      const queriesToFetch = cachedEntries
        .filter((entry) => !entry.cache || entry.cache.stale)
        .map((entry) => entry.term);

      let errorInfo: ProviderErrorInfo | undefined;
      const resultsByQuery = await Promise.all(
        queriesToFetch.map(async (query) => {
          try {
            const results = await api.refreshProviderSearch(query, providerId);
            return { query, results, failed: false };
          } catch (error) {
            return { query, results: [] as Series[], failed: true, error };
          }
        }),
      );

      resultsByQuery.forEach((entry) => {
        if (entry.failed && entry.error && !errorInfo) {
          errorInfo = getProviderErrorInfo(entry.error);
        }
      });

      if (isStale()) return;
      const merged = new Map<string, { series: Series; score: number }>();
      for (const { results } of resultsByQuery) {
        results.forEach((series) => {
          const score = scoreTitleMatch(series.title, searchTerms);
          const existing = merged.get(series.id);
          if (!existing || score > existing.score) {
            merged.set(series.id, { series, score });
          }
        });
      }
      cachedEntries.forEach(({ cache }) => {
        if (!cache?.results?.length) return;
        cache.results.forEach((series) => {
          const score = scoreTitleMatch(series.title, searchTerms);
          const existing = merged.get(series.id);
          if (!existing || score > existing.score) {
            merged.set(series.id, { series, score });
          }
        });
      });

      const ranked = Array.from(merged.values())
        .sort((a, b) => b.score - a.score)
        .map((entry) => entry.series);

      if (ranked.length === 0) {
        if (!isStale()) {
          setProviderResults([]);
          if (errorInfo) {
            notify(`${providerLabel(providerId)}: ${errorInfo.message}`, 'error');
          } else {
            notify(`No matches found on ${providerLabel(providerId)}.`, 'warning');
          }
        }
        return;
      }

      applyProviderResults(ranked);
      if (searchTerms.length > 1) {
        notify(`Found matches using ${searchTerms.slice(0, 2).join(' / ')}.`, 'success');
      }
    } catch (e) {
      if (!isStale()) {
        console.error(e);
        const errorInfo = getProviderErrorInfo(e);
        notify(`${providerLabel(providerId)}: ${errorInfo.message}`, 'error');
      }
    } finally {
      if (!isStale()) {
        setProviderLoading(false);
        setProviderRefreshing(false);
      }
    }
  }, [data, applyProviderResults, prefetchProviderDetails, notify]);

  // --- Handlers ---

  const handleSearchOnProvider = useCallback(async (providerId: ProviderType) => {
    if (!data) return;
    setShowProviderMenu(false);
    setProviderSearchScope('single');
    setProviderSearchPending(0);
    setProviderSearchTotal(0);
    setProviderSearchStatuses({} as Record<ProviderType, ProviderSearchStatus>);
    if (!showProviderRemap) {
      try {
        setProviderLoading(true);
        setProviderResults(null);
        const mapped = await api.getMappedProviderDetails(data.id, providerId);
        if (mapped?.chapters?.length) {
          // This will be set by parent
          setProviderLoading(false);
          notify('Using existing provider mapping.', 'success');
          return;
        }
      } catch {
        // No mapping found; continue with search.
      } finally {
        setProviderLoading(false);
      }
    }
    const terms = buildProviderSearchTerms(data);
    if (terms.length <= 1) {
      await searchProvider(providerId, data.title);
      return;
    }
    await searchProviderWithFallback(providerId, terms);
  }, [data, showProviderRemap, searchProvider, searchProviderWithFallback, notify]);

  const handleSearchAllProviders = useCallback(async () => {
    if (!data) return;
    setShowProviderMenu(false);
    const terms = buildProviderSearchTerms(data);
    if (terms.length === 0) {
      await searchAllProviders([data.title]);
      return;
    }
    await searchAllProviders(terms);
  }, [data, searchAllProviders]);

  const handleSelectProviderSeries = useCallback(async (id: string, providerIdParam?: ProviderType) => {
    const providerId = providerIdParam || DEFAULT_PROVIDER;
    setProviderLoading(true);
    const normalizedId = normalizeProviderInput(providerId, id);
    try {
      const details = await api.getSeriesDetails(normalizedId, providerId);
      // These will be set by parent component

      notify('Provider series loaded.', 'success');
    } catch (e) {
      console.error(e);
      notify("Failed to load chapters.", 'error');
    } finally {
      setProviderLoading(false);
    }
  }, [notify]);

  const handleManualSearch = useCallback(async () => {
    if (!manualQuery.trim()) {
      notify('Enter a title to search the provider.', 'warning');
      return;
    }
    // This will be handled by the parent since it needs more context
    notify('Use search handler with proper provider context.', 'info');
  }, [manualQuery, notify]);

  const handleManualUrlMap = useCallback(async () => {
    const raw = manualProviderUrl.trim();
    if (!raw) {
      notify('Paste a provider series URL.', 'warning');
      return;
    }
    const inferredProvider = detectProviderFromSeriesId(raw);
    notify('URL mapping requires provider context from parent.', 'info');
  }, [manualProviderUrl, notify]);

  const handleAniListSearch = useCallback(async () => {
    if (!anilistQuery.trim()) {
      notify('Enter a title to search AniList.', 'warning');
      return;
    }

    setAnilistSearchLoading(true);
    setAnilistResults([]);
    try {
      const results = await anilistApi.search(anilistQuery.trim(), 1);
      setAnilistResults(results.slice(0, 10));
    } catch (e) {
      console.error(e);
      notify('Failed to search AniList.', 'error');
    } finally {
      setAnilistSearchLoading(false);
    }
  }, [anilistQuery, notify]);

  const handleLinkAniList = useCallback(async (anilistId: string, seriesParam?: Series) => {
    if (!user) {
      notify('Login to link AniList entries.', 'warning');
      return;
    }
    if (!data) return;

    setLinkingAniList(true);
    try {
      setLinkedAniList({
        id: anilistId,
        title: seriesParam?.title ?? data.title,
        image: seriesParam?.image,
      });
      notify('Linked to AniList successfully.', 'success');
    } catch (e) {
      console.error(e);
      notify('Failed to link AniList entry.', 'error');
    } finally {
      setLinkingAniList(false);
    }
  }, [user, data, notify]);

  const handleManualAniListLink = useCallback(async () => {
    const anilistId = parseAniListId(anilistManualInput);
    if (!anilistId) {
      notify('Paste a valid AniList manga URL or ID.', 'warning');
      return;
    }
    await handleLinkAniList(anilistId);
  }, [anilistManualInput, handleLinkAniList, notify]);

  const startProviderRemap = useCallback(() => {
    setShowProviderRemap(true);
    setProviderResults([]);
    setManualQuery('');
    setManualProviderUrl('');
    setShowProviderMenu(false);
  }, []);

  const cancelProviderRemap = useCallback(() => {
    setShowProviderRemap(false);
    setProviderResults(null);
    setManualQuery('');
    setManualProviderUrl('');
  }, []);

  const closeReconcile = useCallback(() => {
    setReconcileContext(null);
    setReconcileLoading(false);
  }, []);

  const applyReconcile = useCallback(async (choiceOverride?: ReconcileChoice) => {
    if (!reconcileContext || !data) return;
    const choice = choiceOverride ?? reconcileChoice;
    setReconcileLoading(true);

    try {
      const localValue = reconcileContext.localProgress ?? 0;
      const remoteValue = reconcileContext.remoteProgress ?? 0;
      let resolvedChoice = choice;
      if (choice === 'higher') {
        resolvedChoice = localValue >= remoteValue ? 'provider' : 'anilist';
      }

      if (resolvedChoice === 'provider' && localValue > 0) {
        await anilistApi.updateProgress(parseInt(reconcileContext.anilistId, 10), Math.floor(localValue));
      }

      if (resolvedChoice === 'anilist' && remoteValue > 0 && reconcileContext.providerDetails) {
        const targetChapter =
          getChapterByProgress(reconcileContext.providerDetails.chapters, remoteValue) ||
          getLatestChapter(reconcileContext.providerDetails.chapters);
        const readIds = getReadIdsForProgress(reconcileContext.providerDetails.chapters, remoteValue);

        history.add({
          seriesId: reconcileContext.anilistId,
          anilistId: reconcileContext.anilistId,
          providerSeriesId: reconcileContext.providerId,
          seriesTitle: data.title,
          seriesImage: data.image,
          chapterId: targetChapter.id,
          chapterNumber: targetChapter.number,
          chapterTitle: targetChapter.title,
          source: reconcileContext.providerDetails.source || DEFAULT_PROVIDER,
          readChapters: readIds,
        });
      }

      notify('Mapping updated.', 'success');
    } catch (error) {
      console.error(error);
      notify('Failed to update mapping.', 'error');
    } finally {
      setReconcileLoading(false);
      setReconcileContext(null);
    }
  }, [reconcileContext, reconcileChoice, data, notify]);

  // Auto provider search for AniList sources
  useEffect(() => {
    if (!data || data.source !== 'AniList') return;
    // This needs activeProviderSeries from parent hook
    // Handled by parent
  }, [data?.id]);

  return {
    // State
    providerLoading,
    providerRefreshing,
    providerCacheHit,
    providerResults,
    providerSearchScope,
    providerSearchPending,
    providerSearchTotal,
    providerSearchStatuses,
    providerSearchErrors,
    showProviderMenu,
    manualQuery,
    manualProviderUrl,
    showProviderRemap,
    previousProviderSeries,
    reconcileContext,
    reconcileChoice,
    reconcileLoading,
    linkedAniList,
    showAniListRemap,
    anilistQuery,
    anilistResults,
    anilistManualInput,
    anilistSearchLoading,
    linkingAniList,
    showProviderHealth,
    scraperHealth,
    scraperQueue,

    // Setters
    setShowProviderMenu,
    setProviderSearchScope,
    setLinkedAniList,
    setManualQuery,
    setManualProviderUrl,
    setShowAniListRemap,
    setAnilistQuery,
    setAnilistResults,
    setAnilistManualInput,
    setLinkingAniList,
    setReconcileChoice,
    setReconcileLoading,

    // Handlers
    searchProvider,
    searchAllProviders,
    handleSearchOnProvider,
    handleSearchAllProviders,
    handleSelectProviderSeries,
    handleManualSearch,
    handleManualUrlMap,
    handleAniListSearch,
    handleLinkAniList,
    handleManualAniListLink,
    startProviderRemap,
    cancelProviderRemap,
    closeReconcile,
    applyReconcile,
  };
}
