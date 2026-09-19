import React, { useState, useEffect, useMemo } from 'react';
import { ChevronUp } from './components/Icons';
import UpdateBanners from './components/UpdateBanners';
import AppGlobalModals from './components/AppGlobalModals';
import AppMainContent from './components/AppMainContent';
import MobileNavMenu from './components/MobileNavMenu';
import GlobalSearchBar from './components/GlobalSearchBar';
import TopNavMobileActions from './components/TopNavMobileActions';
import TopNavPrimary from './components/TopNavPrimary';
import TopNavActions from './components/TopNavActions';
import TopNav from './components/TopNav';
import AppShell from './components/AppShell';
import type { SettingsSection } from './pages/settings/config';
import { setRuntimeApiUrl } from './lib/api-client';
import { getExpectedAniListRedirectUrl } from './lib/anilist-redirect';
import { ThemeProvider, useTheme, themes, type CustomTheme, type Theme } from './lib/theme';
import { NotificationProvider, useNotification } from './lib/notifications';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import SearchFilters, { FilterState } from './components/SearchFilters';
import {
  providerOptions,
  experimentalProviderOptions,
  type Source,
  isProviderSource,
} from './lib/providers';
import { desktopApi, type LanAccessInfo } from './lib/desktop';
import { rendererLogger } from './lib/renderer-logger';
import { useMediaQuery } from './lib/useMediaQuery';
import { getFilterRailMotion, getFloatingButtonMotion } from './lib/motion';
import {
  type NavOptions,
  toDetailsViewData,
  toReaderViewData,
  type View,
} from './lib/navigation';
import { useAppNavigation } from './hooks/useAppNavigation';
import { useDesktopUpdates } from './hooks/useDesktopUpdates';
import { useAppChromeLayout } from './hooks/useAppChromeLayout';
import { useRedirectGuard } from './hooks/useRedirectGuard';
import { useAuthBootstrap } from './hooks/useAuthBootstrap';
import { useAniListSession } from './hooks/useAniListSession';
import { useAppMenus } from './hooks/useAppMenus';
import { useAuthActions } from './hooks/useAuthActions';

const DEFAULT_FILTERS: FilterState = {
  format: 'All',
  status: 'All',
  genre: 'All',
  country: 'All',
  sort: 'Popularity',
};

const SORT_OPTIONS_ANILIST = [
  'Popularity',
  'Title',
  'Score',
  'Progress',
  'Last Updated',
  'Last Added',
  'Start Date',
];

const SORT_OPTIONS_PROVIDER = ['Relevance', 'Chapters (High)', 'Chapters (Low)', 'Title'];

const AVAILABLE_GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller'
];

