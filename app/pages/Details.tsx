import React, { useEffect, useMemo, useState } from 'react';
import { SeriesDetails, Chapter } from '../types';
import { api } from '../lib/api';
import { isProviderSource, providerLabel, providerShortLabel, providerBaseUrl, type Source } from '../lib/providers';
import { Providers, type ProviderType } from '@manverse/core';
import { useNotification } from '../lib/notifications';
import type { View } from '../lib/navigation';
import { useDetailsChapters } from './details/useDetailsChapters';
import { useDetailsProviders } from './details/useDetailsProviders';
import { getProviderErrorInfo } from '../lib/provider-status';
import { buildProviderSearchTerms } from './details/provider-search';
import { normalizeProviderInput } from './details/provider-search';
import { getChapterByProgress, getLatestChapter, getReadIdsForProgress } from './details/chapter-utils';
import { history } from '../lib/history';
import {
  DEFAULT_PROVIDER,
  detectProviderFromSeriesId,
} from './details/helpers';
import type { ReconcileChoice, ReconcileContext } from './details/types';
import type { ProviderErrorInfo } from '../lib/provider-status';
import DetailsHero from './details/DetailsHero';
import DetailsInfoTab from './details/DetailsInfoTab';
import DetailsRecommendationsTab from './details/DetailsRecommendationsTab';
import ProviderSelectionSection, { type ProviderStatusItem } from './details/ProviderSelectionSection';
import ChapterListSection from './details/ChapterListSection';
import ReconcileModal from './details/ReconcileModal';

interface DetailsProps {
  seriesId: string;
  source?: Source;
  onNavigate: (view: View, data?: unknown) => void;
  onBack: () => void;
  user?: { id?: number } | null;
}

