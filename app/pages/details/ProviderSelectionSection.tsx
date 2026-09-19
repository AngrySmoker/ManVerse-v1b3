import React from 'react';
import type { Series } from '../../types';
import {
  Providers,
  type ProviderType,
  isProviderSource,
  providerLabel,
} from '../../lib/providers';
import { PROVIDERS, EXPERIMENTAL_PROVIDERS } from './helpers';
import ProviderStatusPills from '../../components/ProviderStatusPills';
import ProviderHealthPanel from '../../components/ProviderHealthPanel';
import type { ProviderErrorInfo, ProviderSearchStatus } from '../../lib/provider-status';
import type { ScraperLogHealth, ScraperQueueSnapshot } from '../../types';

export type ProviderStatusItem = {
  id: ProviderType;
  label: string;
  status: ProviderSearchStatus;
  error?: ProviderErrorInfo;
};

interface ProviderSelectionSectionProps {
  showProviderRemap: boolean;
  providerDisplay: string;
  providerShort: string;
  providerRefreshing: boolean;
  providerCacheHit: boolean;
  showProviderHealth: boolean;
  scraperHealth: ScraperLogHealth | null;
  scraperQueue: ScraperQueueSnapshot | null;
  providerStatusList: ProviderStatusItem[];
  providerStatusValues: ProviderSearchStatus[];
  providerFailureSummary: ProviderStatusItem[];
  providerLoading: boolean;
  providerSearchTotal: number;
  providerSearchPending: number;
  providerList: Series[];
  providerSearchScope: 'single' | 'all';
  providerSearchAllFailed: boolean;
  providerSearchAllDone: boolean;
  seriesTitle: string;
  selectedProvider: ProviderType;
  manualQuery: string;
  manualProviderUrl: string;
  providerUrlHint: string;
  onSelectProviderSeries: (id: string, provider: ProviderType) => void;
  onSetSearchScope: (scope: 'single' | 'all') => void;
  onSelectProvider: (provider: ProviderType) => void;
  onManualQueryChange: (query: string) => void;
  onManualSearch: () => void;
  onManualUrlChange: (url: string) => void;
  onManualUrlMap: () => void;
}

