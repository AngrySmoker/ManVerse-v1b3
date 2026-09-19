import { useCallback } from 'react';
import { anilistApi } from '../lib/anilist';
import { desktopApi } from '../lib/desktop';
import type { NavOptions, View } from '../lib/navigation';

type Notify = (
  message: string,
  type?: 'success' | 'error' | 'info' | 'warning',
  duration?: number,
) => void;

type Navigate = (view: View, data?: unknown, options?: NavOptions) => void;

interface UseAuthActionsOptions {
  navigate: Navigate;
  clearSession: () => void;
  loadUser: () => Promise<void>;
  ensureRedirectReady: () => Promise<boolean>;
  notify: Notify;
  onShowSetupGuide: () => void;
  onOpenRedirectFix: () => void;
  onCloseAuthMenus: () => void;
}

export const useAuthActions = ({
  navigate,
  clearSession,
  loadUser,
  ensureRedirectReady,
  notify,
  onShowSetupGuide,
  onOpenRedirectFix,
  onCloseAuthMenus,
}: UseAuthActionsOptions) => {
  const handleLogout = useCallback(() => {
    anilistApi.logout();
    clearSession();
    onCloseAuthMenus();
    navigate('home', undefined, { replace: true });
  }, [clearSession, navigate, onCloseAuthMenus]);

  const handleSwitchAccount = useCallback(async () => {
    anilistApi.logout();
    clearSession();
    onCloseAuthMenus();

    if (desktopApi.isAvailable) {
      try {
        await desktopApi.clearAniListSession();
      } catch {
        // Ignore desktop cleanup errors.
      }
      notify(
        'AniList session cleared. Continue with AniList to sign in with a new account.',
        'success',
      );
      navigate('login', undefined, { replace: true });
      return;
    }

    try {
      window.open('https://anilist.co', '_blank', 'noopener');
    } catch {
      // Ignore popup issues.
    }

    notify(
      'AniList does not offer a direct logout link. Log out in the opened AniList tab, then return here and sign in again.',
      'warning',
    );
    navigate('login', undefined, { replace: true });
  }, [clearSession, navigate, notify, onCloseAuthMenus]);

  const handleLoginSuccess = useCallback(async () => {
    await loadUser();
    onCloseAuthMenus();
    navigate('home', undefined, { replace: true });
  }, [loadUser, navigate, onCloseAuthMenus]);

  const handleOAuthLogin = useCallback(async () => {
    try {
      const canLogin = await ensureRedirectReady();
      if (!canLogin) return;

      const authUrl = await anilistApi.getLoginUrl();
      window.location.href = authUrl;
    } catch (error) {
      console.error('Failed to start AniList login', error);
      const status = await anilistApi.getCredentialStatus();
      if (!status?.configured) {
        notify('AniList is not configured yet. Open the setup guide to continue.', 'warning');
        onShowSetupGuide();
        return;
      }

      notify('AniList login failed. Check your credentials and API log.', 'error');
      onOpenRedirectFix();
    }
  }, [ensureRedirectReady, notify, onShowSetupGuide, onOpenRedirectFix]);

  const handleDemoLogin = useCallback(() => {
    anilistApi.setToken('DEMO_MODE_TOKEN');
    void handleLoginSuccess();
  }, [handleLoginSuccess]);

  return {
    handleLogout,
    handleSwitchAccount,
    handleLoginSuccess,
    handleOAuthLogin,
    handleDemoLogin,
  };
};
