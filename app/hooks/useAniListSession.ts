import { useCallback, useEffect, useState } from 'react';
import { anilistApi } from '../lib/anilist';

export interface AniListSessionUser {
  id?: number;
  name?: string;
  avatar?: {
    large?: string;
  };
}

type UseAniListSessionOptions = {
  syncIntervalMs?: number;
};

type UseAniListSessionResult = {
  user: AniListSessionUser | null;
  isVerifying: boolean;
  setIsVerifying: (value: boolean) => void;
  syncPending: number;
  syncLoading: boolean;
  loadUser: () => Promise<void>;
  refreshSyncStatus: () => Promise<void>;
  handleSyncNow: () => Promise<void>;
  clearSession: () => void;
};

export const useAniListSession = (
  options: UseAniListSessionOptions = {},
): UseAniListSessionResult => {
  const { syncIntervalMs = 60000 } = options;
  const [user, setUser] = useState<AniListSessionUser | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [syncPending, setSyncPending] = useState(0);
  const [syncLoading, setSyncLoading] = useState(false);

  const refreshSyncStatus = useCallback(async () => {
    if (!user) {
      setSyncPending(0);
      return;
    }

    const status = await anilistApi.getSyncStatus();
    setSyncPending(status.pending ?? 0);
  }, [user]);

  const loadUser = useCallback(async () => {
    try {
      const nextUser = await anilistApi.getCurrentUser();
      setUser(nextUser as AniListSessionUser | null);
      setIsVerifying(false);

      if (!nextUser) {
        setSyncPending(0);
        return;
      }

      try {
        const status = await anilistApi.getSyncStatus();
        const pending = status.pending ?? 0;
        setSyncPending(pending);

        if (pending > 0) {
          await anilistApi.syncPending();
          const nextStatus = await anilistApi.getSyncStatus();
          setSyncPending(nextStatus.pending ?? 0);
        }
      } catch {
        // Ignore sync status fetch failures.
      }
    } catch {
      setUser(null);
      setSyncPending(0);
      setIsVerifying(false);
    }
  }, []);

  const handleSyncNow = useCallback(async () => {
    if (!user || syncLoading) return;

    setSyncLoading(true);
    try {
      await anilistApi.syncPending();
      await refreshSyncStatus();
    } finally {
      setSyncLoading(false);
    }
  }, [refreshSyncStatus, syncLoading, user]);

  const clearSession = useCallback(() => {
    setUser(null);
    setSyncPending(0);
    setSyncLoading(false);
    setIsVerifying(false);
  }, []);

  useEffect(() => {
    if (!user) return;

    void refreshSyncStatus();

    const interval = window.setInterval(() => {
      void refreshSyncStatus();
    }, syncIntervalMs);

    return () => window.clearInterval(interval);
  }, [refreshSyncStatus, syncIntervalMs, user]);

  return {
    user,
    isVerifying,
    setIsVerifying,
    syncPending,
    syncLoading,
    loadUser,
    refreshSyncStatus,
    handleSyncNow,
    clearSession,
  };
};
