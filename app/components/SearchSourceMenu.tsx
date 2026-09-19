import React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { ChevronDown } from './Icons';
import type { Source } from '../lib/providers';

type ProviderOption = {
  id: Source;
  shortLabel: string;
};

interface SearchSourceMenuProps {
  open: boolean;
  searchSource: Source;
  reducedMotion: boolean;
  providers: ProviderOption[];
  experimentalProviders: ProviderOption[];
  onToggle: () => void;
  onClose: () => void;
  onSelect: (source: Source) => void;
}

const SearchSourceMenu: React.FC<SearchSourceMenuProps> = ({
  open,
  searchSource,
  reducedMotion,
  providers,
  experimentalProviders,
  onToggle,
  onClose,
  onSelect,
}) => {
  const currentSourceLabel =
    searchSource === 'AllProviders'
      ? 'All Providers'
      : searchSource === 'AniList'
        ? 'AniList'
        : providers.find((provider) => provider.id === searchSource)?.shortLabel ||
          experimentalProviders.find((provider) => provider.id === searchSource)?.shortLabel ||
          String(searchSource);

  const handleOpenChange = (nextOpen: boolean) => {
    if (nextOpen === open) return;
    if (nextOpen) {
      onToggle();
      return;
    }
    onClose();
  };

  return (
    <DropdownMenu.Root open={open} onOpenChange={handleOpenChange}>
      <div className="absolute right-1.5 top-1.5 bottom-1.5 z-10">
        <div className="relative h-full">
          <DropdownMenu.Trigger asChild>
            <button
              aria-controls="search-source-menu"
              aria-expanded={open}
              aria-haspopup="menu"
              className="glass-control h-full rounded-lg flex items-center gap-2 px-3 text-gray-200 text-xs font-bold uppercase tracking-wide"
              type="button"
            >
              <span className="max-w-[90px] sm:max-w-[120px] truncate">{currentSourceLabel}</span>
              <ChevronDown
                className={`w-3 h-3 text-gray-400 transition-transform ${
                  open ? 'rotate-180' : ''
                }`}
              />
            </button>
          </DropdownMenu.Trigger>

          <DropdownMenu.Portal>
            <DropdownMenu.Content
              id="search-source-menu"
              role="menu"
              align="end"
              sideOffset={10}
              data-radix-menu-content
              data-reduced={reducedMotion ? 'true' : 'false'}
              aria-label="Search source selection"
              className="glass-popover z-[80] w-56 rounded-xl overflow-hidden"
            >
              <DropdownMenu.Label className="px-4 py-2 text-[10px] font-bold text-gray-500 uppercase tracking-wider bg-surfaceHighlight/60">
                Search Source
              </DropdownMenu.Label>

              {[
                { id: 'AniList' as Source, label: 'AniList' },
                { id: 'AllProviders' as Source, label: 'All Providers' },
              ].map((option) => (
                <DropdownMenu.Item
                  key={option.id}
                  onSelect={() => onSelect(option.id)}
                  className={`w-full cursor-pointer text-left px-4 py-3 text-sm font-semibold transition-colors flex items-center justify-between outline-none ${
                    searchSource === option.id
                      ? 'bg-primary/15 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-white/5 focus:bg-white/5'
                  }`}
                >
                  {option.label}
                  {searchSource === option.id && <span className="text-xs">OK</span>}
                </DropdownMenu.Item>
              ))}

              <DropdownMenu.Separator className="h-px bg-white/10" />
              <DropdownMenu.Label className="px-4 py-2 text-[10px] font-bold text-gray-500 uppercase tracking-wider bg-surfaceHighlight/60">
                Providers
              </DropdownMenu.Label>

              {providers.map((provider) => (
                <DropdownMenu.Item
                  key={provider.id}
                  onSelect={() => onSelect(provider.id)}
                  className={`w-full cursor-pointer text-left px-4 py-3 text-sm font-semibold transition-colors flex items-center justify-between outline-none ${
                    searchSource === provider.id
                      ? 'bg-primary/15 text-white'
                      : 'text-gray-300 hover:text-white hover:bg-white/5 focus:bg-white/5'
                  }`}
                >
                  {provider.shortLabel}
                  {searchSource === provider.id && <span className="text-xs">OK</span>}
                </DropdownMenu.Item>
              ))}

              {experimentalProviders.length > 0 && (
                <>
                  <DropdownMenu.Separator className="h-px bg-white/10" />
                  <DropdownMenu.Label className="px-4 py-2 text-[10px] font-bold text-amber-400/80 uppercase tracking-wider bg-surfaceHighlight/60">
                    Experimental
                  </DropdownMenu.Label>
                  {experimentalProviders.map((provider) => (
                    <DropdownMenu.Item
                      key={provider.id}
                      onSelect={() => onSelect(provider.id)}
                      className={`w-full cursor-pointer text-left px-4 py-3 text-sm font-semibold transition-colors flex items-center justify-between outline-none ${
                        searchSource === provider.id
                          ? 'bg-primary/15 text-white'
                          : 'text-gray-300 hover:text-white hover:bg-white/5 focus:bg-white/5'
                      }`}
                    >
                      {provider.shortLabel}
                      {searchSource === provider.id && <span className="text-xs">OK</span>}
                    </DropdownMenu.Item>
                  ))}
                </>
              )}
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </div>
      </div>
    </DropdownMenu.Root>
  );
};

export default SearchSourceMenu;
