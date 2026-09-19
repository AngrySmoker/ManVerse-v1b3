import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { BellIcon, ChevronDown, SyncIcon } from './Icons';
import NotificationsMenu from './NotificationsMenu';
import ThemeMenu from './ThemeMenu';
import { getMenuMotion, getShellSectionMotion } from '../lib/motion';
import type { CustomTheme, Theme } from '../lib/theme';
import { focusFirstMenuItem, handleMenuKeyDown } from '../lib/menu-navigation';

interface TopNavUser {
  id?: number;
  name?: string;
  avatar?: {
    large?: string;
  };
}

interface TopNavActionsProps {
  user: TopNavUser | null;
  theme: Theme;
  prefersReducedMotion: boolean;
  baseThemes: { id: Theme; name: string; color: string }[];
  customThemes: CustomTheme[];
  activeCustomThemeId: string | null;
  themePrimaryColor: string;
  showThemeMenu: boolean;
  showNotifications: boolean;
  showProfileMenu: boolean;
  showLoginMenu: boolean;
  syncLoading: boolean;
  syncPending: number;
  loginBlocked: boolean;
  loginBlockMessage: string | null;
  canManageRedirect: boolean;
  onToggleThemeMenu: () => void;
  onCloseThemeMenu: () => void;
  onSelectTheme: (theme: Theme) => void;
  onSelectCustomTheme: (theme?: CustomTheme) => void;
  onToggleNotifications: () => void;
  onCloseNotifications: () => void;
  onSyncNow: () => void;
  onToggleProfileMenu: () => void;
  onCloseProfileMenu: () => void;
  onToggleLoginMenu: () => void;
  onCloseLoginMenu: () => void;
  onNavigateLibrary: () => void;
  onNavigateRecentReads: () => void;
  onOpenSettingsAccount: () => void;
  onOpenSetupGuide: () => void;
  onSwitchAccount: () => void;
  onLogout: () => void;
  onOpenRedirectFix: () => void;
  onOAuthLogin: () => void;
  onDemoLogin: () => void;
  onNavigateLogin: () => void;
}

