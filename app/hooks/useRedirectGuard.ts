import { useState } from 'react';
import { anilistApi } from '../lib/anilist';
import {
  confirmRedirectUri,
  getExpectedAniListRedirectUrl,
  getRedirectConfirmationState,
  normalizeRedirectUri,
  normalizeRedirectUriForCompare,
} from '../lib/anilist-redirect';
import { desktopApi, type LanAccessInfo } from '../lib/desktop';

export type RedirectGuardState = {
  expectedRedirectUri: string;
  configuredRedirectUri: string | null;
  mismatch: boolean;
  reason: 'missing' | 'mismatch' | null;
  requiresConfirmation: boolean;
  blocked: boolean;
  source: 'env' | 'runtime' | 'none' | null;
};

export type RedirectModalReason = 'missing' | 'mismatch' | 'confirm' | 'error' | null;

export type RefreshRedirectGuardOptions = {
  lanInfo?: LanAccessInfo | null;
  forceModal?: boolean;
  reason?: RedirectModalReason;
  suppressModal?: boolean;
  autoConfirm?: boolean;
};

type NotificationType = 'success' | 'error' | 'info' | 'warning';

type UseRedirectGuardOptions = {
  canManageRedirect: boolean;
  notify: (message: string, type?: NotificationType, duration?: number) => void;
  onRestartRequired: (prompt: { title: string; description: string }) => void;
};

type SaveRedirectResult = {
  ok: boolean;
  message?: string;
};

type UseRedirectGuardResult = {
  redirectGuard: RedirectGuardState | null;
  showRedirectModal: boolean;
  redirectModalReason: RedirectModalReason;
  setShowRedirectModal: (open: boolean) => void;
  closeRedirectModal: () => void;
  refreshRedirectGuard: (options?: RefreshRedirectGuardOptions) => Promise<RedirectGuardState>;
  ensureRedirectReady: () => Promise<boolean>;
  handleConfirmRedirect: () => Promise<void>;
  handleSaveRedirectUri: (value: string) => Promise<SaveRedirectResult>;
  handleCredentialsSaved: () => Promise<void>;
  openRedirectFix: () => void;
};

