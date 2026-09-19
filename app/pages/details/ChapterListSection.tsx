import React from 'react';
import { motion } from 'framer-motion';
import type { Chapter } from '../../types';
import { ChevronLeft, SearchIcon } from '../../components/Icons';
import type { DownloadProgressEntry } from './useDownloadProgress';

interface ChapterListSectionProps {
  chaptersCount?: number;
  isAniListSource: boolean;
  showProviderRemap: boolean;
  chapterSearchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onStartProviderRemap: () => void;
  onCancelProviderRemap: () => void;
  onCatchUpToLatest: () => void;
  onClearReadHistory: () => void;
  rangeStart: string;
  rangeEnd: string;
  rangeMarking: boolean;
  onRangeStartChange: (val: string) => void;
  onRangeEndChange: (val: string) => void;
  onMarkReadRange: () => void;
  selectionMode: boolean;
  selectedChapterIds: Set<string>;
  onToggleSelectionMode: () => void;
  onClearSelection: () => void;
  batchDownloading: boolean;
  onBatchDownload: () => void;
  filteredChapters: Chapter[];
  visibleChapters: number;
  readChapterIds: Set<string>;
  downloadedChapterIds: Set<string>;
  queuedChapterIds: Set<string>;
  downloadProgress: Record<string, DownloadProgressEntry>;
  activeDownloadCount: number;
  onToggleChapterSelection: (id: string) => void;
  onNavigateToReader: (chapter: Chapter) => void;
  onToggleChapterRead: (chapter: Chapter) => void;
  onMarkReadUpTo: (chapter: Chapter) => void;
  onOpenDownload: (chapterNumber: string) => void;
  onDownloadChapter: (chapter: Chapter) => void;
  onLoadMore: () => void;
}

