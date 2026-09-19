import React from 'react';
import { motion } from 'framer-motion';
import type { Chapter, Series, SeriesDetails } from '../../types';
import type { HistoryItem } from '../../lib/history';
import {
  ChevronLeft,
  ChevronDown,
  StarIcon,
  SearchIcon,
  LibraryIcon,
} from '../../components/Icons';
import {
  type ProviderType,
  type Source,
  isProviderSource,
} from '../../lib/providers';
import {
  formatTimeAgo,
  PROVIDERS,
  EXPERIMENTAL_PROVIDERS,
} from './helpers';

interface DetailsHeroProps {
  data: SeriesDetails;
  dataSource: Source;
  isAniListSource: boolean;
  providerBadge: string;
  user?: { id?: number } | null;
  onBack: () => void;
  showChapters: boolean;
  resumeChapter: Chapter | null;
  historyMatch: HistoryItem | null;
  onNavigateToReader: (chapter: Chapter) => void;
  activeProviderSeries: SeriesDetails | null;
  onSearchAllProviders: () => void;
  onSearchOnProvider: (provider: ProviderType) => void;
  providerLoading: boolean;
  providerSearchScope: 'single' | 'all';
  showProviderMenu: boolean;
  onToggleProviderMenu: () => void;
  onCloseProviderMenu: () => void;
  userStatus?: string;
  updatingStatus: boolean;
  showStatusMenu: boolean;
  onToggleStatusMenu: () => void;
  onCloseStatusMenu: () => void;
  onStatusUpdate: (status: string) => void;
  linkedAniList: { id: string; title: string; image?: string } | null;
  showAniListRemap: boolean;
  onToggleAniListRemap: () => void;
  anilistQuery: string;
  onAnilistQueryChange: (query: string) => void;
  anilistSearchLoading: boolean;
  onAniListSearch: () => void;
  anilistResults: Series[];
  linkingAniList: boolean;
  onLinkAniList: (id: string, result: Series) => void;
  anilistManualInput: string;
  onAnilistManualInputChange: (val: string) => void;
  onManualAniListLink: () => void;
}

const STATUS_LABELS: Record<string, string> = {
  CURRENT: 'Reading',
  PLANNING: 'Planning',
  COMPLETED: 'Completed',
  DROPPED: 'Dropped',
  PAUSED: 'Paused',
  REPEATING: 'Rereading',
};

