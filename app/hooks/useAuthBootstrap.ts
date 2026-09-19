import { useEffect } from 'react';
import { anilistApi } from '../lib/anilist';
import { getApiUrl, getStoredToken } from '../lib/api-client';
import { desktopApi } from '../lib/desktop';
import type { RefreshRedirectGuardOptions } from './useRedirectGuard';

type NotificationType = 'success' | 'error' | 'info' | 'warning';

type UseAuthBootstrapOptions = {
  setIsVerifying: (value: boolean) => void;
  initializeFromParams: (
    params: URLSearchParams,
    options?: { ignoreStored?: boolean },
  ) => void;
  logDesktop: (message: string, data?: Record<string, unknown>) => void;
  loadUser: () => void | Promise<void>;
  canManageRedirect: boolean;
  refreshRedirectGuard: (options?: RefreshRedirectGuardOptions) => Promise<unknown>;
  notify: (message: string, type?: NotificationType, duration?: number) => void;
};

export const useAuthBootstrap = ({
  setIsVerifying,
  initializeFromParams,
  logDesktop,
  loadUser,
  canManageRedirect,
  refreshRedirectGuard,
  notify,
}: UseAuthBootstrapOptions) => {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const token = params.get('token');
    const authError = params.get('error');
    const forceRedirect = params.get('redirect');
    const storedToken = getStoredToken();
    const ignoreStoredNav = Boolean(token || authError) || window.location.pathname !== '/';

    logDesktop('auth.init', {
      origin: window.location.origin,
      apiUrl: getApiUrl(),
      tokenInUrl: Boolean(token),
      authError,
    });

    if (!token && storedToken && storedToken !== anilistApi.token) {
      anilistApi.setToken(storedToken);
    }

    if (token) {
      setIsVerifying(true);
      anilistApi.setToken(token);
      logDesktop('auth.token.set', { source: 'url', tokenLength: token.length });
    }

    if (!token && !authError && desktopApi.isAvailable) {
      desktopApi
        .consumeAuthToken()
        .then((pendingToken) => {
          if (!pendingToken) return;
          setIsVerifying(true);
          anilistApi.setToken(pendingToken);
          logDesktop('auth.token.set', { source: 'ipc', tokenLength: pendingToken.length });
          loadUser();
        })
        .catch(() => {});
    }

    if (authError) {
      anilistApi.logout();
      const upper = authError.toUpperCase();
      const authMessage =
        upper === 'INVALID_CLIENT'
          ? 'AniList rejected this redirect URL. Update it to the LAN redirect URL in Settings → Self-hosting, then try again.'
          : upper === 'REDIRECT_MISMATCH'
            ? 'AniList redirect URL mismatch. Double-check the redirect URL in Settings and on the AniList app.'
            : 'AniList login failed. Check your redirect URL and try again.';
      notify(authMessage, 'error');
      logDesktop('auth.error', { error: authError });
      if (upper === 'INVALID_CLIENT' || upper === 'REDIRECT_MISMATCH') {
        void refreshRedirectGuard({ forceModal: true, reason: 'error' });
      }
    }

    if (token || authError) {
      params.delete('token');
      params.delete('error');
    }
    if (forceRedirect) {
      params.delete('redirect');
    }

    initializeFromParams(params, { ignoreStored: ignoreStoredNav });

    loadUser();
    void refreshRedirectGuard(
      forceRedirect === 'confirm'
        ? { forceModal: true, reason: 'confirm', suppressModal: !canManageRedirect }
        : { autoConfirm: true, suppressModal: !canManageRedirect },
    );
  }, []);
};