const Details: React.FC<DetailsProps> = ({ seriesId, source, onNavigate, onBack, user }) => {
  const { notify } = useNotification();

  // --- Core data fetching ---
  const [data, setData] = useState<SeriesDetails | null>(null);
  const [loading, setLoading] = useState(true);

  // --- Chapters state & handlers (extracted hook) ---
  const chapters = useDetailsChapters({
    seriesId,
    source,
    data,
    onNavigate,
    onBack,
    user,
  });
  const {
    activeTab,
    setActiveTab,
    activeProviderSeries,
    setActiveProviderSeries,
    selectedProvider,
    setSelectedProvider,
    chapterSearchQuery,
    setChapterSearchQuery,
    visibleChapters,
    userStatus,
    setUserStatus,
    readChapterIds,
    downloadedChapterIds,
    queuedChapterIds,
    selectionMode,
    batchDownloading,
    rangeStart,
    rangeEnd,
    rangeMarking,
    filteredChapters,
    showChapters,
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
    resumeChapter,
    historyMatch,
    showStatusMenu,
    updatingStatus,
    setShowStatusMenu,
    onStatusUpdate,
  } = chapters;

  // --- Provider search state & handlers (extracted hook) ---
  const providers = useDetailsProviders({
    seriesId,
    source,
    data,
    onNavigate,
    onBack,
    user,
  });
  const {
    providerLoading,
    providerRefreshing,
    providerCacheHit,
    providerResults,
    providerSearchScope,
    setProviderSearchScope,
    providerSearchPending,
    providerSearchTotal,
    providerSearchStatuses,
    providerSearchErrors,
    showProviderMenu,
    setShowProviderMenu,
    manualQuery,
    setManualQuery,
    manualProviderUrl,
    setManualProviderUrl,
    showProviderRemap,
    reconcileContext,
    reconcileChoice,
    setReconcileChoice: setProvReconcileChoice,
    reconcileLoading,
    setReconcileLoading: setProvReconcileLoading,
    linkedAniList,
    setLinkedAniList,
    showAniListRemap,
    setShowAniListRemap,
    anilistQuery,
    setAnilistQuery,
    anilistResults,
    setAnilistResults,
    anilistManualInput,
    setAnilistManualInput,
    anilistSearchLoading,
    linkingAniList,
    setLinkingAniList,
    showProviderHealth,
    scraperHealth,
    scraperQueue,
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
  } = providers;

  const dataSource: Source = data?.source ?? 'AniList';
  const isAniListSource2 = dataSource === 'AniList';

  // Load series details
  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const inferredProvider = detectProviderFromSeriesId(seriesId);
        const isNumericId = /^\d+$/.test(seriesId);
        const resolvedSource: Source = isNumericId
          ? 'AniList'
          : source && isProviderSource(source)
            ? source
            : inferredProvider ?? DEFAULT_PROVIDER;
        const details = await api.getSeriesDetails(seriesId, resolvedSource);
        setData(details);
        setUserStatus(details.userListStatus || null);

        if (isProviderSource(resolvedSource)) {
          setActiveProviderSeries(details);
        }
      } catch (e) {
        console.error(e);
        notify('Failed to load series details.', 'error');
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seriesId, source]);

  // Restore linked AniList entry from provider mapping
  useEffect(() => {
    if (!data) return;
    if (!isProviderSource(dataSource)) return;

    const providerId = activeProviderSeries?.id || data.id;
    const activeProviderSource = activeProviderSeries?.source;
    const inferredProvider = detectProviderFromSeriesId(providerId);
    const provider =
      activeProviderSource && isProviderSource(activeProviderSource)
        ? activeProviderSource
        : inferredProvider ?? dataSource;
    let cancelled = false;

    api
      .getProviderMappingByProviderId(providerId, provider)
      .then((mapping) => {
        if (cancelled) return;
        if (mapping.anilist) {
          const title = mapping.anilist.title_english || mapping.anilist.title_romaji;
          setLinkedAniList({
            id: mapping.anilist.id.toString(),
            title,
            image: mapping.anilist.cover_large || mapping.anilist.cover_medium || undefined,
          });
        } else {
          setLinkedAniList(null);
        }
      })
      .catch(() => {});

    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data, activeProviderSeries, dataSource]);

  // Fetch terms for auto provider search
  const searchTerms = useMemo(() => {
    if (!data || dataSource !== 'AniList') return [];
    return buildProviderSearchTerms(data);
  }, [data, dataSource]);

  // Provider search prefetch
  useEffect(() => {
    if (!data || dataSource !== 'AniList') return;
    if (providerLoading || providerResults !== null) return;
    if (searchTerms.length === 0) return;
    api.prefetchProviderSearch(searchTerms, selectedProvider);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.id, selectedProvider, searchTerms]);

  // Auto provider search for AniList sources
  const hasProviderChapters = (activeProviderSeries?.chapters?.length ?? 0) > 0;
  const providerSearchAlreadyDone = providerResults !== null || providerLoading;

  useEffect(() => {
    if (!data || dataSource !== 'AniList') return;
    if (hasProviderChapters) return;
    if (providerSearchAlreadyDone) return;
    if (searchTerms.length === 0) return;

    searchAllProviders(searchTerms).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [data?.id, dataSource, hasProviderChapters, providerSearchAlreadyDone]);

  const providerDisplay =
    providerSearchScope === 'all' ? 'All Providers' : providerLabel(selectedProvider);
  const providerShort =
    providerSearchScope === 'all' ? 'Providers' : providerShortLabel(selectedProvider);
  const providerBase = providerBaseUrl(selectedProvider).replace(/\/+$/, '');
  const providerPathHint =
    selectedProvider === Providers.Toonily
      ? 'serie'
      : selectedProvider === Providers.MangaGG
        ? 'comic'
        : selectedProvider === Providers.MangaFire
          ? 'manga'
          : selectedProvider === Providers.DemonicScans || selectedProvider === Providers.VortexScans
            ? 'manga'
            : 'series';
  const providerUrlHint =
    providerSearchScope === 'all'
      ? 'Paste provider URL...'
      : providerBase
        ? `${providerBase}/${providerPathHint}/...`
        : 'Provider URL';
  const isProviderSource2 = isProviderSource(dataSource);
  const providerBadge = isProviderSource2 ? providerShortLabel(dataSource) : providerShort;
  const hasRecommendations = data?.recommendations && data.recommendations.length > 0;
  const showProviderSelection = providerResults !== null && (!showChapters || showProviderRemap);
  const providerList = providerResults ?? [];
  const providerStatusList: ProviderStatusItem[] = useMemo(() => {
    return (Object.keys(providerSearchStatuses) as ProviderType[]).map((providerId) => ({
      id: providerId,
      label: providerShortLabel(providerId),
      status: providerSearchStatuses[providerId] ?? 'pending',
      error: providerSearchErrors[providerId],
    }));
  }, [providerSearchStatuses, providerSearchErrors]);
  const providerStatusValues = providerStatusList.map((p) => p.status);
  const providerSearchAllDone =
    providerSearchScope === 'all' &&
    providerStatusValues.length > 0 &&
    providerStatusValues.every((status) => status !== 'pending');
  const providerSearchAllFailed =
    providerSearchScope === 'all' &&
    providerStatusValues.length > 0 &&
    providerStatusValues.every((status) => status === 'failed');
  const providerFailureSummary = useMemo(
    () =>
      providerStatusList.filter((p) => p.status === 'failed' && p.error),
    [providerStatusList],
  );
  const resumeProviderId = historyMatch?.providerSeriesId;

  if (loading || !data) {
    return (
      <div className="min-h-[100dvh] min-h-app flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] min-h-app bg-background relative pb-20">
      <DetailsHero
        data={data}
        dataSource={dataSource}
        isAniListSource={isAniListSource2}
        providerBadge={providerBadge}
        user={user}
        onBack={onBack}
        showChapters={Boolean(showChapters)}
        resumeChapter={resumeChapter}
        historyMatch={historyMatch}
        onNavigateToReader={navigateToReader}
        activeProviderSeries={activeProviderSeries}
        onSearchAllProviders={handleSearchAllProviders}
        onSearchOnProvider={handleSearchOnProvider}
        providerLoading={providerLoading}
        providerSearchScope={providerSearchScope}
        showProviderMenu={showProviderMenu}
        onToggleProviderMenu={() => setShowProviderMenu((prev) => !prev)}
        onCloseProviderMenu={() => setShowProviderMenu(false)}
        userStatus={userStatus ?? undefined}
        updatingStatus={updatingStatus}
        showStatusMenu={showStatusMenu}
        onToggleStatusMenu={() => setShowStatusMenu((prev) => !prev)}
        onCloseStatusMenu={() => setShowStatusMenu(false)}
        onStatusUpdate={onStatusUpdate}
        linkedAniList={linkedAniList}
        showAniListRemap={showAniListRemap}
        onToggleAniListRemap={() => setShowAniListRemap((prev) => !prev)}
        anilistQuery={anilistQuery}
        onAnilistQueryChange={setAnilistQuery}
        anilistSearchLoading={anilistSearchLoading}
        onAniListSearch={handleAniListSearch}
        anilistResults={anilistResults}
        linkingAniList={linkingAniList}
        onLinkAniList={handleLinkAniList}
        anilistManualInput={anilistManualInput}
        onAnilistManualInputChange={setAnilistManualInput}
        onManualAniListLink={handleManualAniListLink}
      />

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        {/* --- Tab Navigation --- */}
        <div className="mt-20 border-b border-white/10 flex gap-8">
          <button
            onClick={() => setActiveTab('Chapters')}
            className={`pb-4 text-lg font-bold transition-all border-b-2 ${
              activeTab === 'Chapters' ? 'border-primary text-white' : 'border-transparent text-gray-400 hover:text-white'
            }`}
          >
            Chapters
          </button>
          {isAniListSource2 && (
            <button
              onClick={() => setActiveTab('Info')}
              className={`pb-4 text-lg font-bold transition-all border-b-2 ${
                activeTab === 'Info' ? 'border-primary text-white' : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              Info
            </button>
          )}
          {hasRecommendations && (
            <button
              onClick={() => setActiveTab('Recommendations')}
              className={`pb-4 text-lg font-bold transition-all border-b-2 ${
                activeTab === 'Recommendations' ? 'border-primary text-white' : 'border-transparent text-gray-400 hover:text-white'
              }`}
            >
              Recommendations
            </button>
          )}
        </div>

        {/* --- Content Area --- */}
        <div className="mt-10 min-h-[400px]">
          {/* TAB: CHAPTERS */}
          {activeTab === 'Chapters' && (
            <>
              {providerLoading && !providerResults && (
                <div className="space-y-8">
                  <div className="text-center py-8 text-gray-400 font-medium animate-pulse text-lg">
                    Searching {providerDisplay} repository...
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
                    {Array.from({ length: 10 }).map((_, index) => (
                      <div
                        key={`provider-skeleton-${index}`}
                        className="rounded-2xl bg-surfaceHighlight/40 border border-white/5 overflow-hidden animate-pulse"
                      >
                        <div className="aspect-[2/3] bg-white/5" />
                        <div className="p-4 space-y-3">
                          <div className="h-3 bg-white/10 rounded w-4/5" />
                          <div className="h-3 bg-white/10 rounded w-2/3" />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {!showChapters && resumeProviderId && (
                <div className="mb-8 p-6 rounded-2xl bg-surfaceHighlight/40 border border-white/10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                  <div>
                    <h4 className="text-lg font-bold text-white">Resume from your last read</h4>
                    <p className="text-sm text-gray-400 mt-1">
                      We found your progress on {providerShort}. Attach once and skip future searches.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => handleSelectProviderSeries(resumeProviderId, selectedProvider)}
                      className="px-5 py-2.5 rounded-xl bg-primary text-onPrimary font-bold text-sm shadow-lg shadow-primary/20"
                    >
                      Resume Ch {historyMatch?.chapterNumber}
                    </button>
                    <button
                      onClick={() => handleSearchOnProvider(selectedProvider)}
                      className="px-5 py-2.5 rounded-xl bg-white/5 text-white font-semibold text-sm border border-white/10 hover:bg-white/10"
                    >
                      Search Again
                    </button>
                  </div>
                </div>
              )}

              {/* Provider Search Results / Remap */}
              {showProviderSelection && (
                <ProviderSelectionSection
                  showProviderRemap={showProviderRemap}
                  providerDisplay={providerDisplay}
                  providerShort={providerShort}
                  providerRefreshing={providerRefreshing}
                  providerCacheHit={providerCacheHit}
                  showProviderHealth={showProviderHealth}
                  scraperHealth={scraperHealth}
                  scraperQueue={scraperQueue}
                  providerStatusList={providerStatusList}
                  providerStatusValues={providerStatusValues}
                  providerFailureSummary={providerFailureSummary}
                  providerLoading={providerLoading}
                  providerSearchTotal={providerSearchTotal}
                  providerSearchPending={providerSearchPending}
                  providerList={providerList}
                  providerSearchScope={providerSearchScope}
                  providerSearchAllFailed={providerSearchAllFailed}
                  providerSearchAllDone={providerSearchAllDone}
                  seriesTitle={data.title}
                  selectedProvider={selectedProvider}
                  manualQuery={manualQuery}
                  manualProviderUrl={manualProviderUrl}
                  providerUrlHint={providerUrlHint}
                  onSelectProviderSeries={handleSelectProviderSeries}
                  onSetSearchScope={setProviderSearchScope}
                  onSelectProvider={setSelectedProvider}
                  onManualQueryChange={setManualQuery}
                  onManualSearch={handleManualSearch}
                  onManualUrlChange={setManualProviderUrl}
                  onManualUrlMap={handleManualUrlMap}
                />
              )}

              {/* Chapters */}
              {showChapters && (
                <ChapterListSection
                  chaptersCount={activeProviderSeries?.chapters.length}
                  isAniListSource={isAniListSource2}
                  showProviderRemap={showProviderRemap}
                  chapterSearchQuery={chapterSearchQuery}
                  onSearchQueryChange={setChapterSearchQuery}
                  onStartProviderRemap={startProviderRemap}
                  onCancelProviderRemap={cancelProviderRemap}
                  onCatchUpToLatest={handleCatchUpToLatest}
                  onClearReadHistory={handleClearReadHistory}
                  rangeStart={rangeStart}
                  rangeEnd={rangeEnd}
                  rangeMarking={rangeMarking}
                  onRangeStartChange={chapters.setRangeStart}
                  onRangeEndChange={chapters.setRangeEnd}
                  onMarkReadRange={handleMarkReadRange}
                  selectionMode={selectionMode}
                  selectedChapterIds={chapters.selectedChapterIds}
                  onToggleSelectionMode={() => {
                    chapters.setSelectionMode((prev) => !prev);
                    chapters.setSelectedChapterIds(new Set());
                  }}
                  onClearSelection={() => chapters.setSelectedChapterIds(new Set())}
                  batchDownloading={batchDownloading}
                  onBatchDownload={handleBatchDownload}
                  filteredChapters={filteredChapters}
                  visibleChapters={visibleChapters}
                  readChapterIds={readChapterIds}
                  downloadedChapterIds={downloadedChapterIds}
                  queuedChapterIds={queuedChapterIds}
                  downloadProgress={chapters.downloadProgress}
                  activeDownloadCount={chapters.activeDownloadCount}
                  onToggleChapterSelection={toggleChapterSelection}
                  onNavigateToReader={navigateToReader}
                  onToggleChapterRead={(chapter) => handleToggleChapterRead(chapter.id)}
                  onMarkReadUpTo={(chapter) => handleMarkReadUpTo(chapter.number)}
                  onOpenDownload={handleOpenDownload}
                  onDownloadChapter={(chapter) => void handleDownloadChapter(chapter)}
                  onLoadMore={chapters.handleLoadMore}
                />
              )}

              {/* Empty State */}
              {!showChapters && !providerResults && !providerLoading && isAniListSource2 && (
                <div className="p-12 rounded-2xl bg-surfaceHighlight/10 border border-white/5 text-center">
                  <p className="text-gray-400 text-lg font-medium">Select a provider to find chapters for this series.</p>
                </div>
              )}
            </>
          )}

          {/* TAB: INFO */}
          {activeTab === 'Info' && isAniListSource2 && <DetailsInfoTab data={data} />}

          {/* TAB: RECOMMENDATIONS */}
          {activeTab === 'Recommendations' && hasRecommendations && (
            <DetailsRecommendationsTab
              recommendations={data.recommendations!}
              onNavigate={onNavigate}
            />
          )}
        </div>
      </div>

      {reconcileContext && (
        <ReconcileModal
          context={reconcileContext}
          choice={reconcileChoice}
          loading={reconcileLoading}
          onChoiceChange={setProvReconcileChoice}
          onApply={() => void applyReconcile()}
          onClose={closeReconcile}
        />
      )}
    </div>
  );
};

export default Details;
