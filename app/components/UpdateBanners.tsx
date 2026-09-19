import React from 'react';
import type { UpdateStatus } from '../lib/desktop';

interface UpdateBannersProps {
  updateStatus: UpdateStatus | null;
  showUpdateAvailableBanner: boolean;
  showUpdateBanner: boolean;
  onDismiss: () => void;
  onInstall: () => void;
}

const UpdateBanners: React.FC<UpdateBannersProps> = ({
  updateStatus,
  showUpdateAvailableBanner,
  showUpdateBanner,
  onDismiss,
  onInstall,
}) => {
  return (
    <>
      {showUpdateAvailableBanner && (
        <div className="border-t border-white/10 bg-white/5">
          <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-gray-200">
              <span className="font-semibold text-white">Update available.</span>
              <span className="text-gray-400 ml-2">
                {updateStatus?.version
                  ? `Version ${updateStatus.version} is downloading in the background.`
                  : 'A new version is downloading in the background.'}
              </span>
            </div>
            <button
              onClick={onDismiss}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-gray-300 border border-white/10 hover:text-white hover:bg-white/5 transition"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {showUpdateBanner && (
        <div className="border-t border-white/10 bg-primary/10">
          <div className="max-w-[1800px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-sm text-gray-200">
              <span className="font-semibold text-white">Update ready.</span>
              <span className="text-gray-400 ml-2">
                {updateStatus?.version
                  ? `Version ${updateStatus.version} is ready to install.`
                  : 'A new version is ready to install.'}
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={onInstall}
                className="px-4 py-2 rounded-lg text-xs font-bold bg-primary text-black shadow-lg shadow-primary/30 transition hover:brightness-110"
              >
                Restart now
              </button>
              <button
                onClick={onDismiss}
                className="px-3 py-2 rounded-lg text-xs font-semibold text-gray-300 border border-white/10 hover:text-white hover:bg-white/5 transition"
              >
                Later
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default UpdateBanners;