export const useRedirectGuard = ({
  canManageRedirect,
  notify,
  onRestartRequired,
}: UseRedirectGuardOptions): UseRedirectGuardResult => {
  const [redirectGuard, setRedirectGuard] = useState<RedirectGuardState | null>(null);
  const [showRedirectModal, setShowRedirectModalState] = useState(false);
  const [redirectModalReason, setRedirectModalReason] = useState<RedirectModalReason>(null);

  const setShowRedirectModal = (open: boolean) => {
    setShowRedirectModalState(open);
  };

  const closeRedirectModal = () => {
    setShowRedirectModalState(false);
    setRedirectModalReason(null);
  };

  const delay = (ms: number) =>
    new Promise<void>((resolve) => {
      window.setTimeout(resolve, ms);
    });

  const waitForCredentialStatus = async (timeoutMs = 12000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const status = await anilistApi.getCredentialStatus();
      if (status) return status;
      await delay(400);
    }
    return null;
  };

  const refreshRedirectGuard = async (
    options?: RefreshRedirectGuardOptions,
  ): Promise<RedirectGuardState> => {
    let lanInfo = options?.lanInfo ?? null;
    if (!lanInfo && desktopApi.isAvailable) {
      try {
        lanInfo = await desktopApi.getLanInfo();
      } catch {
        lanInfo = null;
      }
    }
    const expectedRedirectUri = getExpectedAniListRedirectUrl(lanInfo);
    const status = await anilistApi.getCredentialStatus();
    if (!status) {
      const guard: RedirectGuardState = {
        expectedRedirectUri,
        configuredRedirectUri: null,
        mismatch: true,
        reason: 'missing',
        requiresConfirmation: false,
        blocked: true,
        source: null,
      };
      setRedirectGuard(guard);
      if (options?.forceModal) {
        setRedirectModalReason(options.reason ?? 'error');
        setShowRedirectModalState(true);
      }
      return guard;
    }

    const configuredRedirectUri = normalizeRedirectUri(status.redirectUri);
    const configuredCompare = normalizeRedirectUriForCompare(status.redirectUri);
    const expectedNormalized = normalizeRedirectUriForCompare(expectedRedirectUri);
    const mismatch = !configuredCompare || configuredCompare !== expectedNormalized;
    const reason: RedirectGuardState['reason'] = !configuredRedirectUri
      ? 'missing'
      : mismatch
        ? 'mismatch'
        : null;
    let confirmation = getRedirectConfirmationState(expectedRedirectUri);
    let requiresConfirmation = confirmation.requiresConfirmation;
    let blocked = mismatch || requiresConfirmation;
    let guard: RedirectGuardState = {
      expectedRedirectUri,
      configuredRedirectUri: configuredRedirectUri || null,
      mismatch,
      reason,
      requiresConfirmation,
      blocked,
      source: status.source ?? null,
    };
    if (options?.autoConfirm && !mismatch) {
      confirmRedirectUri(expectedRedirectUri);
      confirmation = getRedirectConfirmationState(expectedRedirectUri);
      requiresConfirmation = confirmation.requiresConfirmation;
      blocked = mismatch || requiresConfirmation;
      guard = { ...guard, requiresConfirmation, blocked };
    }
    setRedirectGuard(guard);
    const forcedReason = options?.forceModal && options?.reason ? options.reason : null;
    const allowModal = canManageRedirect && !options?.suppressModal;
    if (allowModal && forcedReason) {
      setRedirectModalReason(forcedReason);
      setShowRedirectModalState(true);
    } else if (allowModal && blocked && (options?.forceModal || reason || requiresConfirmation)) {
      setRedirectModalReason(options?.reason ?? reason ?? (requiresConfirmation ? 'confirm' : null));
      setShowRedirectModalState(true);
    }
    return guard;
  };

  const ensureRedirectReady = async () => {
    const guard = await refreshRedirectGuard({ forceModal: true });
    return !guard.blocked;
  };

  const handleConfirmRedirect = async () => {
    if (!redirectGuard?.expectedRedirectUri) {
      closeRedirectModal();
      return;
    }

    confirmRedirectUri(redirectGuard.expectedRedirectUri);
    const expectedNormalized = normalizeRedirectUriForCompare(redirectGuard.expectedRedirectUri);
    const expectedForSave = normalizeRedirectUri(redirectGuard.expectedRedirectUri);
    const configuredNormalized = normalizeRedirectUriForCompare(redirectGuard.configuredRedirectUri || '');
    const didUpdate = desktopApi.isAvailable && expectedNormalized !== configuredNormalized;
    if (didUpdate) {
      try {
        await desktopApi.updateSetting('anilistRedirectUri', expectedForSave);
      } catch {
        // Ignore persistence errors.
      }
    }

    const status = await waitForCredentialStatus();
    const guard = await refreshRedirectGuard({ forceModal: false, autoConfirm: true });
    if (didUpdate) {
      onRestartRequired({
        title: 'Restart to apply AniList changes',
        description: status
          ? 'Redirect URL saved. Restart the app if login stays locked.'
          : 'ManVerse is restarting the local API to apply the new redirect URL. Restart the app if login stays locked.',
      });
    }
    if (guard.blocked) {
      setRedirectModalReason(guard.reason ?? 'confirm');
      setShowRedirectModalState(true);
      return;
    }
    closeRedirectModal();
  };

  const handleSaveRedirectUri = async (value: string): Promise<SaveRedirectResult> => {
    const normalized = normalizeRedirectUri(value);
    if (!normalized) {
      return { ok: false, message: 'Enter a redirect URL before saving.' };
    }
    if (!desktopApi.isAvailable) {
      return { ok: false, message: 'Open Settings to update the redirect URL.' };
    }
    try {
      await desktopApi.updateSetting('anilistRedirectUri', normalized);
    } catch {
      return { ok: false, message: 'Unable to save the redirect URL.' };
    }
    const status = await waitForCredentialStatus();
    const guard = await refreshRedirectGuard({ forceModal: false, autoConfirm: true });
    if (desktopApi.isAvailable) {
      onRestartRequired({
        title: 'Restart to apply AniList changes',
        description: status
          ? 'Redirect URL saved. Restart the app if login stays locked.'
          : 'ManVerse is restarting the local API to apply the new redirect URL. Restart the app if login stays locked.',
      });
    }
    if (guard.blocked) {
      return { ok: false, message: 'Redirect URL still mismatched. Update AniList and try again.' };
    }
    return { ok: true, message: 'Saved. Update AniList, then confirm below.' };
  };

  const handleCredentialsSaved = async () => {
    const status = await waitForCredentialStatus();
    await refreshRedirectGuard({ forceModal: false, autoConfirm: true });
    if (desktopApi.isAvailable) {
      onRestartRequired({
        title: 'Restart to apply AniList credentials',
        description: status
          ? 'AniList credentials were saved. Restart the app if login stays locked.'
          : 'ManVerse is restarting the local API to apply your AniList credentials. Restart the app if login stays locked.',
      });
    }
  };

  const openRedirectFix = () => {
    if (!canManageRedirect) {
      notify('Only the host can update the AniList redirect URL.', 'warning');
      return;
    }
    const reason = redirectGuard?.requiresConfirmation
      ? 'confirm'
      : redirectGuard?.reason ?? 'error';
    setRedirectModalReason(reason);
    setShowRedirectModalState(true);
  };

  return {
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
  };
};
