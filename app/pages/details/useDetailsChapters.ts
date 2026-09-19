import { useEffect, useMemo, useState, useCallback, type Dispatch, type SetStateAction } from 'react';
import { Chapter, Series, SeriesDetails } from '../../types';
import { api } from '../../lib/api';
import { anilistApi } from '../../lib/anilist';
import { history, type HistoryItem } from '../../lib/history';
import { useNotification } from '../../lib/notifications';
import {
  isProviderSource,
  type ProviderType,
  type Source,
  allProviderOptions,
} from '../../lib/providers';
import {
  DEFAULT_PROVIDER,
  detectProviderFromSeriesId,
} from './helpers';
import { STATUS_LABELS } from './helpers';
import {
  getChapterByProgress,
  getLatestChapter,
  getReadIdsForProgress,
  parseChapterNumber,
} from './chapter-utils';
import type { View } from '../../lib/navigation';
import type { DownloadJob } from '../../lib/api';
import {
  useDownloadProgress,
  type DownloadProgressEntry,
} from './useDownloadProgress';

export interface UseDetailsChaptersProps {
  seriesId: string;
  source?: Source;
  data: SeriesDetails | null;
  onNavigate: (view: View, data?: unknown) => void;
  onBack: () => void;
  user?: { id?: number } | null;
}

export interface UseDetailsChaptersReturn {
  activeTab: 'Chapters' | 'Info' | 'Recommendations';
  setActiveTab: (tab: 'Chapters' | 'Info' | 'Recommendations') => void;
  activeProviderSeries: SeriesDetails | null;
  setActiveProviderSeries: (s: SeriesDetails | null) => void;
  selectedProvider: ProviderType;
  setSelectedProvider: (p: ProviderType) => void;
  chapterSearchQuery: string;
  setChapterSearchQuery: (q: string) => void;
  visibleChapters: number;
  setVisibleChapters: (n: number) => void;
  userStatus: string | null;
  setUserStatus: (s: string | null) => void;
  readChapterIds: Set<string>;
  downloadedChapterIds: Set<string>;
  downloadedChaptersByNumber: Record<string, number>;
  queuedChapterIds: Set<string>;
  downloadProgress: Record<string, DownloadProgressEntry>;
  activeDownloadCount: number;
  selectionMode: boolean;
  batchDownloading: boolean;
  rangeStart: string;
  rangeEnd: string;
  rangeMarking: boolean;
  filteredChapters: SeriesDetails['chapters'];
  showChapters: boolean;
  isAniListSource: boolean;
  navigateToReader: (chapter: Chapter) => void;
  handleToggleChapterRead: (chapterId: string) => void;
  handleMarkReadUpTo: (chapterNumber: string) => void;
  handleDownloadChapter: (chapter: Chapter) => Promise<void>;
  handleBatchDownload: () => Promise<void>;
  handleOpenDownload: (chapterNumber: string) => void;
  handleCatchUpToLatest: () => void;
  handleClearReadHistory: () => void;
  handleMarkReadRange: () => void;
  toggleChapterSelection: (chapterId: string) => void;
  resumeChapter: Chapter | null;
  historyMatch: HistoryItem | null;
  showStatusMenu: boolean;
  updatingStatus: boolean;
  setShowStatusMenu: Dispatch<SetStateAction<boolean>>;
  onStatusUpdate: (status: string) => void;
  selectedChapterIds: Set<string>;
  setSelectedChapterIds: Dispatch<SetStateAction<Set<string>>>;
  setSelectionMode: Dispatch<SetStateAction<boolean>>;
  setRangeStart: Dispatch<SetStateAction<string>>;
  setRangeEnd: Dispatch<SetStateAction<string>>;
  handleLoadMore: () => void;
}