const TopNavActions: React.FC<TopNavActionsProps> = ({
  user,
  theme,
  prefersReducedMotion,
  baseThemes,
  customThemes,
  activeCustomThemeId,
  themePrimaryColor,
  showThemeMenu,
  showNotifications,
  showProfileMenu,
  showLoginMenu,
  syncLoading,
  syncPending,
  loginBlocked,
  loginBlockMessage,
  canManageRedirect,
  onToggleThemeMenu,
  onCloseThemeMenu,
  onSelectTheme,
  onSelectCustomTheme,
  onToggleNotifications,
  onCloseNotifications,
  onSyncNow,
  onToggleProfileMenu,
  onCloseProfileMenu,
  onToggleLoginMenu,
  onCloseLoginMenu,
  onNavigateLibrary,
  onNavigateRecentReads,
  onOpenSettingsAccount,
  onOpenSetupGuide,
  onSwitchAccount,
  onLogout,
  onOpenRedirectFix,
  onOAuthLogin,
  onDemoLogin,
  onNavigateLogin,
}) => {
  const sectionMotion = getShellSectionMotion(2, Boolean(prefersReducedMotion));
  const menuMotion = getMenuMotion(Boolean(prefersReducedMotion));
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const loginMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!showProfileMenu) return;
    focusFirstMenuItem(profileMenuRef.current);
  }, [showProfileMenu]);

  useEffect(() => {
    if (!showLoginMenu) return;
    focusFirstMenuItem(loginMenuRef.current);
  }, [showLoginMenu]);

  return (
    <motion.div
      className="hidden md:flex items-center gap-3 sm:gap-4 justify-end w-full md:w-auto md:pl-4 md:border-l md:border-white/10"
      initial={sectionMotion.initial}
      animate={sectionMotion.animate}
      transition={sectionMotion.transition}
    >
      <ThemeMenu
        open={showThemeMenu}
        reducedMotion={Boolean(prefersReducedMotion)}
        theme={theme}
        baseThemes={baseThemes}
        customThemes={customThemes}
        activeCustomThemeId={activeCustomThemeId}
        customPrimaryColor={themePrimaryColor}
        onToggle={onToggleThemeMenu}
        onClose={onCloseThemeMenu}
        onSelectTheme={onSelectTheme}
        onSelectCustomTheme={onSelectCustomTheme}
      />

      <div className="relative">
        <button
          onClick={onToggleNotifications}
          aria-haspopup="menu"
          aria-expanded={showNotifications}
          aria-label="Toggle notifications"
          className="glass-control p-2.5 rounded-xl text-gray-300 hover:text-white relative"
        >
          <BellIcon className="w-5 h-5" />
          <span className="absolute top-2.5 right-2.5 w-2 h-2 bg-red-500 rounded-full border border-surface"></span>
        </button>
        {showNotifications && (
          <NotificationsMenu onClose={onCloseNotifications} user={user} />
        )}
      </div>

      {user && (
        <button
          onClick={onSyncNow}
          className={`glass-control p-2.5 rounded-xl relative ${
            syncLoading ? 'text-primary' : 'text-gray-300 hover:text-white'
          }`}
          title={syncPending > 0 ? `${syncPending} pending sync` : 'All synced'}
        >
          <SyncIcon className={`w-5 h-5 ${syncLoading ? 'animate-spin' : ''}`} />
          {syncPending > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-primary text-[10px] font-bold text-black flex items-center justify-center">
              {syncPending}
            </span>
          )}
        </button>
      )}

      {user ? (
        <div className="relative flex items-center gap-3 ml-2">
          <button
            onClick={onToggleProfileMenu}
            aria-haspopup="menu"
            aria-expanded={showProfileMenu}
            aria-controls="profile-menu-desktop"
            aria-label="Toggle account menu"
            className="flex items-center gap-2"
          >
            <img
              src={user?.avatar?.large || '/logo.png'}
              alt="avatar"
              className="w-10 h-10 rounded-full border border-surfaceHighlight cursor-pointer hover:ring-2 ring-primary transition-all object-cover aspect-square shrink-0"
            />
            <ChevronDown className="w-4 h-4 text-gray-400 hidden sm:block" />
          </button>

          <AnimatePresence>
            {showProfileMenu && (
              <>
                <motion.div
                  className="fixed inset-0 z-10"
                  onClick={onCloseProfileMenu}
                  initial={menuMotion.backdrop.initial}
                  animate={menuMotion.backdrop.animate}
                  exit={menuMotion.backdrop.exit}
                  transition={menuMotion.backdrop.transition}
                />
                <motion.div
                  ref={profileMenuRef}
                  id="profile-menu-desktop"
                  role="menu"
                  className="glass-popover absolute right-0 top-full mt-2 w-56 rounded-2xl z-20 py-2 overflow-hidden ring-1 ring-black/50"
                  aria-label="Account menu"
                  onKeyDown={(event) => handleMenuKeyDown(event, onCloseProfileMenu)}
                  initial={menuMotion.panel.initial}
                  animate={menuMotion.panel.animate}
                  exit={menuMotion.panel.exit}
                  transition={menuMotion.panel.transition}
                >
                  <div className="px-4 py-3 border-b border-white/10">
                    <div className="text-sm font-semibold text-white">{user?.name || 'Account'}</div>
                    <div className="text-xs text-gray-500">{user?.name ? 'AniList connected' : 'Session active'}</div>
                  </div>
                  <button
                    onClick={onNavigateLibrary}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Library
                  </button>
                  <button
                    onClick={onNavigateRecentReads}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Recent Reads
                  </button>
                  <button
                    onClick={onOpenSettingsAccount}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Settings
                  </button>
                  <button
                    onClick={onOpenSetupGuide}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    AniList setup guide
                  </button>
                  <button
                    onClick={onSwitchAccount}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Switch AniList account
                  </button>
                  <button
                    onClick={onLogout}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-red-300 hover:text-red-200 hover:bg-red-500/10 transition-colors"
                  >
                    Sign out
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      ) : (
        <div className="relative">
          <button
            onClick={onToggleLoginMenu}
            aria-haspopup="menu"
            aria-expanded={showLoginMenu}
            aria-controls="login-menu-desktop"
            aria-label="Toggle login menu"
            className="glass-login-cta hidden sm:flex text-xs font-bold px-5 py-2.5 rounded-xl transition-colors items-center gap-2"
          >
            Login
            <ChevronDown className="w-4 h-4" />
          </button>

          <AnimatePresence>
            {showLoginMenu && (
              <>
                <motion.div
                  className="fixed inset-0 z-10"
                  onClick={onCloseLoginMenu}
                  initial={menuMotion.backdrop.initial}
                  animate={menuMotion.backdrop.animate}
                  exit={menuMotion.backdrop.exit}
                  transition={menuMotion.backdrop.transition}
                />
                <motion.div
                  ref={loginMenuRef}
                  id="login-menu-desktop"
                  role="menu"
                  className="glass-popover absolute right-0 top-full mt-2 w-64 rounded-2xl z-20 py-2 overflow-hidden ring-1 ring-black/50"
                  aria-label="Login menu"
                  onKeyDown={(event) => handleMenuKeyDown(event, onCloseLoginMenu)}
                  initial={menuMotion.panel.initial}
                  animate={menuMotion.panel.animate}
                  exit={menuMotion.panel.exit}
                  transition={menuMotion.panel.transition}
                >
                  <div className="px-4 py-2 text-[11px] font-bold text-gray-500 uppercase tracking-widest">Sign in</div>
                  <button
                    onClick={onOAuthLogin}
                    disabled={loginBlocked}
                    role="menuitem"
                    data-menu-item="true"
                    className={`glass-login-cta mx-2 mb-1 flex w-[calc(100%-1rem)] items-center justify-center rounded-lg px-4 py-2.5 text-xs font-bold transition ${
                      loginBlocked ? 'opacity-60 cursor-not-allowed' : ''
                    }`}
                  >
                    Continue with AniList
                  </button>
                  {loginBlocked && (
                    <div className="mx-2 mb-2 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
                      <div>{loginBlockMessage}</div>
                      {canManageRedirect && (
                        <button
                          onClick={onOpenRedirectFix}
                          role="menuitem"
                          data-menu-item="true"
                          className="mt-1 text-xs font-semibold text-primary hover:text-white"
                        >
                          Fix redirect URL
                        </button>
                      )}
                    </div>
                  )}
                  <button
                    onClick={onDemoLogin}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-3 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Try demo account
                  </button>
                  <button
                    onClick={onOpenSetupGuide}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    AniList setup guide
                  </button>
                  <button
                    onClick={onSwitchAccount}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Switch AniList account
                  </button>
                  <button
                    onClick={onOpenSettingsAccount}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-sm text-gray-300 hover:text-white hover:bg-white/5 transition-colors"
                  >
                    Settings
                  </button>
                  <button
                    onClick={onNavigateLogin}
                    role="menuitem"
                    data-menu-item="true"
                    className="w-full text-left px-4 py-2.5 text-xs text-gray-500 hover:text-gray-300 hover:bg-white/5 transition-colors"
                  >
                    Learn more
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
      )}
    </motion.div>
  );
};

export default TopNavActions;
