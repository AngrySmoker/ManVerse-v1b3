import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import { FilterIcon, SearchIcon, XIcon } from './Icons';
import SearchSourceMenu from './SearchSourceMenu';
import type { Source } from '../lib/providers';
import { getShellSectionMotion } from '../lib/motion';
import { useGsapReveal } from '../hooks/useGsapReveal';

type ProviderOption = {
  id: Source;
  shortLabel: string;
};

interface GlobalSearchBarProps {
  searchQuery: string;
  searchSource: Source;
  showSearchSourceMenu: boolean;
  showFilters: boolean;
  isFiltersDirty: boolean;
  reducedMotion: boolean;
  providers: ProviderOption[];
  experimentalProviders: ProviderOption[];
  onSearchSubmit: (event: React.FormEvent) => void;
  onSearchQueryChange: (query: string) => void;
  onSearchSourceChange: (source: Source) => void;
  onToggleSearchSourceMenu: () => void;
  onCloseSearchSourceMenu: () => void;
  onToggleFilters: () => void;
  onClearFilters: () => void;
}

const GlobalSearchBar: React.FC<GlobalSearchBarProps> = ({
  searchQuery,
  searchSource,
  showSearchSourceMenu,
  showFilters,
  isFiltersDirty,
  reducedMotion,
  providers,
  experimentalProviders,
  onSearchSubmit,
  onSearchQueryChange,
  onSearchSourceChange,
  onToggleSearchSourceMenu,
  onCloseSearchSourceMenu,
  onToggleFilters,
  onClearFilters,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sectionMotion = getShellSectionMotion(1, reducedMotion);
  useGsapReveal(containerRef, {
    selector: '[data-gsap-search-item]',
    y: 10,
    stagger: 0.045,
    dependencies: [searchSource],
  });
  const placeholder =
    searchSource === 'AniList'
      ? 'Search ManVerse...'
      : searchSource === 'AllProviders'
        ? 'Search all providers...'
        : 'Search Provider...';

  return (
    <motion.div
      ref={containerRef}
      className="flex items-center justify-center w-full md:flex-1 md:min-w-[320px] px-0 md:px-2 [@media(min-width:1800px)]:max-w-2xl"
      initial={sectionMotion.initial}
      animate={sectionMotion.animate}
      transition={sectionMotion.transition}
    >
      <div className="relative w-full flex items-center gap-3">
        <form
          onSubmit={onSearchSubmit}
          className="glass-surface relative w-full group flex items-center rounded-xl m-0"
          data-gsap-search-item
        >
          <div className="absolute inset-y-0 left-4 flex items-center pointer-events-none text-gray-500 group-focus-within:text-primary transition-colors z-10">
            <SearchIcon className="h-5 w-5" />
          </div>
          <input
            type="text"
            placeholder={placeholder}
            className="w-full h-12 bg-transparent border-0 rounded-xl pl-12 pr-[180px] sm:pr-[200px] md:pr-[220px] text-base text-white placeholder-gray-500 focus:outline-none focus:ring-0 transition-all font-medium"
            value={searchQuery}
            onChange={(event) => onSearchQueryChange(event.target.value)}
          />

          <SearchSourceMenu
            open={showSearchSourceMenu}
            searchSource={searchSource}
            reducedMotion={reducedMotion}
            providers={providers}
            experimentalProviders={experimentalProviders}
            onToggle={onToggleSearchSourceMenu}
            onClose={onCloseSearchSourceMenu}
            onSelect={onSearchSourceChange}
          />
        </form>

        <button
          onClick={() =>
            onSearchSourceChange(searchSource === 'AllProviders' ? 'AniList' : 'AllProviders')
          }
          data-active={searchSource === 'AllProviders'}
          className={`glass-control hidden sm:flex h-12 px-4 items-center justify-center rounded-xl flex-shrink-0 text-xs font-bold uppercase tracking-wide ${
            searchSource === 'AllProviders'
              ? 'text-white'
              : 'text-gray-300 hover:text-white'
          }`}
          title="Search across all providers"
          type="button"
          data-gsap-search-item
        >
          All Providers
        </button>

        <button
          onClick={onToggleFilters}
          aria-expanded={showFilters}
          aria-controls="global-search-filters"
          data-active={showFilters || isFiltersDirty}
          className={`glass-control h-12 w-12 flex items-center justify-center rounded-xl flex-shrink-0 ${
            showFilters || isFiltersDirty
              ? 'text-white'
              : 'text-gray-400 hover:text-white'
          }`}
          title="Toggle Filters"
          type="button"
          data-gsap-search-item
        >
          <FilterIcon className="w-5 h-5" />
        </button>

        {(searchQuery || isFiltersDirty) && (
          <button
            onClick={onClearFilters}
            className="glass-control h-12 w-12 flex items-center justify-center rounded-xl text-gray-400 hover:text-red-200 flex-shrink-0"
            title="Clear Search & Filters"
            type="button"
            data-gsap-search-item
          >
            <XIcon className="w-5 h-5" />
          </button>
        )}
      </div>
    </motion.div>
  );
};

export default GlobalSearchBar;