const AppContent: React.FC = () => {
  const {
    currentView,
    viewData,
    navigate: baseNavigate,
    handleBack,
    initializeFromParams,
  } = useAppNavigation();
  const {
    user,
    isVerifying,
    setIsVerifying,
    syncPending,
    syncLoading,
    loadUser,
    handleSyncNow,
    clearSession,
  } = useAniListSession();
  const {
    theme,
    setTheme,
    themeOverrides,
    setThemeOverrides,
    setThemePreview,
    customThemes,
    activeCustomThemeId,
    setActiveCustomThemeId,
  } = useTheme();
  const { notify } = useNotification();
  const isPhoneLayout = useMediaQuery('(max-width: 768px)');
  const prefersReducedMotion = useReducedMotion();
  const logDesktop = (message: string, data?: Record<string, unknown>) => {
    if (!desktopApi.isAvailable) return;
    desktopApi.log(message, data).catch(() => {});
  };

  useEffect(() => {
    rendererLogger.init();
  }, []);

  const baseThemes = useMemo(() => themes.filter((option) => option.id !== 'custom'), []);

  const handleSelectTheme = (nextTheme: Theme) => {
    setTheme(nextTheme);
    setThemePreview(null);
    setActiveCustomThemeId(null);
    if (nextTheme !== 'custom' && themeOverrides.enabled) {
      setThemeOverrides({ ...themeOverrides, enabled: false });
    }
  };

  const handleSelectCustomTheme = (customTheme?: CustomTheme) => {
    const nextOverrides = {
      ...themeOverrides,
      ...(customTheme?.overrides ?? {}),
      enabled: true,
    };
    setTheme('custom');
    setThemeOverrides(nextOverrides);
    setThemePreview(null);
    setActiveCustomThemeId(customTheme?.id ?? null);
  };
  const {
    showThemeMenu,
    setShowThemeMenu,
    showNotifications,
    setShowNotifications,
    showLoginMenu,
    setShowLoginMenu,
    showProfileMenu,
    setShowProfileMenu,
    showNavMenu,
    setShowNavMenu,
    showSearchSourceMenu,
    setShowSearchSourceMenu,
    closeAllMenus,
    closeAuthMenus,
  } = useAppMenus();
  const [showSetupGuide, setShowSetupGuide] = useState(false);
  const [restartPrompt, setRestartPrompt] = useState<{
    title: string;
    description: string;
  } | null>(null);
  const [settingsTargetSection, setSettingsTargetSection] = useState<SettingsSection | null>(null);
  const [settingsTargetNonce, setSettingsTargetNonce] = useState(0);

  // Global Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [searchSource, setSearchSource] = useState<Source>('AniList');
  const {
    updateStatus,
    showUpdateBanner,
    showUpdateAvailableBanner,
    dismissUpdateBanner,
    installUpdate,
  } = useDesktopUpdates();
  const navigate = (view: View, data?: unknown, options?: NavOptions) => {
    setShowNavMenu(false);
    baseNavigate(view, data, options);
  };
  const { isDesktop, navRef, navHeight, showScrollTop } = useAppChromeLayout({
    currentView,
    isPhoneLayout,
  });
  const filterRailMotion = getFilterRailMotion(Boolean(prefersReducedMotion));
  const scrollTopMotion = getFloatingButtonMotion(Boolean(prefersReducedMotion));

  // Check if filters are active (dirty)
  const isProviderSearch = searchSource === 'AllProviders' || isProviderSource(searchSource);
  const defaultSort = isProviderSearch ? 'Relevance' : 'Popularity';
  const isFiltersDirty = 
    filters.format !== 'All' || 
    filters.status !== 'All' || 
    filters.genre !== 'All' || 
    filters.country !== 'All' || 
    filters.sort !== defaultSort;
  const isLocalHost = (host: string) =>
    host === 'localhost' || host === '127.0.0.1' || host === '::1';
  const canManageRedirect =
    desktopApi.isAvailable ||
    (typeof window !== 'undefined' && isLocalHost(window.location.hostname));
  const {
    redirectGuard,
    showRedirectModal,
    redirectModalReason,
    setShowRedirectModal,
    closeRedirectModal,
    refreshRedirectGuard,
    ensureRedirectReady,
    handleConfirmRedirect,
    handleSaveRedirectUri,
    handleCredentialsSaved,
    openRedirectFix,
  } = useRedirectGuard({
    canManageRedirect,
    notify,
    onRestartRequired: (prompt) => setRestartPrompt(prompt),
  });
  const loginBlocked = Boolean(redirectGuard?.blocked);
  const loginBlockMessage = loginBlocked
    ? canManageRedirect
      ? redirectGuard?.requiresConfirmation
        ? 'LAN hosting changed. Confirm the redirect URL before logging in.'
        : redirectGuard?.reason === 'missing'
          ? 'Add the redirect URL in Settings to enable AniList login.'
          : 'Redirect URL mismatch. Fix it in Settings before logging in.'
      : 'Login is locked. Ask the host to update the AniList redirect URL.'
    : null;

  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      closeAllMenus();
      setShowRedirectModal(false);
    };
    window.addEventListener('keydown', onEscape);
    return () => window.removeEventListener('keydown', onEscape);
  }, [closeAllMenus, setShowRedirectModal]);

  useAuthBootstrap({
    setIsVerifying,
    initializeFromParams,
    logDesktop,
    loadUser,
    canManageRedirect,
    refreshRedirectGuard,
    notify,
  });

  useEffect(() => {
    if (!desktopApi.isAvailable) return;
    desktopApi
      .getLanInfo()
      .then((info) => {
        if (info?.apiUrl) {
          setRuntimeApiUrl(info.apiUrl);
        }
        void refreshRedirectGuard({ lanInfo: info, suppressModal: true });
      })
      .catch(() => {});
  }, []);

  const openSettingsSection = (section: SettingsSection | null) => {
    setSettingsTargetSection(section);
    setSettingsTargetNonce((prev) => prev + 1);
    navigate('settings');
  };

  const {
    handleLogout,
    handleSwitchAccount,
    handleLoginSuccess,
    handleOAuthLogin,
    handleDemoLogin,
  } = useAuthActions({
    navigate,
    clearSession,
    loadUser,
    ensureRedirectReady,
    notify,
    onShowSetupGuide: () => setShowSetupGuide(true),
    onOpenRedirectFix: openRedirectFix,
    onCloseAuthMenus: closeAuthMenus,
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (currentView !== 'home') {
       navigate('home', undefined, { replace: true });
    }
    // Optional: Open filters automatically on search if you want
    // setShowFilters(true);
  };

  useEffect(() => {
    const options = isProviderSearch ? SORT_OPTIONS_PROVIDER : SORT_OPTIONS_ANILIST;
    setFilters((prev) => {
      if (options.includes(prev.sort)) return prev;
      return { ...prev, sort: options[0] };
    });
  }, [searchSource, isProviderSearch]);

  const clearFilters = () => {
    setFilters({ ...DEFAULT_FILTERS, sort: defaultSort });
    setSearchQuery('');
    setShowFilters(false);
  };

  const detailsData = currentView === 'details' ? toDetailsViewData(viewData) : null;
  const readerData = currentView === 'reader' ? toReaderViewData(viewData) : null;
  const handleSettingsLanChange = (info: LanAccessInfo) => {
    if (info?.apiUrl) {
      setRuntimeApiUrl(info.apiUrl);
    }
    let shouldReload = false;
    if (info?.uiUrl) {
      try {
        shouldReload = new URL(info.uiUrl).origin !== window.location.origin;
      } catch {
        shouldReload = false;
      }
    }
    if (shouldReload) {
      void refreshRedirectGuard({ lanInfo: info, suppressModal: true });
    } else {
      void refreshRedirectGuard({
        lanInfo: info,
        forceModal: true,
        reason: 'confirm',
        suppressModal: !canManageRedirect,
      });
    }
  };

  useEffect(() => {
    if (currentView === 'details' && !detailsData) {
      navigate('home', undefined, { replace: true });
      return;
    }
    if (currentView === 'reader' && !readerData) {
      navigate('home', undefined, { replace: true });
    }
  }, [currentView, detailsData, readerData]);

  const navigateFromProfileMenu = (view: View) => {
    setShowProfileMenu(false);
    navigate(view);
  };

  const openSettingsAccount = () => {
    closeAuthMenus();
    openSettingsSection('account');
  };

  const openSetupGuideFromMenu = () => {
    closeAuthMenus();
    setShowSetupGuide(true);
  };

  const openRedirectFixFromLoginMenu = () => {
    setShowLoginMenu(false);
    openRedirectFix();
  };

  const handleMenuOAuthLogin = () => {
    setShowLoginMenu(false);
    if (loginBlocked) {
      openRedirectFix();
      return;
    }
    void handleOAuthLogin();
  };

  const handleMenuDemoLogin = () => {
    setShowLoginMenu(false);
    handleDemoLogin();
  };

  const navigateToLoginDetails = () => {
    setShowLoginMenu(false);
    navigate('login');
  };

  if (isVerifying) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center space-y-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-gray-400 font-medium animate-pulse">Verifying with AniList...</p>
      </div>
    );
  }

  return (
    <AppShell isDesktop={isDesktop} navHeight={navHeight}>
      {/* Top Navigation Bar - Global - Hidden in Reader Mode */}
      {currentView !== 'reader' && (
        <TopNav navRef={navRef} isDesktop={isDesktop} isPhoneLayout={isPhoneLayout}>
            {/* Grid Layout: [Left Content] [Search Bar] [Right Actions] */}
            <div className="flex flex-col gap-3 py-2 sm:py-3 md:flex-row md:items-center md:gap-4 md:py-0 md:h-20 [@media(min-width:1800px)]:grid [@media(min-width:1800px)]:grid-cols-[minmax(420px,1.6fr)_minmax(520px,2.1fr)_minmax(240px,1fr)]">
              
              {/* Left Section: Logo & Links */}
              <TopNavPrimary
                currentView={currentView}
                hasSearchQuery={Boolean(searchQuery)}
                hasUser={Boolean(user)}
                showNavMenu={showNavMenu}
                onToggleNavMenu={() => setShowNavMenu((prev) => !prev)}
                onNavigateHome={() => navigate('home')}
                onNavigateRecommendations={() => navigate('recommendations')}
                onNavigateRecentReads={() => navigate('recent-reads')}
                onNavigateLibrary={() => navigate('library')}
              >
                <TopNavMobileActions
                  user={user}
                  reducedMotion={Boolean(prefersReducedMotion)}
                  showNotifications={showNotifications}
                  showProfileMenu={showProfileMenu}
                  showLoginMenu={showLoginMenu}
                  syncLoading={syncLoading}
                  syncPending={syncPending}
                  loginBlocked={loginBlocked}
                  loginBlockMessage={loginBlockMessage}
                  canManageRedirect={canManageRedirect}
                  onToggleNotifications={() => setShowNotifications((prev) => !prev)}
                  onCloseNotifications={() => setShowNotifications(false)}
                  onSyncNow={handleSyncNow}
                  onToggleProfileMenu={() => setShowProfileMenu((prev) => !prev)}
                  onCloseProfileMenu={() => setShowProfileMenu(false)}
                  onToggleLoginMenu={() => setShowLoginMenu((prev) => !prev)}
                  onCloseLoginMenu={() => setShowLoginMenu(false)}
                  onNavigateLibrary={() => navigateFromProfileMenu('library')}
                  onNavigateRecentReads={() => navigateFromProfileMenu('recent-reads')}
                  onOpenSettingsAccount={openSettingsAccount}
                  onOpenSetupGuide={openSetupGuideFromMenu}
                  onSwitchAccount={() => {
                    void handleSwitchAccount();
                  }}
                  onLogout={handleLogout}
                  onOpenRedirectFix={openRedirectFixFromLoginMenu}
                  onOAuthLogin={handleMenuOAuthLogin}
                  onDemoLogin={handleMenuDemoLogin}
                  onNavigateLogin={navigateToLoginDetails}
                />
              </TopNavPrimary>

              {/* Center Section: Search Bar */}
              <GlobalSearchBar
                searchQuery={searchQuery}
                searchSource={searchSource}
                showSearchSourceMenu={showSearchSourceMenu}
                showFilters={showFilters}
                isFiltersDirty={isFiltersDirty}
                reducedMotion={Boolean(prefersReducedMotion)}
                providers={providerOptions.map((provider) => ({
                  id: provider.id,
                  shortLabel: provider.shortLabel,
                }))}
                experimentalProviders={experimentalProviderOptions.map((provider) => ({
                  id: provider.id,
                  shortLabel: provider.shortLabel,
                }))}
                onSearchSubmit={handleSearchSubmit}
                onSearchQueryChange={(query) => {
                  setSearchQuery(query);
                  if (currentView !== 'home') navigate('home', undefined, { replace: true });
                }}
                onSearchSourceChange={setSearchSource}
                onToggleSearchSourceMenu={() => setShowSearchSourceMenu((prev) => !prev)}
                onCloseSearchSourceMenu={() => setShowSearchSourceMenu(false)}
                onToggleFilters={() => setShowFilters((prev) => !prev)}
                onClearFilters={clearFilters}
              />

              {/* Right Section: Actions & Profile */}
              <TopNavActions
                user={user}
                theme={theme}
                prefersReducedMotion={Boolean(prefersReducedMotion)}
                baseThemes={baseThemes}
                customThemes={customThemes}
                activeCustomThemeId={activeCustomThemeId}
                themePrimaryColor={themeOverrides.primary}
                showThemeMenu={showThemeMenu}
                showNotifications={showNotifications}
                showProfileMenu={showProfileMenu}
                showLoginMenu={showLoginMenu}
                syncLoading={syncLoading}
                syncPending={syncPending}
                loginBlocked={loginBlocked}
                loginBlockMessage={loginBlockMessage}
                canManageRedirect={canManageRedirect}
                onToggleThemeMenu={() => setShowThemeMenu((prev) => !prev)}
                onCloseThemeMenu={() => setShowThemeMenu(false)}
                onSelectTheme={handleSelectTheme}
                onSelectCustomTheme={handleSelectCustomTheme}
                onToggleNotifications={() => setShowNotifications((prev) => !prev)}
                onCloseNotifications={() => setShowNotifications(false)}
                onSyncNow={handleSyncNow}
                onToggleProfileMenu={() => setShowProfileMenu((prev) => !prev)}
                onCloseProfileMenu={() => setShowProfileMenu(false)}
                onToggleLoginMenu={() => setShowLoginMenu((prev) => !prev)}
                onCloseLoginMenu={() => setShowLoginMenu(false)}
                onNavigateLibrary={() => navigateFromProfileMenu('library')}
                onNavigateRecentReads={() => navigateFromProfileMenu('recent-reads')}
                onOpenSettingsAccount={openSettingsAccount}
                onOpenSetupGuide={openSetupGuideFromMenu}
                onSwitchAccount={() => {
                  void handleSwitchAccount();
                }}
                onLogout={handleLogout}
                onOpenRedirectFix={openRedirectFixFromLoginMenu}
                onOAuthLogin={handleMenuOAuthLogin}
                onDemoLogin={handleMenuDemoLogin}
                onNavigateLogin={navigateToLoginDetails}
              />
            </div>

          <UpdateBanners
            updateStatus={updateStatus}
            showUpdateAvailableBanner={showUpdateAvailableBanner}
            showUpdateBanner={showUpdateBanner}
            onDismiss={dismissUpdateBanner}
            onInstall={installUpdate}
          />
          
          {/* Nav Menu (Responsive) */}
          <MobileNavMenu
            open={showNavMenu}
            currentView={currentView}
            hasUser={Boolean(user)}
            hasSearchQuery={Boolean(searchQuery)}
            reducedMotion={Boolean(prefersReducedMotion)}
            onClose={() => setShowNavMenu(false)}
            onNavigateHome={() => navigate('home')}
            onNavigateRecommendations={() => navigate('recommendations')}
            onNavigateRecentReads={() => navigate('recent-reads')}
            onNavigateLibrary={() => navigate('library')}
            onOpenSettings={() => openSettingsSection('account')}
            onOpenSetupGuide={() => {
              setShowNavMenu(false);
              setShowSetupGuide(true);
            }}
          />

          {/* Horizontal Filter Bar (Sticky below Nav) */}
          <AnimatePresence>
             {showFilters && (
                <motion.div 
                   initial={filterRailMotion.initial}
                   animate={filterRailMotion.animate}
                   exit={filterRailMotion.exit}
                   transition={filterRailMotion.transition}
                   id="global-search-filters"
                   className="glass-surface border-x-0 border-b-0 rounded-none overflow-visible"
                >
                   <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-4">
                     <SearchFilters 
                       filters={filters}
                       onChange={setFilters}
                       availableGenres={AVAILABLE_GENRES}
                       sortOptions={isProviderSearch ? SORT_OPTIONS_PROVIDER : SORT_OPTIONS_ANILIST}
                       defaultSort={defaultSort}
                     />
                   </div>
                </motion.div>
             )}
          </AnimatePresence>
        </TopNav>
      )}

      <AppMainContent
        isDesktop={isDesktop}
        isPhoneLayout={isPhoneLayout}
        navHeight={navHeight}
        currentView={currentView}
        detailsData={detailsData}
        readerData={readerData}
        user={user}
        searchQuery={searchQuery}
        filters={filters}
        searchSource={searchSource}
        settingsTargetSection={settingsTargetSection}
        settingsTargetNonce={settingsTargetNonce}
        loginBlocked={loginBlocked}
        loginBlockMessage={loginBlockMessage}
        canManageRedirect={canManageRedirect}
        navigate={navigate}
        onBack={handleBack}
        onToggleFilters={() => setShowFilters((prev) => !prev)}
        onOpenSetupGuide={() => setShowSetupGuide(true)}
        onCredentialsSaved={() => {
          void handleCredentialsSaved();
        }}
        onSettingsLanChange={handleSettingsLanChange}
        onOpenRedirectFix={openRedirectFix}
        onEnsureRedirectReady={ensureRedirectReady}
        onSwitchAccount={() => {
          void handleSwitchAccount();
        }}
        onLoginSuccess={() => {
          void handleLoginSuccess();
        }}
      />

      <AnimatePresence>
        {showScrollTop && (
          <motion.button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            className="glass-control fixed z-[65] h-10 w-10 rounded-full text-white"
            style={{
              bottom: 'calc(var(--safe-bottom) + 1rem)',
              right: 'calc(var(--safe-right) + 1rem)',
            }}
            aria-label="Scroll to top"
            title="Scroll to top"
            initial={scrollTopMotion.initial}
            animate={scrollTopMotion.animate}
            exit={scrollTopMotion.exit}
            transition={scrollTopMotion.transition}
            whileHover={scrollTopMotion.whileHover}
            whileTap={scrollTopMotion.whileTap}
          >
            <ChevronUp className="mx-auto h-5 w-5" />
          </motion.button>
        )}
      </AnimatePresence>

      <AppGlobalModals
        showSetupGuide={showSetupGuide}
        onCloseSetupGuide={() => setShowSetupGuide(false)}
        onOpenSetupSettings={() => openSettingsSection('account')}
        showRedirectModal={showRedirectModal}
        expectedRedirectUri={redirectGuard?.expectedRedirectUri || getExpectedAniListRedirectUrl()}
        configuredRedirectUri={redirectGuard?.configuredRedirectUri}
        redirectModalReason={redirectModalReason}
        onCloseRedirectModal={closeRedirectModal}
        onConfirmRedirect={handleConfirmRedirect}
        onOpenRedirectSettings={() => {
          closeRedirectModal();
          openSettingsSection('account');
        }}
        onSaveRedirectUri={desktopApi.isAvailable ? handleSaveRedirectUri : undefined}
        restartPrompt={restartPrompt}
        onLaterRestart={() => setRestartPrompt(null)}
        onRestart={() => {
          setRestartPrompt(null);
          void desktopApi.restartApp();
        }}
      />
    </AppShell>
  );
};

const App: React.FC = () => {
  return (
    <ThemeProvider>
      <NotificationProvider>
        <AppContent />
      </NotificationProvider>
    </ThemeProvider>
  );
};

export default App;
