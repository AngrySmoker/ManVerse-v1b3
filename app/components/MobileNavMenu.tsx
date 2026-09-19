import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { getMenuMotion } from '../lib/motion';
import type { View } from '../lib/navigation';
import { focusFirstMenuItem, handleMenuKeyDown } from '../lib/menu-navigation';

interface MobileNavMenuProps {
  open: boolean;
  currentView: View;
  hasUser: boolean;
  hasSearchQuery: boolean;
  reducedMotion: boolean;
  onClose: () => void;
  onNavigateHome: () => void;
  onNavigateRecommendations: () => void;
  onNavigateRecentReads: () => void;
  onNavigateLibrary: () => void;
  onOpenSettings: () => void;
  onOpenSetupGuide: () => void;
}

const MobileNavMenu: React.FC<MobileNavMenuProps> = ({
  open,
  currentView,
  hasUser,
  hasSearchQuery,
  reducedMotion,
  onClose,
  onNavigateHome,
  onNavigateRecommendations,
  onNavigateRecentReads,
  onNavigateLibrary,
  onOpenSettings,
  onOpenSetupGuide,
}) => {
  const menuMotion = getMenuMotion(reducedMotion);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    focusFirstMenuItem(menuRef.current);
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <div className="2xl:hidden">
          <motion.div
            className="fixed inset-0 z-20 bg-black/35"
            onClick={onClose}
            initial={menuMotion.backdrop.initial}
            animate={menuMotion.backdrop.animate}
            exit={menuMotion.backdrop.exit}
            transition={menuMotion.backdrop.transition}
          />
          <motion.div
            ref={menuRef}
            id="global-nav-menu"
            role="menu"
            className="glass-popover absolute left-4 right-4 top-full mt-2 z-30 rounded-2xl"
            aria-label="Navigation menu"
            onKeyDown={(event) => handleMenuKeyDown(event, onClose)}
            initial={menuMotion.panel.initial}
            animate={menuMotion.panel.animate}
            exit={menuMotion.panel.exit}
            transition={menuMotion.panel.transition}
          >
            <div className="p-4 grid gap-2 text-sm font-semibold text-gray-200">
              <button
                onClick={onNavigateHome}
                role="menuitem"
                data-menu-item="true"
                data-active={currentView === 'home' && !hasSearchQuery}
                className={`glass-control w-full rounded-xl px-4 py-3 text-left transition-colors ${
                  currentView === 'home' && !hasSearchQuery
                    ? 'bg-primary/15 text-white'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Browse
              </button>
              <button
                onClick={onNavigateRecommendations}
                role="menuitem"
                data-menu-item="true"
                data-active={currentView === 'recommendations'}
                className={`glass-control w-full rounded-xl px-4 py-3 text-left transition-colors ${
                  currentView === 'recommendations'
                    ? 'bg-primary/15 text-white'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Recommendations
              </button>
              <button
                onClick={onNavigateRecentReads}
                role="menuitem"
                data-menu-item="true"
                data-active={currentView === 'recent-reads'}
                className={`glass-control w-full rounded-xl px-4 py-3 text-left transition-colors ${
                  currentView === 'recent-reads'
                    ? 'bg-primary/15 text-white'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Recent Reads
              </button>
              {hasUser && (
                <button
                  onClick={onNavigateLibrary}
                  role="menuitem"
                  data-menu-item="true"
                  data-active={currentView === 'library'}
                  className={`glass-control w-full rounded-xl px-4 py-3 text-left transition-colors ${
                    currentView === 'library'
                      ? 'bg-primary/15 text-white'
                      : 'bg-white/5 hover:bg-white/10'
                  }`}
                >
                  Library
                </button>
              )}
              <button
                onClick={onOpenSettings}
                role="menuitem"
                data-menu-item="true"
                data-active={currentView === 'settings'}
                className={`glass-control w-full rounded-xl px-4 py-3 text-left transition-colors ${
                  currentView === 'settings'
                    ? 'bg-primary/15 text-white'
                    : 'bg-white/5 hover:bg-white/10'
                }`}
              >
                Settings
              </button>
              <button
                onClick={onOpenSetupGuide}
                role="menuitem"
                data-menu-item="true"
                className="glass-control w-full rounded-xl px-4 py-3 text-left transition-colors bg-white/5 hover:bg-white/10"
              >
                AniList setup guide
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default MobileNavMenu;
