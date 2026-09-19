import React from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { MenuIcon } from './Icons';
import type { View } from '../lib/navigation';
import { getShellSectionMotion } from '../lib/motion';

interface TopNavPrimaryProps {
  currentView: View;
  hasSearchQuery: boolean;
  hasUser: boolean;
  showNavMenu: boolean;
  onToggleNavMenu: () => void;
  onNavigateHome: () => void;
  onNavigateRecommendations: () => void;
  onNavigateRecentReads: () => void;
  onNavigateLibrary: () => void;
  children?: React.ReactNode;
}

const TopNavPrimary: React.FC<TopNavPrimaryProps> = ({
  currentView,
  hasSearchQuery,
  hasUser,
  showNavMenu,
  onToggleNavMenu,
  onNavigateHome,
  onNavigateRecommendations,
  onNavigateRecentReads,
  onNavigateLibrary,
  children,
}) => {
  const reducedMotion = useReducedMotion();
  const sectionMotion = getShellSectionMotion(0, Boolean(reducedMotion));

  return (
    <motion.div
      className="flex items-center gap-3 md:gap-6 md:justify-start min-w-0 w-full md:w-auto md:flex-none"
      initial={sectionMotion.initial}
      animate={sectionMotion.animate}
      transition={sectionMotion.transition}
    >
      <button
        type="button"
        className="flex items-center gap-3 cursor-pointer group flex-shrink-0 bg-transparent border-0 p-0"
        onClick={onNavigateHome}
      >
        <img
          src="/logo.png"
          alt="ManVerse Logo"
          className="w-10 h-10 rounded-xl object-contain shadow-lg group-hover:scale-105 transition-transform duration-300"
        />
        <span className="font-bold text-xl tracking-tight text-white group-hover:text-primary transition-colors hidden lg:block">
          ManVerse
        </span>
      </button>

      <button
        onClick={onToggleNavMenu}
        aria-haspopup="menu"
        aria-expanded={showNavMenu}
        aria-controls="global-nav-menu"
        className="glass-control flex items-center justify-center gap-2 rounded-xl px-4 h-10 text-sm font-semibold text-gray-200 hover:text-white [@media(min-width:1800px)]:hidden"
      >
        <MenuIcon className="w-5 h-5" />
        Menu
      </button>

      <div className="hidden [@media(min-width:1800px)]:flex items-center gap-5 min-w-0 flex-nowrap">
        <button
          onClick={onNavigateHome}
          data-active={currentView === 'home' && !hasSearchQuery}
          className={`nav-link text-[16px] font-semibold transition-colors whitespace-nowrap ${
            currentView === 'home' && !hasSearchQuery
              ? 'text-white'
              : 'text-gray-400 hover:text-white'
          }`}
        >
          Browse
        </button>
        <button
          onClick={onNavigateRecommendations}
          data-active={currentView === 'recommendations'}
          className={`nav-link text-[16px] font-semibold transition-colors whitespace-nowrap ${
            currentView === 'recommendations' ? 'text-white' : 'text-gray-400 hover:text-white'
          }`}
        >
          Recommendations
        </button>
        <button
          onClick={onNavigateRecentReads}
          data-active={currentView === 'recent-reads'}
          className={`nav-link text-[16px] font-semibold transition-colors whitespace-nowrap ${
            currentView === 'recent-reads' ? 'text-white' : 'text-gray-400 hover:text-white'
          }`}
        >
          Recent Reads
        </button>
        {hasUser && (
          <button
            onClick={onNavigateLibrary}
            data-active={currentView === 'library'}
            className={`nav-link text-[16px] font-semibold transition-colors whitespace-nowrap ${
              currentView === 'library' ? 'text-white' : 'text-gray-400 hover:text-white'
            }`}
          >
            Library
          </button>
        )}
      </div>

      {children}
    </motion.div>
  );
};

export default TopNavPrimary;
