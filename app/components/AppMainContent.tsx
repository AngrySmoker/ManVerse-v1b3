import React, { lazy, Suspense } from 'react';
import { AnimatePresence } from 'framer-motion';
import PageTransition from './PageTransition';
import type { SettingsSection } from '../pages/settings/config';
import type { FilterState } from './SearchFilters';
import type { Source } from '../lib/providers';
import type {
  DetailsViewData,
  NavOptions,
  ReaderViewData,
  View,
} from '../lib/navigation';
import type { LanAccessInfo } from '../lib/desktop';

const Home = lazy(() => import('../pages/Home'));
const Details = lazy(() => import('../pages/Details'));
const Reader = lazy(() => import('../pages/Reader'));
const Login = lazy(() => import('../pages/Login'));
const Library = lazy(() => import('../pages/Library'));
const Recommendations = lazy(() => import('../pages/Recommendations'));
const RecentReads = lazy(() => import('../pages/RecentReads'));
const Settings = lazy(() => import('../pages/Settings'));

type AppMainUser = {
  id?: number;
  name?: string;
  avatar?: {
    large?: string;
  };
} | null;

interface AppMainContentProps {
  isDesktop: boolean;
  isPhoneLayout: boolean;
  navHeight: number;
  currentView: View;
  detailsData: DetailsViewData | null;
  readerData: ReaderViewData | null;
  user: AppMainUser;
  searchQuery: string;
  filters: FilterState;
  searchSource: Source;
  settingsTargetSection: SettingsSection | null;
  settingsTargetNonce: number;
  loginBlocked: boolean;
  loginBlockMessage: string | null;
  canManageRedirect: boolean;
  navigate: (view: View, data?: unknown, options?: NavOptions) => void;
  onBack: () => void;
  onToggleFilters: () => void;
  onOpenSetupGuide: () => void;
  onCredentialsSaved: () => void;
  onSettingsLanChange: (info: LanAccessInfo) => void;
  onOpenRedirectFix: () => void;
  onEnsureRedirectReady: () => Promise<boolean>;
  onSwitchAccount: () => void;
  onLoginSuccess: () => void;
}

const ViewLoadingState: React.FC = () => (
  <div className="min-h-[50vh] flex items-center justify-center">
    <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
  </div>
);

const AppMainContent: React.FC<AppMainContentProps> = ({
  isDesktop,
  isPhoneLayout,
  navHeight,
  currentView,
  detailsData,
  readerData,
  user,
  searchQuery,
  filters,
  searchSource,
  settingsTargetSection,
  settingsTargetNonce,
  loginBlocked,
  loginBlockMessage,
  canManageRedirect,
  navigate,
  onBack,
  onToggleFilters,
  onOpenSetupGuide,
  onCredentialsSaved,
  onSettingsLanChange,
  onOpenRedirectFix,
  onEnsureRedirectReady,
  onSwitchAccount,
  onLoginSuccess,
}) => {
  return (
    <main
      className="flex-1"
      style={
        isDesktop
          ? undefined
          : {
              paddingTop:
                currentView === 'reader'
                  ? '0px'
                  : isPhoneLayout
                    ? '0px'
                    : navHeight
                      ? `${navHeight}px`
                      : 'var(--safe-top)',
              paddingBottom:
                currentView === 'reader' ? '0px' : 'var(--safe-bottom)',
              paddingLeft:
                currentView === 'reader' ? '0px' : 'var(--safe-left)',
              paddingRight:
                currentView === 'reader' ? '0px' : 'var(--safe-right)',
            }
      }
    >
      <Suspense fallback={<ViewLoadingState />}>
        <AnimatePresence mode="wait">
          {currentView === 'home' && (
            <PageTransition key="home">
              <Home
                onNavigate={navigate}
                user={user as { id: number } | null | undefined}
                globalSearchQuery={searchQuery}
                globalFilters={filters}
                globalSearchSource={searchSource}
                toggleFilters={onToggleFilters}
              />
            </PageTransition>
          )}

          {currentView === 'library' && (
            <PageTransition key="library">
              <Library onNavigate={navigate} user={user as { id: number, name?: string } | null} />
            </PageTransition>
          )}

          {currentView === 'recommendations' && (
            <PageTransition key="recommendations">
              <Recommendations onNavigate={navigate} />
            </PageTransition>
          )}

          {currentView === 'recent-reads' && (
            <PageTransition key="recent-reads">
              <RecentReads onNavigate={navigate} onBack={onBack} />
            </PageTransition>
          )}

          {currentView === 'settings' && (
            <PageTransition key="settings">
              <Settings
                onBack={onBack}
                onOpenSetup={onOpenSetupGuide}
                initialSection={settingsTargetSection ?? undefined}
                sectionRequestId={settingsTargetNonce}
                onCredentialsSaved={onCredentialsSaved}
                onLanChange={onSettingsLanChange}
              />
            </PageTransition>
          )}

          {currentView === 'details' && detailsData && (
            <PageTransition key={`details-${detailsData.id}`}>
              <Details
                key={detailsData.id}
                seriesId={detailsData.id}
                source={detailsData.source}
                onNavigate={navigate}
                onBack={onBack}
                user={user}
              />
            </PageTransition>
          )}

          {currentView === 'reader' && readerData && (
            <PageTransition key="reader">
              <Reader
                data={readerData}
                onBack={onBack}
                onNavigate={navigate}
              />
            </PageTransition>
          )}

          {currentView === 'login' && (
            <PageTransition key="login">
              <Login
                onLoginSuccess={onLoginSuccess}
                onOpenSetup={onOpenSetupGuide}
                loginBlocked={loginBlocked}
                loginBlockMessage={loginBlockMessage}
                onFixRedirect={canManageRedirect ? onOpenRedirectFix : undefined}
                onEnsureRedirect={onEnsureRedirectReady}
                onSwitchAccount={onSwitchAccount}
              />
            </PageTransition>
          )}
        </AnimatePresence>
      </Suspense>
    </main>
  );
};

export default AppMainContent;