export const ChapterListSection: React.FC<ChapterListSectionProps> = ({
  chaptersCount,
  isAniListSource,
  showProviderRemap,
  chapterSearchQuery,
  onSearchQueryChange,
  onStartProviderRemap,
  onCancelProviderRemap,
  onCatchUpToLatest,
  onClearReadHistory,
  rangeStart,
  rangeEnd,
  rangeMarking,
  onRangeStartChange,
  onRangeEndChange,
  onMarkReadRange,
  selectionMode,
  selectedChapterIds,
  onToggleSelectionMode,
  onClearSelection,
  batchDownloading,
  onBatchDownload,
  filteredChapters,
  visibleChapters,
  readChapterIds,
  downloadedChapterIds,
  queuedChapterIds,
  downloadProgress,
  activeDownloadCount,
  onToggleChapterSelection,
  onNavigateToReader,
  onToggleChapterRead,
  onMarkReadUpTo,
  onOpenDownload,
  onDownloadChapter,
  onLoadMore,
}) => {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <div className="flex flex-col gap-4 mb-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-2xl font-extrabold text-white flex items-center gap-3 tracking-tight">
              Available Chapters
              <span className="text-sm font-bold text-gray-400 bg-surfaceHighlight px-2.5 py-0.5 rounded-full border border-white/5">
                {chaptersCount}
              </span>
            </h3>
            {activeDownloadCount > 0 && (
              <span className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary bg-primary/10 border border-primary/30 px-2.5 py-1 rounded-full">
                <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                Downloading {activeDownloadCount}
              </span>
            )}
            {isAniListSource && (
              <div className="flex items-center gap-2">
                <button
                  onClick={onStartProviderRemap}
                  className="px-3 py-1.5 rounded-lg bg-white/10 text-xs font-semibold text-white border border-white/10 hover:bg-white/20"
                >
                  Change Provider
                </button>
                {showProviderRemap && (
                  <button
                    onClick={onCancelProviderRemap}
                    className="px-3 py-1.5 rounded-lg bg-white/5 text-xs font-semibold text-gray-300 border border-white/10 hover:bg-white/10"
                  >
                    Cancel
                  </button>
                )}
              </div>
            )}
          </div>
          <div className="relative w-full sm:w-72 group ml-auto">
            <div className="absolute inset-y-0 left-3.5 flex items-center pointer-events-none text-gray-500 group-focus-within:text-primary transition-colors">
              <SearchIcon className="w-5 h-5" />
            </div>
            <input
              type="text"
              placeholder="Search chapter..."
              className="w-full bg-surfaceHighlight border border-white/10 rounded-xl py-2.5 pl-10 pr-4 text-sm font-medium text-white focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all"
              value={chapterSearchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={onCatchUpToLatest}
            title="Marks all chapters up to the newest as read."
            className="px-4 py-2 rounded-lg bg-white/10 text-sm font-semibold text-white border border-white/10 hover:bg-white/20"
          >
            Mark Latest Read
          </button>
          <button
            onClick={onClearReadHistory}
            title="Clears local read history for this series."
            className="px-4 py-2 rounded-lg bg-white/5 text-sm font-semibold text-gray-300 border border-white/10 hover:bg-white/10"
          >
            Clear History
          </button>
          <div className="flex flex-wrap items-center gap-2 bg-white/5 border border-white/10 rounded-lg px-2 py-1.5">
            <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              Range
            </span>
            <input
              type="text"
              inputMode="decimal"
              pattern="[0-9.]*"
              placeholder="1"
              value={rangeStart}
              onChange={(event) => onRangeStartChange(event.target.value)}
              className="w-16 h-8 bg-surfaceHighlight/70 border border-white/10 rounded-md px-2 text-xs font-semibold text-white focus:outline-none focus:border-primary"
            />
            <span className="text-xs text-gray-500">to</span>
            <input
              type="text"
              inputMode="decimal"
              pattern="[0-9.]*"
              placeholder="10"
              value={rangeEnd}
              onChange={(event) => onRangeEndChange(event.target.value)}
              className="w-16 h-8 bg-surfaceHighlight/70 border border-white/10 rounded-md px-2 text-xs font-semibold text-white focus:outline-none focus:border-primary"
            />
            <button
              onClick={onMarkReadRange}
              disabled={rangeMarking || !rangeStart || !rangeEnd}
              className={`h-8 px-3 rounded-md text-[11px] font-semibold uppercase tracking-wide border transition-colors ${
                rangeMarking || !rangeStart || !rangeEnd
                  ? 'bg-white/5 text-gray-500 border-white/10'
                  : 'bg-primary/80 text-black border-primary hover:brightness-110'
              }`}
            >
              {rangeMarking ? 'Marking...' : 'Mark Range'}
            </button>
          </div>
          <button
            onClick={onToggleSelectionMode}
            title="Select chapters to download in a batch."
            className={`px-4 py-2 rounded-lg text-sm font-semibold border transition-colors ${
              selectionMode
                ? 'bg-primary text-black border-primary'
                : 'bg-white/10 text-white border-white/10 hover:bg-white/20'
            }`}
          >
            {selectionMode ? `Selecting (${selectedChapterIds.size})` : 'Select Chapters'}
          </button>
          {selectionMode && (
            <>
              <button
                onClick={onBatchDownload}
                disabled={batchDownloading || selectedChapterIds.size === 0}
                className={`px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors ${
                  batchDownloading || selectedChapterIds.size === 0
                    ? 'bg-white/5 text-gray-500 border-white/10'
                    : 'bg-primary/90 text-black border-primary hover:brightness-110'
                }`}
              >
                {batchDownloading
                  ? 'Queueing...'
                  : `Download Selected (${selectedChapterIds.size})`}
              </button>
              <button
                onClick={onClearSelection}
                className="px-3 py-2.5 rounded-xl text-xs font-semibold text-gray-300 border border-white/10 hover:bg-white/10"
              >
                Clear
              </button>
            </>
          )}
        </div>
      </div>

      {filteredChapters.length > 0 ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filteredChapters.slice(0, visibleChapters).map((chapter, idx) => {
              const isRead = readChapterIds.has(chapter.id);
              const isDownloaded = downloadedChapterIds.has(chapter.id);
              const isQueued = queuedChapterIds.has(chapter.id);
              const isSelected = selectedChapterIds.has(chapter.id);
              const progress = downloadProgress[chapter.id];
              const isDownloading = progress?.status === 'downloading';
              const isQueuedJob = isQueued || progress?.status === 'queued';
              const isFailed = progress?.status === 'failed';
              return (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: idx < 20 ? idx * 0.03 : 0 }}
                  key={chapter.id}
                  onClick={() => {
                    if (selectionMode) {
                      onToggleChapterSelection(chapter.id);
                      return;
                    }
                    onNavigateToReader(chapter);
                  }}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      if (selectionMode) {
                        onToggleChapterSelection(chapter.id);
                        return;
                      }
                      onNavigateToReader(chapter);
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open ${chapter.title}`}
                  className={`flex items-center justify-between p-4 rounded-xl border transition-all group text-left cursor-pointer ${
                    selectionMode && isSelected
                      ? 'bg-primary/10 border-primary/50 ring-1 ring-primary/40'
                      : isDownloaded
                        ? `bg-primary/5 hover:bg-primary/10 border-primary/30 ${
                            isRead ? 'ring-1 ring-emerald-400/40' : ''
                          }`
                        : isRead
                          ? 'bg-emerald-500/10 border-emerald-500/30'
                          : 'bg-surface hover:bg-surfaceHighlight border-white/5 hover:border-white/10'
                  }`}
                  whileHover={{ x: 5 }}
                >
                  <div className="flex-1 min-w-0 pr-4">
                    <div className="flex items-center gap-2">
                      {selectionMode && (
                        <div
                          className={`h-4 w-4 rounded border ${
                            isSelected ? 'bg-primary border-primary' : 'border-white/20'
                          }`}
                        />
                      )}
                      <h4
                        className={`font-bold text-[15px] transition-colors truncate ${
                          isRead ? 'text-emerald-100' : 'text-gray-200 group-hover:text-primary'
                        }`}
                      >
                        {chapter.title.toLowerCase().includes('chapter') ||
                        chapter.title.toLowerCase().includes('episode')
                          ? chapter.title
                          : `Chapter ${chapter.number}${chapter.title ? ` - ${chapter.title}` : ''}`}
                        {isRead && (
                          <span className="ml-2 text-[9px] uppercase tracking-wider text-emerald-300">
                            Read
                          </span>
                        )}
                        {isDownloaded && (
                          <span className="ml-2 text-[9px] uppercase tracking-wider text-primary/80">
                            Downloaded
                          </span>
                        )}
                      </h4>
                    </div>
                    <p className="text-xs font-medium text-gray-500 mt-1.5">{chapter.date}</p>
                    {isDownloading && (
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1 w-full max-w-[180px] overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full bg-primary transition-[width] duration-300"
                            style={{ width: `${Math.max(4, progress?.percent ?? 0)}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-bold text-primary/90 tabular-nums">
                          {progress?.total
                            ? `${progress.current}/${progress.total}`
                            : 'Fetching...'}
                        </span>
                      </div>
                    )}
                    {isFailed && !isDownloading && (
                      <p className="mt-1.5 text-[10px] font-bold uppercase tracking-wide text-red-400">
                        Download failed
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleChapterRead(chapter);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border transition-colors ${
                        isRead
                          ? 'border-emerald-400/40 text-emerald-300 bg-emerald-500/10'
                          : 'border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                      }`}
                    >
                      {isRead ? 'Read' : 'Mark'}
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onMarkReadUpTo(chapter);
                      }}
                      title="Mark this and previous chapters as read"
                      className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border border-primary/30 text-primary/80 hover:text-primary hover:border-primary/60 transition-colors"
                    >
                      Up to
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        if (isDownloaded) {
                          onOpenDownload(chapter.number);
                          return;
                        }
                        if (!isQueuedJob) {
                          void onDownloadChapter(chapter);
                        }
                      }}
                      title={isDownloaded ? 'Open downloaded file' : 'Download for offline reading'}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border transition-colors ${
                        isDownloaded
                          ? 'border-primary/60 text-primary bg-primary/10'
                          : isDownloading
                            ? 'border-primary/50 text-primary bg-primary/10'
                            : isQueuedJob
                              ? 'border-white/10 text-gray-500 bg-white/5'
                              : 'border-white/10 text-gray-400 hover:text-white hover:border-white/20'
                      }`}
                    >
                      {isDownloaded
                        ? 'Open'
                        : isDownloading
                          ? `${progress?.percent ?? 0}%`
                          : isQueuedJob
                            ? 'Queued'
                            : 'Download'}
                    </button>
                    <ChevronLeft className="w-5 h-5 text-gray-600 group-hover:text-primary rotate-180 transition-colors" />
                  </div>
                </motion.div>
              );
            })}
          </div>

          {visibleChapters < filteredChapters.length && !chapterSearchQuery && (
            <div className="mt-10 flex justify-center">
              <button
                onClick={onLoadMore}
                className="px-8 py-3 bg-surfaceHighlight hover:bg-white/10 border border-white/10 rounded-full text-sm font-bold transition-colors"
              >
                Load More Chapters
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="py-16 text-center text-gray-500">
          <p className="text-lg">No chapters found matching "{chapterSearchQuery}"</p>
        </div>
      )}
    </motion.div>
  );
};

export default ChapterListSection;