export const DetailsHero: React.FC<DetailsHeroProps> = ({
  data,
  dataSource,
  isAniListSource,
  providerBadge,
  user,
  onBack,
  showChapters,
  resumeChapter,
  historyMatch,
  onNavigateToReader,
  activeProviderSeries,
  onSearchAllProviders,
  onSearchOnProvider,
  providerLoading,
  providerSearchScope,
  showProviderMenu,
  onToggleProviderMenu,
  onCloseProviderMenu,
  userStatus,
  updatingStatus,
  showStatusMenu,
  onToggleStatusMenu,
  onCloseStatusMenu,
  onStatusUpdate,
  linkedAniList,
  showAniListRemap,
  onToggleAniListRemap,
  anilistQuery,
  onAnilistQueryChange,
  anilistSearchLoading,
  onAniListSearch,
  anilistResults,
  linkingAniList,
  onLinkAniList,
  anilistManualInput,
  onAnilistManualInputChange,
  onManualAniListLink,
}) => {
  return (
    <>
      {/* Dynamic Background with Fade In */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1 }}
        className="absolute top-0 left-0 w-full h-[60vh] overflow-hidden z-0 mask-gradient-b"
      >
        <img
          src={data.bannerImage || data.image}
          className="w-full h-full object-cover blur-3xl opacity-30 scale-110"
          alt="bg"
          loading="lazy"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 to-background" />
      </motion.div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 pt-5 sm:pt-8">
        <motion.button
          initial={{ x: -20, opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          onClick={onBack}
          className="mb-8 flex items-center gap-2.5 text-gray-300 hover:text-white transition-colors bg-black/40 hover:bg-black/60 px-6 py-3 rounded-full backdrop-blur-md font-bold text-base border border-white/5"
        >
          <ChevronLeft className="w-5 h-5" />
          <span>Back</span>
        </motion.button>

        <div className="flex flex-col md:flex-row gap-10 items-start">
          {/* Cover Image */}
          <motion.div
            initial={{ scale: 0.9, opacity: 0, y: 30 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ delay: 0.3, type: 'spring', stiffness: 100 }}
            className="w-56 sm:w-72 flex-shrink-0 mx-auto md:mx-0 rounded-2xl overflow-hidden shadow-2xl shadow-black/50 border border-white/5 ring-1 ring-white/10 relative"
          >
            <img
              src={data.image}
              alt={data.title}
              className="w-full h-auto object-cover"
              loading="lazy"
            />
          </motion.div>

          {/* Info with stagger */}
          <motion.div
            className="flex-1 space-y-8"
            initial="hidden"
            animate="visible"
            variants={{
              hidden: { opacity: 0 },
              visible: { opacity: 1, transition: { staggerChildren: 0.1, delayChildren: 0.4 } },
            }}
          >
            <motion.div
              variants={{ hidden: { y: 20, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
              className="space-y-4 text-center md:text-left"
            >
              <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                <h1 className="text-4xl sm:text-6xl font-extrabold text-white leading-[1.1] tracking-tight">
                  {data.title}
                </h1>
              </div>

              <div className="flex flex-wrap items-center justify-center md:justify-start gap-4 text-base font-medium text-gray-400">
                <span className="flex items-center gap-1.5 text-yellow-400 bg-yellow-400/10 px-3 py-1 rounded-lg">
                  <StarIcon className="w-4 h-4" fill />
                  <span className="font-bold">{data.rating}</span>
                </span>
                {!(isProviderSource(dataSource) && data.status?.toLowerCase() === 'unknown') && (
                  <span className="px-3 py-1 rounded-lg bg-surfaceHighlight text-white border border-white/5">
                    {data.status}
                  </span>
                )}
                <span className="text-gray-300">{data.author}</span>
                <span
                  className={`px-3 py-1 rounded-lg text-[11px] font-bold uppercase tracking-wide border ${
                    isAniListSource
                      ? 'bg-blue-500/10 border-blue-500/20 text-blue-400'
                      : 'bg-green-500/10 border-green-500/20 text-green-400'
                  }`}
                >
                  {isAniListSource ? 'AniList' : providerBadge}
                </span>
              </div>
            </motion.div>

            <motion.div
              variants={{ hidden: { y: 20, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
              className="flex flex-wrap gap-2.5 justify-center md:justify-start"
            >
              {data.genres.map((g) => (
                <span
                  key={g}
                  className="px-4 py-1.5 rounded-full text-sm font-semibold bg-primary/10 text-primary border border-primary/20 hover:bg-primary/20 transition-colors"
                >
                  {g}
                </span>
              ))}
            </motion.div>

            <motion.p
              variants={{ hidden: { y: 20, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
              className="text-gray-300 leading-relaxed text-base sm:text-lg max-w-4xl whitespace-pre-line font-medium"
            >
              {data.description}
            </motion.p>

            {/* Primary Actions Area */}
            <motion.div
              variants={{ hidden: { y: 20, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
              className="flex flex-col gap-5 pt-4 items-center xl:items-start border-t border-white/5 mt-6"
            >
              {showChapters && resumeChapter && (
                <div className="w-full max-w-xl">
                  <div className="text-[11px] font-bold uppercase tracking-widest text-primary/70 mb-2">
                    Continue Reading
                  </div>
                  <button
                    onClick={() => onNavigateToReader(resumeChapter)}
                    className="w-full px-7 py-4 bg-primary/90 hover:bg-primary text-onPrimary rounded-2xl shadow-lg shadow-primary/30 transition-all transform hover:scale-[1.01] active:scale-95 text-left border border-primary/40"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-xl font-black leading-tight">
                        {historyMatch ? 'Resume' : 'Continue'}
                      </span>
                      <span className="text-[11px] font-semibold text-black/70 bg-black/10 px-2 py-0.5 rounded-full">
                        Ch {resumeChapter.number}
                      </span>
                    </div>
                    {historyMatch?.timestamp ? (
                      <div className="text-xs font-semibold text-black/70 mt-1">
                        Last read {formatTimeAgo(historyMatch.timestamp)}
                      </div>
                    ) : data?.mediaListEntry?.progress ? (
                      <div className="text-xs font-semibold text-black/70 mt-1">From AniList</div>
                    ) : null}
                  </button>
                </div>
              )}

              <div className="flex flex-wrap justify-center xl:justify-start gap-4 w-full">
                {showChapters ? (
                  <>
                    <button
                      onClick={() =>
                        onNavigateToReader(
                          activeProviderSeries!.chapters[activeProviderSeries!.chapters.length - 1],
                        )
                      }
                      className="min-w-[160px] px-6 py-3 bg-primary hover:bg-primaryHover text-onPrimary font-bold text-base rounded-xl shadow-lg shadow-primary/25 transition-all transform hover:scale-[1.02] active:scale-95 whitespace-nowrap"
                    >
                      Read First
                    </button>
                    <button
                      onClick={() => onNavigateToReader(activeProviderSeries!.chapters[0])}
                      className="min-w-[160px] px-6 py-3 bg-surfaceHighlight hover:bg-white/10 text-white font-bold text-base rounded-xl border border-white/10 transition-all hover:border-white/20 whitespace-nowrap"
                    >
                      Read Latest
                    </button>
                  </>
                ) : (
                  <div className="flex flex-wrap gap-3 w-full md:w-auto">
                    <button
                      onClick={onSearchAllProviders}
                      className="flex-1 md:flex-none min-w-[200px] h-[54px] px-7 bg-primary hover:bg-primaryHover text-onPrimary font-bold text-base rounded-xl shadow-lg shadow-primary/25 transition-all flex items-center justify-center gap-3"
                    >
                      {providerLoading && providerSearchScope === 'all' ? (
                        <span className="animate-spin w-5 h-5 border-2 border-black/40 border-t-black rounded-full" />
                      ) : (
                        <SearchIcon className="w-5 h-5" />
                      )}
                      <span>Find on Providers</span>
                    </button>
                    <div className="relative flex-1 md:flex-none min-w-[200px]">
                      <button
                        onClick={onToggleProviderMenu}
                        className="w-full h-[54px] px-6 bg-surfaceHighlight hover:bg-white/10 border border-white/10 text-white font-semibold text-sm rounded-xl transition-all flex items-center justify-center gap-2"
                      >
                        <span>Choose Provider</span>
                        <ChevronDown
                          className={`w-4 h-4 transition-transform ${showProviderMenu ? 'rotate-180' : ''}`}
                        />
                      </button>

                      {showProviderMenu && (
                        <div className="absolute top-full left-0 mt-2 w-full md:w-64 bg-surface border border-white/10 rounded-xl shadow-2xl z-30 overflow-hidden animate-fade-in ring-1 ring-black/50">
                          <button
                            onClick={onSearchAllProviders}
                            className="w-full text-left px-4 py-3.5 text-sm font-bold transition-colors flex items-center justify-between border-b border-white/10 hover:bg-white/10 text-white"
                          >
                            Search all providers
                            <ChevronLeft className="w-4 h-4 rotate-180 text-gray-500" />
                          </button>
                          <div className="px-4 py-2 text-[10px] font-bold text-gray-500 uppercase tracking-wider bg-surfaceHighlight/50">
                            Select Source
                          </div>
                          {PROVIDERS.map((p) => (
                            <button
                              key={p.id}
                              onClick={() => p.enabled && onSearchOnProvider(p.id)}
                              className={`w-full text-left px-4 py-3.5 text-sm font-bold transition-colors flex items-center justify-between border-b border-white/5 last:border-0 ${
                                !p.enabled
                                  ? 'opacity-50 cursor-not-allowed bg-black/20'
                                  : 'hover:bg-white/10 text-white'
                              }`}
                            >
                              {p.name}
                              {p.enabled && (
                                <ChevronLeft className="w-4 h-4 rotate-180 text-gray-500" />
                              )}
                            </button>
                          ))}
                          {EXPERIMENTAL_PROVIDERS.length > 0 && (
                            <>
                              <div className="px-4 py-2 text-[10px] font-bold text-amber-400/80 uppercase tracking-wider bg-surfaceHighlight/50">
                                Experimental
                              </div>
                              {EXPERIMENTAL_PROVIDERS.map((p) => (
                                <button
                                  key={p.id}
                                  onClick={() => p.enabled && onSearchOnProvider(p.id)}
                                  className={`w-full text-left px-4 py-3.5 text-sm font-bold transition-colors flex items-center justify-between border-b border-white/5 last:border-0 ${
                                    !p.enabled
                                      ? 'opacity-50 cursor-not-allowed bg-black/20'
                                      : 'hover:bg-white/10 text-white'
                                  }`}
                                >
                                  {p.name}
                                  {p.enabled && (
                                    <ChevronLeft className="w-4 h-4 rotate-180 text-gray-500" />
                                  )}
                                </button>
                              ))}
                            </>
                          )}
                        </div>
                      )}

                      {showProviderMenu && (
                        <div className="fixed inset-0 z-20" onClick={onCloseProviderMenu} />
                      )}
                    </div>
                  </div>
                )}

                {/* Library Status Button */}
                {isAniListSource && (
                  <div className="relative w-full md:w-auto flex-1 md:flex-none">
                    <button
                      onClick={onToggleStatusMenu}
                      disabled={updatingStatus}
                      className={`w-full md:min-w-[200px] h-full min-h-[56px] px-6 py-4 font-bold text-lg rounded-xl border transition-all flex items-center justify-center gap-3 shadow-lg ${
                        userStatus
                          ? 'bg-[#3DB4F2] hover:bg-[#35a3db] text-white border-transparent shadow-blue-500/20'
                          : 'bg-surfaceHighlight hover:bg-white/10 text-blue-400 border-blue-500/30 hover:border-blue-400'
                      }`}
                    >
                      {updatingStatus ? (
                        <span className="animate-spin w-5 h-5 border-2 border-current border-t-transparent rounded-full" />
                      ) : (
                        <>
                          <LibraryIcon className="w-5 h-5" />
                          <span>{userStatus ? STATUS_LABELS[userStatus] : 'Add to Library'}</span>
                          <ChevronDown
                            className={`w-4 h-4 transition-transform ${showStatusMenu ? 'rotate-180' : ''}`}
                          />
                        </>
                      )}
                    </button>

                    {showStatusMenu && (
                      <div className="absolute top-full left-0 mt-2 w-full md:w-56 bg-surface border border-white/10 rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in ring-1 ring-black/50">
                        {Object.entries(STATUS_LABELS).map(([statusKey, label]) => (
                          <button
                            key={statusKey}
                            onClick={() => onStatusUpdate(statusKey)}
                            className={`w-full text-left px-5 py-3.5 text-sm font-bold hover:bg-white/10 transition-colors flex items-center justify-between border-b border-white/5 last:border-0 ${
                              userStatus === statusKey
                                ? 'text-[#3DB4F2] bg-[#3DB4F2]/5'
                                : 'text-gray-300'
                            }`}
                          >
                            {label}
                            {userStatus === statusKey && (
                              <div className="w-2 h-2 rounded-full bg-[#3DB4F2]" />
                            )}
                          </button>
                        ))}
                      </div>
                    )}
                    {showStatusMenu && (
                      <div className="fixed inset-0 z-40" onClick={onCloseStatusMenu} />
                    )}
                  </div>
                )}
              </div>
            </motion.div>

            {!isAniListSource && (
              <motion.div
                variants={{ hidden: { y: 20, opacity: 0 }, visible: { y: 0, opacity: 1 } }}
                className="rounded-2xl border border-white/10 bg-surfaceHighlight/30 p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-white">Link to AniList</h3>
                    <p className="text-sm text-gray-400">
                      Sync your reading progress and library status with AniList.
                    </p>
                  </div>
                  {linkedAniList && (
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() =>
                          window.open(`https://anilist.co/manga/${linkedAniList.id}`, '_blank')
                        }
                        className="px-4 py-2 rounded-xl bg-white/10 text-white text-sm font-semibold border border-white/10 hover:bg-white/20"
                      >
                        Open AniList
                      </button>
                      <button
                        onClick={onToggleAniListRemap}
                        className="px-4 py-2 rounded-xl bg-white/5 text-white text-sm font-semibold border border-white/10 hover:bg-white/15"
                      >
                        {showAniListRemap ? 'Cancel' : 'Change Link'}
                      </button>
                    </div>
                  )}
                </div>

                {linkedAniList && (
                  <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-black/40 p-4">
                    {linkedAniList.image && (
                      <img
                        src={linkedAniList.image}
                        alt={linkedAniList.title}
                        className="w-12 h-16 object-cover rounded-lg"
                      />
                    )}
                    <div>
                      <div className="text-sm font-bold text-white">{linkedAniList.title}</div>
                      <div className="text-xs text-green-400 font-semibold mt-1">Linked</div>
                      {showAniListRemap && (
                        <div className="text-[11px] text-yellow-300 mt-1">
                          Remapping will replace the current link.
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {(!linkedAniList || showAniListRemap) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-white">Search AniList</h4>
                        <p className="text-xs text-gray-400">Search by romance, manhwa, or English title.</p>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={anilistQuery}
                          onChange={(e) => onAnilistQueryChange(e.target.value)}
                          placeholder="Search AniList title..."
                          className="flex-1 bg-surfaceHighlight border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
                        />
                        <button
                          onClick={onAniListSearch}
                          disabled={anilistSearchLoading}
                          className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold disabled:opacity-60"
                        >
                          {anilistSearchLoading ? '...' : 'Search'}
                        </button>
                      </div>
                      {anilistResults.length > 0 && (
                        <div className="max-h-56 overflow-y-auto space-y-2">
                          {anilistResults.map((result) => (
                            <div
                              key={result.id}
                              className="flex items-center gap-3 rounded-lg border border-white/10 bg-black/40 p-2"
                            >
                              <img
                                src={result.image}
                                alt={result.title}
                                className="w-10 h-14 object-cover rounded-md"
                              />
                              <div className="flex-1 min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {result.title}
                                </div>
                                <div className="text-[10px] text-gray-500">ID {result.id}</div>
                              </div>
                              <button
                                onClick={() => onLinkAniList(result.id, result)}
                                disabled={!user || linkingAniList}
                                className="px-3 py-1.5 rounded-full bg-white/10 text-xs font-semibold text-white border border-white/10 hover:bg-white/20 disabled:opacity-50"
                              >
                                Link
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="rounded-xl border border-white/10 bg-black/30 p-4 space-y-3">
                      <div>
                        <h4 className="text-sm font-bold text-white">Paste AniList URL or ID</h4>
                        <p className="text-xs text-gray-400">Example: https://anilist.co/manga/30013</p>
                      </div>
                      <div className="flex gap-2">
                        <input
                          value={anilistManualInput}
                          onChange={(e) => onAnilistManualInputChange(e.target.value)}
                          placeholder="AniList URL or ID"
                          className="flex-1 bg-surfaceHighlight border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
                        />
                        <button
                          onClick={onManualAniListLink}
                          disabled={!user || linkingAniList}
                          className="px-4 py-2 rounded-lg bg-white/10 text-white text-sm font-semibold border border-white/10 hover:bg-white/20 disabled:opacity-50"
                        >
                          Link
                        </button>
                      </div>
                      {!user && (
                        <div className="text-[11px] text-yellow-400">
                          Login required to link AniList.
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </motion.div>
            )}
          </motion.div>
        </div>
      </div>
    </>
  );
};

export default DetailsHero;
