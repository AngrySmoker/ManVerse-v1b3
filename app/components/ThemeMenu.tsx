import React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { PaletteIcon } from './Icons';
import type { CustomTheme, Theme } from '../lib/theme';

interface ThemeMenuProps {
  open: boolean;
  reducedMotion: boolean;
  theme: Theme;
  baseThemes: { id: Theme; name: string; color: string }[];
  customThemes: CustomTheme[];
  activeCustomThemeId: string | null;
  customPrimaryColor: string;
  onToggle: () => void;
  onClose: () => void;
  onSelectTheme: (theme: Theme) => void;
  onSelectCustomTheme: (theme?: CustomTheme) => void;
}

const ThemeMenu: React.FC<ThemeMenuProps> = ({
  open,
  reducedMotion,
  theme,
  baseThemes,
  customThemes,
  activeCustomThemeId,
  customPrimaryColor,
  onToggle,
  onClose,
  onSelectTheme,
  onSelectCustomTheme,
}) => {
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
      <div className="relative hidden md:block">
        <DropdownMenu.Trigger asChild>
          <button
            aria-label="Toggle theme menu"
            className="glass-control p-2.5 rounded-xl text-gray-300 hover:text-white"
            type="button"
          >
            <PaletteIcon className="w-5 h-5" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            id="theme-menu"
            role="menu"
            align="end"
            sideOffset={10}
            data-radix-menu-content
            data-reduced={reducedMotion ? 'true' : 'false'}
            className="glass-popover z-[75] w-64 rounded-2xl py-3 overflow-hidden ring-1 ring-black/50"
          >
            <DropdownMenu.Label className="px-5 py-2 text-[11px] font-bold text-gray-500 uppercase tracking-widest opacity-80">
              Appearance
            </DropdownMenu.Label>

            {baseThemes.map((entry) => (
              <DropdownMenu.Item
                key={entry.id}
                onSelect={() => onSelectTheme(entry.id)}
                className={`w-full cursor-pointer text-left px-5 py-3 text-[15px] font-medium flex items-center gap-3 transition-colors outline-none ${
                  theme === entry.id
                    ? 'text-primary bg-primary/5'
                    : 'text-gray-300 hover:bg-white/5 focus:bg-white/5'
                }`}
              >
                <div
                  className="w-3.5 h-3.5 rounded-full border border-white/10 shadow-sm"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.name}
              </DropdownMenu.Item>
            ))}

            <DropdownMenu.Separator className="my-1 h-px bg-white/10" />
            <DropdownMenu.Label className="px-5 pt-2 pb-2 text-[11px] font-bold text-gray-500 uppercase tracking-widest opacity-80">
              Custom themes
            </DropdownMenu.Label>

            <DropdownMenu.Item
              onSelect={() => onSelectCustomTheme()}
              className={`w-full cursor-pointer text-left px-5 py-3 text-[15px] font-medium flex items-center gap-3 transition-colors outline-none ${
                theme === 'custom' && !activeCustomThemeId
                  ? 'text-primary bg-primary/5'
                  : 'text-gray-300 hover:bg-white/5 focus:bg-white/5'
              }`}
            >
              <div
                className="w-3.5 h-3.5 rounded-full border border-white/10 shadow-sm"
                style={{ backgroundColor: customPrimaryColor }}
              />
              Custom
            </DropdownMenu.Item>

            {customThemes.map((customTheme) => (
              <DropdownMenu.Item
                key={customTheme.id}
                onSelect={() => onSelectCustomTheme(customTheme)}
                className={`w-full cursor-pointer text-left px-5 py-3 text-[15px] font-medium flex items-center gap-3 transition-colors outline-none ${
                  theme === 'custom' && activeCustomThemeId === customTheme.id
                    ? 'text-primary bg-primary/5'
                    : 'text-gray-300 hover:bg-white/5 focus:bg-white/5'
                }`}
              >
                <div
                  className="w-3.5 h-3.5 rounded-full border border-white/10 shadow-sm"
                  style={{ backgroundColor: customTheme.overrides.primary || customPrimaryColor }}
                />
                {customTheme.name}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </div>
    </DropdownMenu.Root>
  );
};

export default ThemeMenu;