export function useDetailsChapters({
  seriesId,
  source,
  data,
  onNavigate,
  onBack,
  user,
}: UseDetailsChaptersProps): UseDetailsChaptersReturn {
  const { notify } = useNotification();

  // Tab state
  const [activeTab, setActiveTab] = useState<'Chapters' | 'Info' | 'Recommendations'>('Chapters');

  // Provider selection
  const [selectedProvider, setSelectedProvider] = useState<ProviderType>(DEFAULT_PROVIDER);

  // Provider reading state
  const [activeProviderSeries, setActiveProviderSeries] = useState<SeriesDetails | null>(null);

  // Chapter search & pagination
  const [chapterSearchQuery, setChapterSearchQuery] = useState('');
  const [visibleChapters, setVisibleChapters] = useState(100);

  // Library status
  const [userStatus, setUserStatus] = useState<string | null>(null);
  const [showStatusMenu, setShowStatusMenu] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  // History & read tracking
  const [historyMatch, setHistoryMatch] = useState<HistoryItem | null>(null);
  const [readChapterIds, setReadChapterIds] = useState<Set<string>>(new Set());

  // Download state
  const [downloadedChapterIds, setDownloadedChapterIds] = useState<Set<string>>(new Set());
  const [downloadedChaptersByNumber, setDownloadedChaptersByNumber] = useState<Record<string, number>>({});
  const [queuedChapterIds, setQueuedChapterIds] = useState<Set<string>>(new Set());

  // Batch download state
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedChapterIds, setSelectedChapterIds] = useState<Set<string>>(new Set());
  const [batchDownloading, setBatchDownloading] = useState(false);

  // Range marking state
  const [rangeStart, setRangeStart] = useState('');
  const [rangeEnd, setRangeEnd] = useState('');
  const [rangeMarking, setRangeMarking] = useState(false);

  const dataSource: Source = data?.source ?? 'AniList';

  // --- Lifecycle ---
  useEffect(() => {
    const load = async () => {
      try {
        const inferredProvider = detectProviderFromSeriesId(seriesId);
        const isNumericId = /^\d+$/.test(seriesId);
        const resolvedSource: Source = isNumericId
          ? 'AniList'
          : source && isProviderSource(source)
            ? source
            : inferredProvider ?? DEFAULT_PROVIDER;

        // data will be set by the parent, not here
        setActiveProviderSeries(null);

        // If we loaded directly from provider, set as active for reading
        if (isProviderSource(resolvedSource) && data) {
          setActiveProviderSeries(data);
        }
      } catch (e) {
        console.error(e);
      }
    };
    load();
  }, [seriesId, source, data]);

  // Restore provider from mapping
  useEffect(() => {
    if (!data) return;
    if (isProviderSource(dataSource)) {
      if (selectedProvider !== dataSource) {
        setSelectedProvider(dataSource);
      }
      return;
    }

    let cancelled = false;
    api
      .getProviderMappings(data.id)
      .then((mappings) => {
        if (cancelled) return;
        if (!mappings?.length) return;
        const activeMapping =
          mappings.find((mapping) => mapping.mapping?.is_active === 1) ?? mappings[0];
        const providerId = activeMapping?.mapping?.provider || activeMapping?.provider?.provider;
        if (!providerId) return;
        if (allProviderOptions.some((provider) => provider.id === providerId)) {
          if (selectedProvider !== providerId) {
            setSelectedProvider(providerId as ProviderType);
          }
        }
      })
      .catch(() => {});

    return () => { cancelled = true; };
  }, [data?.id, dataSource]);

  // Auto-fetch mapped provider details for AniList sources
  useEffect(() => {
    if (!data) return;
    if (dataSource !== 'AniList') return;
    if (activeProviderSeries) return;

    let cancelled = false;
    api
      .getMappedProviderDetails(data.id, selectedProvider)
      .then((details) => {
        if (cancelled) return;
        setActiveProviderSeries(details);
      })
      .catch(() => {})
      .finally(() => {
        if (cancelled) return;
      });

    return () => { cancelled = true; };
  }, [data, activeProviderSeries, selectedProvider]);

  // Fetch read chapters & history
  useEffect(() => {
    if (!data) return;
    let match =
      dataSource === 'AniList'
        ? history.getItem({ seriesId: data.id, anilistId: data.id, title: data.title })
        : history.getItem({ seriesId: data.id, providerSeriesId: data.id, title: data.title });
    if (!match && data.title) {
      match = history.getItem({ title: data.title });
    }
    setHistoryMatch(match);

    const providerIdFallback =
      activeProviderSeries?.id ||
      match?.providerSeriesId ||
      (match && !/^\d+$/.test(match.seriesId) ? match.seriesId : undefined) ||
      (isProviderSource(dataSource) ? data.id : undefined);
    const readIds = new Set(
      history.getReadChapters({
        seriesId: data.id,
        anilistId: dataSource === 'AniList' ? data.id : undefined,
        providerSeriesId: providerIdFallback,
        title: data.title,
      }),
    );

    const remoteProgress = data?.mediaListEntry?.progress;
    if (
      activeProviderSeries?.chapters?.length &&
      typeof remoteProgress === 'number' &&
      remoteProgress > 0
    ) {
      const remoteIds = getReadIdsForProgress(activeProviderSeries.chapters, remoteProgress);
      remoteIds.forEach((id) => readIds.add(id));
    }

    setReadChapterIds(readIds);
  }, [data, activeProviderSeries, data?.mediaListEntry?.progress]);

  // Refresh downloaded chapters
  const refreshDownloadedChapters = useCallback(async (providerMangaId?: number) => {
    if (!providerMangaId) {
      setDownloadedChapterIds(new Set());
      setDownloadedChaptersByNumber({});
      return;
    }
    try {
      const chapters = await api.listDownloadedChapters(providerMangaId);
      const downloadedIds = new Set<string>();
      const byNumber: Record<string, number> = {};
      chapters.forEach((chapter) => {
        byNumber[chapter.chapterNumber] = chapter.id;
      });
      if (activeProviderSeries?.chapters) {
        activeProviderSeries.chapters.forEach((chapter) => {
          if (byNumber[chapter.number]) {
            downloadedIds.add(chapter.id);
          }
        });
      }
      setDownloadedChapterIds(downloadedIds);
      setDownloadedChaptersByNumber(byNumber);
    } catch (error) {
      console.warn('Failed to load downloaded chapters', error);
      setDownloadedChapterIds(new Set());
      setDownloadedChaptersByNumber({});
    }
  }, [activeProviderSeries]);

  useEffect(() => {
    refreshDownloadedChapters(activeProviderSeries?.providerMangaId);
  }, [activeProviderSeries?.providerMangaId, activeProviderSeries?.chapters?.length, refreshDownloadedChapters]);

  useEffect(() => {
    setSelectionMode(false);
    setSelectedChapterIds(new Set());
  }, [activeProviderSeries?.id]);

  // --- Live download progress (per chapter) ---
  const {
    progressByChapterId: downloadProgress,
    activeCount: activeDownloadCount,
    refresh: refreshDownloadProgress,
  } = useDownloadProgress({
    enabled: Boolean(activeProviderSeries),
    onChapterCompleted: () => {
      void refreshDownloadedChapters(activeProviderSeries?.providerMangaId);
    },
  });

  // --- Filtered chapters ---
  const filteredChapters = useMemo(() => {
    if (!activeProviderSeries) return [];
    if (!chapterSearchQuery) return activeProviderSeries.chapters;

    const lowerQuery = chapterSearchQuery.toLowerCase();
    const filtered = activeProviderSeries.chapters.filter(ch =>
      ch.number.toLowerCase().includes(lowerQuery) || ch.title.toLowerCase().includes(lowerQuery)
    );

    const queryNum = parseFloat(chapterSearchQuery);
    return filtered.sort((a, b) => {
      if (a.number === chapterSearchQuery) return -1;
      if (b.number === chapterSearchQuery) return 1;
      const aNum = parseFloat(a.number);
      const bNum = parseFloat(b.number);
      if (!isNaN(queryNum) && !isNaN(aNum) && !isNaN(bNum)) {
        const distA = Math.abs(aNum - queryNum);
        const distB = Math.abs(bNum - queryNum);
        if (distA !== distB) return distA - distB;
      }
      return 0;
    });
  }, [activeProviderSeries, chapterSearchQuery]);

  // Reset pagination when search changes
  useEffect(() => {
    if (chapterSearchQuery) {
      setVisibleChapters(10000);
    } else {
      setVisibleChapters(100);
    }
  }, [chapterSearchQuery]);

  // --- Handlers ---
  const handleToggleChapterRead = useCallback((chapterId: string) => {
    if (!data || !activeProviderSeries) return;
    const chapter = activeProviderSeries.chapters.find((c) => c.id === chapterId);
    if (!chapter) return;
    const updated = history.toggleRead({
      seriesId: dataSource === 'AniList' ? data.id : activeProviderSeries.id,
      anilistId: dataSource === 'AniList' ? data.id : undefined,
      providerSeriesId: activeProviderSeries.id,
      seriesTitle: data.title,
      seriesImage: data.image,
      chapterId: chapter.id,
      chapterNumber: chapter.number,
      chapterTitle: chapter.title,
      source: activeProviderSeries.source || selectedProvider,
    });
    setReadChapterIds(new Set(updated));
  }, [data, activeProviderSeries, dataSource, selectedProvider]);

  const handleMarkReadUpTo = useCallback((chapterNumber: string) => {
    if (!data || !activeProviderSeries) return;
    const ids: string[] = [];
    for (const ch of activeProviderSeries.chapters) {
      const num = parseChapterNumber(ch.number);
      const targetNum = parseChapterNumber(chapterNumber);
      if (num !== null && targetNum !== null && num <= targetNum) {
        ids.push(ch.id);
      }
    }
    if (ids.length === 0) return;
    const target = activeProviderSeries.chapters.find((c) => c.number === chapterNumber);
    setReadChapterIds((prev) => new Set([...prev, ...ids]));
    history.add({
      seriesId: dataSource === 'AniList' ? data.id : activeProviderSeries.id,
      anilistId: dataSource === 'AniList' ? data.id : undefined,
      providerSeriesId: activeProviderSeries.id,
      seriesTitle: data.title,
      seriesImage: data.image,
      chapterId: target?.id || ids[ids.length - 1],
      chapterNumber,
      chapterTitle: target?.title || `Chapter ${chapterNumber}`,
      source: activeProviderSeries.source || selectedProvider,
      readChapters: ids,
    });
    notify(`Marked up to chapter ${chapterNumber} as read.`, 'success');
  }, [data, activeProviderSeries, dataSource, selectedProvider, notify]);

  const handleDownloadChapter = useCallback(async (chapter: Chapter) => {
    if (!activeProviderSeries) return;
    if (downloadedChapterIds.has(chapter.id)) {
      notify(`Chapter ${chapter.number} is already downloaded.`, 'success');
      return;
    }
    if (queuedChapterIds.has(chapter.id)) {
      notify(`Chapter ${chapter.number} is already queued.`, 'info');
      return;
    }

    setQueuedChapterIds((prev) => new Set(prev).add(chapter.id));
    try {
      const activeSource = activeProviderSeries.source as Source;
      const downloadProvider = isProviderSource(activeSource) ? activeSource : selectedProvider;

      await api.queueDownload({
        provider: downloadProvider,
        providerSeriesId: activeProviderSeries.id,
        chapterId: chapter.id,
        chapterUrl: chapter.url,
        chapterNumber: chapter.number,
        chapterTitle: chapter.title,
        seriesTitle: activeProviderSeries.title,
        seriesImage: activeProviderSeries.image,
        seriesStatus: activeProviderSeries.status,
        seriesRating: activeProviderSeries.rating,
        seriesChapters: activeProviderSeries.chapters?.length
          ? String(activeProviderSeries.chapters.length)
          : undefined,
      });
      notify(`Chapter ${chapter.number} added to downloads.`, 'success');
      refreshDownloadProgress();
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Failed to queue download';
      notify(msg, 'error');
    } finally {
      setQueuedChapterIds((prev) => {
        const next = new Set(prev);
        next.delete(chapter.id);
        return next;
      });
    }
  }, [
    activeProviderSeries,
    downloadedChapterIds,
    queuedChapterIds,
    selectedProvider,
    refreshDownloadProgress,
    notify,
  ]);

  const handleBatchDownload = useCallback(async () => {
    if (!activeProviderSeries || batchDownloading) return;
    const selectedChapters = activeProviderSeries.chapters.filter((ch) =>
      selectedChapterIds.has(ch.id),
    );
    if (selectedChapters.length === 0) {
      notify('Select chapters to download.', 'error');
      return;
    }

    setBatchDownloading(true);
    let queued = 0;
    let skipped = 0;
    let failed = 0;

    for (const chapter of selectedChapters) {
      if (downloadedChapterIds.has(chapter.id) || queuedChapterIds.has(chapter.id)) {
        skipped += 1;
        continue;
      }
      const activeSource = activeProviderSeries.source as Source;
      const downloadProvider = isProviderSource(activeSource) ? activeSource : selectedProvider;
      setQueuedChapterIds((prev) => new Set(prev).add(chapter.id));
      try {
        await api.queueDownload({
          provider: downloadProvider,
          providerSeriesId: activeProviderSeries.id,
          chapterId: chapter.id,
          chapterUrl: chapter.url,
          chapterNumber: chapter.number,
          chapterTitle: chapter.title,
          seriesTitle: activeProviderSeries.title,
          seriesImage: activeProviderSeries.image,
          seriesStatus: activeProviderSeries.status,
          seriesRating: activeProviderSeries.rating,
          seriesChapters: activeProviderSeries.chapters?.length
            ? String(activeProviderSeries.chapters.length)
            : undefined,
        });
        queued += 1;
      } catch {
        failed += 1;
      } finally {
        setQueuedChapterIds((prev) => {
          const next = new Set(prev);
          next.delete(chapter.id);
          return next;
        });
      }
    }

    await refreshDownloadedChapters(activeProviderSeries.providerMangaId);
    setBatchDownloading(false);
    setSelectedChapterIds(new Set());
    setSelectionMode(false);
    refreshDownloadProgress();

    if (queued > 0) notify(`Queued ${queued} chapters for download.`, 'success');
    if (skipped > 0) notify(`${skipped} chapters already queued or downloaded.`, 'info');
    if (failed > 0) notify(`Failed to queue ${failed} chapters.`, 'error');
  }, [
    activeProviderSeries,
    batchDownloading,
    selectedChapterIds,
    downloadedChapterIds,
    queuedChapterIds,
    selectedProvider,
    refreshDownloadedChapters,
    refreshDownloadProgress,
    notify,
  ]);

  const handleOpenDownload = useCallback((chapterNumber: string) => {
    const downloadId = downloadedChaptersByNumber[chapterNumber];
    if (!downloadId) return;
    window.open(api.getDownloadFileUrl(downloadId), '_blank', 'noopener');
  }, [downloadedChaptersByNumber]);

  const toggleChapterSelection = useCallback((chapterId: string) => {
    setSelectedChapterIds((prev) => {
      const next = new Set(prev);
      if (next.has(chapterId)) {
        next.delete(chapterId);
      } else {
        next.add(chapterId);
      }
      return next;
    });
  }, []);

  const handleCatchUpToLatest = useCallback(() => {
    if (!activeProviderSeries) return;
    const latest = getLatestChapter(activeProviderSeries.chapters);
    if (!latest) return;
    handleMarkReadUpTo(latest.number);
    notify('Caught up to latest chapter.', 'success');
  }, [activeProviderSeries, handleMarkReadUpTo, notify]);

  const handleClearReadHistory = useCallback(() => {
    if (!data || !activeProviderSeries) return;
    const confirmed = window.confirm('Clear read history for this series?');
    if (!confirmed) return;
    history.clearSeries({
      seriesId: dataSource === 'AniList' ? data.id : activeProviderSeries.id,
      anilistId: dataSource === 'AniList' ? data.id : undefined,
      providerSeriesId: activeProviderSeries.id,
      title: data.title,
    });
    setReadChapterIds(new Set());
    setHistoryMatch(null);
    notify('Read history cleared.', 'success');
  }, [data, activeProviderSeries, dataSource, notify]);

  const handleMarkReadRange = useCallback(() => {
    if (!data || !activeProviderSeries) return;
    if (!rangeStart || !rangeEnd) {
      notify('Enter a start and end chapter.', 'error');
      return;
    }

    const startValue = parseChapterNumber(rangeStart);
    const endValue = parseChapterNumber(rangeEnd);
    if (startValue === null || endValue === null) {
      notify('Enter valid chapter numbers.', 'error');
      return;
    }

    const from = Math.min(startValue, endValue);
    const to = Math.max(startValue, endValue);
    const ids = activeProviderSeries.chapters
      .map((ch) => ({ ch, num: parseChapterNumber(ch.number) }))
      .filter((item): item is { ch: typeof activeProviderSeries['chapters'][number]; num: number } =>
        item.num !== null && item.num >= from && item.num <= to)
      .map((item) => item.ch.id);

    if (ids.length === 0) {
      notify('No chapters found in that range.', 'error');
      return;
    }

    setRangeMarking(true);
    try {
      const merged = new Set<string>(readChapterIds);
      ids.forEach((id) => merged.add(id));
      setReadChapterIds(new Set(merged));

      const targetChapter =
        activeProviderSeries.chapters.find((c) => parseChapterNumber(c.number) === to) ||
        activeProviderSeries.chapters.find((c) => ids.includes(c.id));

      history.add({
        seriesId: dataSource === 'AniList' ? data.id : activeProviderSeries.id,
        anilistId: dataSource === 'AniList' ? data.id : undefined,
        providerSeriesId: activeProviderSeries.id,
        seriesTitle: data.title,
        seriesImage: data.image,
        chapterId: targetChapter?.id || ids[ids.length - 1],
        chapterNumber: targetChapter?.number || rangeEnd,
        chapterTitle: targetChapter?.title || `Chapter ${rangeEnd}`,
        source: activeProviderSeries.source || selectedProvider,
        readChapters: Array.from(merged),
      });

      notify(`Marked chapters ${from} - ${to} as read.`, 'success');
    } finally {
      setRangeMarking(false);
    }
  }, [data, activeProviderSeries, dataSource, rangeStart, rangeEnd, readChapterIds, selectedProvider, notify]);

  const handleStatusUpdate = useCallback(async (status: string) => {
    if (!user) {
      notify("Login to manage your library.", 'error');
      return;
    }
    if (!data) return;
    setUpdatingStatus(true);
    try {
      const success = await anilistApi.updateStatus(parseInt(data.id), status);
      if (success) {
        setUserStatus(status);
        notify(`Added to ${STATUS_LABELS[status]} list`, 'success');
      } else {
        notify("Failed to update status. Please try again.", 'error');
      }
    } catch (e) {
      console.error(e);
      notify("An error occurred while communicating with AniList.", 'error');
    } finally {
      setUpdatingStatus(false);
    }
  }, [data, user, notify]);

  const navigateToReader = useCallback((chapter: Chapter) => {
    if (!activeProviderSeries) return;
    const isAniListSrc = data?.source === 'AniList';
    const chapterNum = parseFloat(chapter.number.replace(/[^0-9.]/g, ''));
    onNavigate('reader', {
      chapterId: chapter.id,
      seriesId: seriesId,
      anilistId: isAniListSrc ? data?.id : undefined,
      providerSeriesId: activeProviderSeries.id,
      providerMangaId: activeProviderSeries.providerMangaId,
      chapterNumber: !isNaN(chapterNum) ? chapterNum : undefined,
      chapters: activeProviderSeries.chapters,
      seriesTitle: data?.title,
      seriesImage: data?.image,
      source: activeProviderSeries.source || selectedProvider,
      seriesStatus: activeProviderSeries.status,
    });
  }, [activeProviderSeries, data, seriesId, selectedProvider, onNavigate]);

  const resumeChapter = useMemo(() => {
    if (!activeProviderSeries?.chapters?.length) return null;
    const progress = data?.mediaListEntry?.progress;
    if (progress && typeof progress === 'number' && progress > 0) {
      return getChapterByProgress(activeProviderSeries.chapters, progress) || getLatestChapter(activeProviderSeries.chapters);
    }
    // Check history for last read
    const match = historyMatch;
    if (match?.chapterNumber) {
      const ch = activeProviderSeries.chapters.find(c => c.number === match.chapterNumber);
      if (ch) return ch;
    }
    return activeProviderSeries.chapters[0];
  }, [activeProviderSeries, data, historyMatch]);

  const showChapters = Boolean(activeProviderSeries && activeProviderSeries.chapters.length > 0);
  const isAniListSource = dataSource === 'AniList';

  const handleLoadMore = useCallback(() => {
    setVisibleChapters((current) => current + 100);
  }, []);

  return {
    activeTab,
    setActiveTab,
    activeProviderSeries,
    setActiveProviderSeries,
    selectedProvider,
    setSelectedProvider,
    chapterSearchQuery,
    setChapterSearchQuery,
    visibleChapters,
    setVisibleChapters,
    userStatus,
    setUserStatus,
    readChapterIds,
    downloadedChapterIds,
    downloadedChaptersByNumber,
    queuedChapterIds,
    downloadProgress,
    activeDownloadCount,
    selectionMode,
    setSelectionMode,
    batchDownloading,
    rangeStart,
    setRangeStart,
    rangeEnd,
    setRangeEnd,
    rangeMarking,
    filteredChapters,
    showChapters,
    isAniListSource,
    navigateToReader,
    handleToggleChapterRead,
    handleMarkReadUpTo,
    handleDownloadChapter,
    handleBatchDownload,
    handleOpenDownload,
    handleCatchUpToLatest,
    handleClearReadHistory,
    handleMarkReadRange,
    toggleChapterSelection,
    selectedChapterIds,
    setSelectedChapterIds,
    handleLoadMore,
    resumeChapter,
    historyMatch,
    showStatusMenu,
    updatingStatus,
    setShowStatusMenu,
    onStatusUpdate: handleStatusUpdate,
  }
}