export const ProviderSelectionSection: React.FC<ProviderSelectionSectionProps> = ({
  showProviderRemap,
  providerDisplay,
  providerShort,
  providerRefreshing,
  providerCacheHit,
  showProviderHealth,
  scraperHealth,
  scraperQueue,
  providerStatusList,
  providerStatusValues,
  providerFailureSummary,
  providerLoading,
  providerSearchTotal,
  providerSearchPending,
  providerList,
  providerSearchScope,
  providerSearchAllFailed,
  providerSearchAllDone,
  seriesTitle,
  selectedProvider,
  manualQuery,
  manualProviderUrl,
  providerUrlHint,
  onSelectProviderSeries,
  onSetSearchScope,
  onSelectProvider,
  onManualQueryChange,
  onManualSearch,
  onManualUrlChange,
  onManualUrlMap,
}) => {
  return (
    <div className="animate-fade-in">
      <div className="flex flex-wrap items-center gap-3 mb-3">
        <h3 className="text-2xl font-extrabold text-white">
          {showProviderRemap ? 'Remap Provider Series' : `Select Series from ${providerDisplay}`}
        </h3>
        {providerRefreshing && (
          <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full bg-yellow-500/10 text-yellow-300 border border-yellow-500/30">
            Refreshing
          </span>
        )}
        {providerCacheHit && !providerRefreshing && (
          <span className="text-[11px] font-semibold uppercase tracking-wide px-2 py-1 rounded-full bg-white/5 text-gray-300 border border-white/10">
            Cached
          </span>
        )}
      </div>
      <p className="text-gray-400 mb-8 font-medium">
        {showProviderRemap
          ? 'Search for the correct provider series to replace the current mapping.'
          : 'We found multiple matches. Please select the correct one to load chapters.'}
      </p>

      {showProviderHealth && (
        <ProviderHealthPanel health={scraperHealth} queue={scraperQueue} className="mb-6" />
      )}

      {providerStatusValues.length > 0 && (
        <div className="mb-6 space-y-3">
          <ProviderStatusPills items={providerStatusList} />
          {providerFailureSummary.length > 0 && (
            <div className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-xs sm:text-sm text-gray-300">
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-gray-400">
                Provider alerts
              </div>
              <div className="mt-2 space-y-1">
                {providerFailureSummary.map((provider) => (
                  <div key={provider.id} className="flex items-start gap-2">
                    <span
                      className={`mt-1 h-2 w-2 rounded-full ${
                        provider.error?.tone === 'rate' || provider.error?.tone === 'busy'
                          ? 'bg-amber-400'
                          : provider.error?.tone === 'timeout'
                            ? 'bg-orange-400'
                            : 'bg-red-400'
                      }`}
                    />
                    <div>
                      <span className="font-semibold text-white">{provider.label}</span>
                      <span className="text-gray-400"> — {provider.error?.message}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {providerLoading && (
        <div className="mb-6 text-sm text-gray-400 font-medium">
          Searching {providerDisplay}
          {providerSearchTotal > 0
            ? ` (${providerSearchTotal - providerSearchPending}/${providerSearchTotal})`
            : ''}
          ... results will appear as each provider finishes.
        </div>
      )}

      {providerList.length === 0 ? (
        <div className="p-10 rounded-2xl bg-surfaceHighlight/30 text-center text-gray-400 border border-dashed border-white/10 font-medium">
          {showProviderRemap
            ? 'Start a new search or paste the provider URL below.'
            : providerSearchScope === 'all'
              ? providerSearchPending > 0
                ? 'Searching providers... results will appear as they finish.'
                : providerSearchAllFailed
                  ? 'All providers failed to respond. Try again or use a direct URL.'
                  : providerSearchAllDone
                    ? 'All providers finished. Try another title or refine the search.'
                    : 'Waiting for providers...'
              : `No matching series found on ${providerDisplay} for "${seriesTitle}".`}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-6">
          {providerList.map((res) => {
            const resultProvider =
              res.source && isProviderSource(res.source) ? res.source : selectedProvider;
            const resultLabel = providerLabel(resultProvider);
            return (
              <div
                key={`${resultProvider}:${res.id}`}
                onClick={() => onSelectProviderSeries(res.id, resultProvider)}
                className="cursor-pointer group bg-surfaceHighlight rounded-2xl overflow-hidden hover:ring-2 ring-primary transition-all shadow-lg"
              >
                <div className="aspect-[2/3] relative">
                  <img src={res.image} className="w-full h-full object-cover" loading="lazy" />
                  <div className="absolute inset-0 bg-black/50 group-hover:bg-black/20 transition-colors" />
                  <span className="absolute top-2 left-2 rounded-full bg-black/70 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-white border border-white/10">
                    {resultLabel}
                  </span>
                  {resultProvider === Providers.AsuraScans && (
                    <span className="absolute top-2 right-2 rounded-full bg-emerald-500/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-black">
                      Recommended
                    </span>
                  )}
                </div>
                <div className="p-4">
                  <h4 className="text-[15px] font-bold text-white line-clamp-2 leading-snug">
                    {res.title}
                  </h4>
                  <span className="text-xs font-medium text-gray-400 mt-1 block">
                    {res.latestChapter}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-5 rounded-2xl bg-surfaceHighlight/30 border border-white/10">
          <div className="flex flex-wrap items-center gap-2 mb-4">
            <span className="text-[10px] font-bold uppercase tracking-widest text-gray-500">
              Search scope
            </span>
            <button
              onClick={() => onSetSearchScope('all')}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                providerSearchScope === 'all'
                  ? 'bg-primary text-black border-primary'
                  : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
              }`}
            >
              All providers
            </button>
            <button
              onClick={() => onSetSearchScope('single')}
              className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border transition-colors ${
                providerSearchScope === 'single'
                  ? 'bg-primary text-black border-primary'
                  : 'bg-white/5 text-gray-300 border-white/10 hover:bg-white/10'
              }`}
            >
              Only {providerLabel(selectedProvider)}
            </button>
            {providerSearchScope === 'single' && (
              <select
                value={selectedProvider}
                onChange={(event) => onSelectProvider(event.target.value as ProviderType)}
                className="ml-auto bg-surfaceHighlight border border-white/10 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white focus:outline-none focus:border-primary"
              >
                {PROVIDERS.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name}
                  </option>
                ))}
                {EXPERIMENTAL_PROVIDERS.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name} (Experimental)
                  </option>
                ))}
              </select>
            )}
          </div>
          <h4 className="text-sm font-bold text-white mb-2">Search with a different name</h4>
          <p className="text-xs text-gray-400 mb-4">
            Try the provider's official title or an alternate name.
          </p>
          <div className="flex gap-2">
            <input
              value={manualQuery}
              onChange={(e) => onManualQueryChange(e.target.value)}
              placeholder={
                providerSearchScope === 'all'
                  ? 'Search across providers...'
                  : `Search ${providerShort} by title...`
              }
              className="flex-1 bg-surfaceHighlight border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
            />
            <button
              onClick={onManualSearch}
              className="px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold"
            >
              Search
            </button>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-surfaceHighlight/30 border border-white/10">
          <h4 className="text-sm font-bold text-white mb-2">Paste the exact series URL</h4>
          <p className="text-xs text-gray-400 mb-4">
            We’ll detect the provider and load it directly.
          </p>
          <div className="flex gap-2">
            <input
              value={manualProviderUrl}
              onChange={(e) => onManualUrlChange(e.target.value)}
              placeholder={providerUrlHint}
              className="flex-1 bg-surfaceHighlight border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-primary"
            />
            <button
              onClick={onManualUrlMap}
              className="px-4 py-2 rounded-lg bg-white/10 text-white text-sm font-semibold border border-white/10 hover:bg-white/20"
            >
              Load
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ProviderSelectionSection;
