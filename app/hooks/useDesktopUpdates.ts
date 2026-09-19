import { useEffect, useMemo, useState } from 'react';
import { desktopApi, type UpdateStatus } from '../lib/desktop';

type UseDesktopUpdatesResult = {
  updateStatus: UpdateStatus | null;
  showUpdateBanner: boolean;
  showUpdateAvailableBanner: boolean;
  dismissUpdateBanner: () => void;
  installUpdate: () => Promise<void>;
};

export const useDesktopUpdates = (): UseDesktopUpdatesResult => {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);

  useEffect(() => {
    if (!desktopApi.isAvailable) return;

    let unsubscribe = () => {};
    desktopApi
      .getUpdateStatus()
      .then((status) => {
        if (status) {
          setUpdateStatus(status);
        }
      })
      .catch(() => {});

    unsubscribe = desktopApi.onUpdateStatus((status) => {
      setUpdateStatus(status);
    });

    return () => {
      unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (updateStatus?.state === 'downloaded') {
      setUpdateBannerDismissed(false);
    }
  }, [updateStatus?.state]);

  const showUpdateBanner = useMemo(
    () => desktopApi.isAvailable && updateStatus?.state === 'downloaded' && !updateBannerDismissed,
    [updateBannerDismissed, updateStatus?.state],
  );

  const showUpdateAvailableBanner = useMemo(
    () => desktopApi.isAvailable && updateStatus?.state === 'available' && !updateBannerDismissed,
    [updateBannerDismissed, updateStatus?.state],
  );

  const dismissUpdateBanner = () => {
    setUpdateBannerDismissed(true);
  };

  const installUpdate = async () => {
    if (!desktopApi.isAvailable) return;
    try {
      await desktopApi.installUpdate();
    } catch (error) {
      console.warn('Failed to install update', error);
    }
  };

  return {
    updateStatus,
    showUpdateBanner,
    showUpdateAvailableBanner,
    dismissUpdateBanner,
    installUpdate,
  };
};
