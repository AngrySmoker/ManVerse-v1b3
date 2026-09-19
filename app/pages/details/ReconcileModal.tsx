import React from 'react';
import { motion } from 'framer-motion';
import type { ReconcileChoice, ReconcileContext } from './types';

interface ReconcileModalProps {
  context: ReconcileContext;
  choice: ReconcileChoice;
  loading: boolean;
  onChoiceChange: (choice: ReconcileChoice) => void;
  onApply: () => void;
  onClose: () => void;
}

const RECONCILE_OPTIONS: Array<{ id: ReconcileChoice; label: string }> = [
  { id: 'higher', label: 'Use higher progress (recommended)' },
  { id: 'provider', label: 'Keep provider progress and sync AniList' },
  { id: 'anilist', label: 'Use AniList progress and update local history' },
  { id: 'none', label: 'Don’t sync now' },
];

export const ReconcileModal: React.FC<ReconcileModalProps> = ({
  context,
  choice,
  loading,
  onChoiceChange,
  onApply,
  onClose,
}) => {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/80 backdrop-blur-sm" onClick={onClose} />

      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.96 }}
        className="relative w-full max-w-lg bg-[#151515] rounded-xl shadow-2xl border border-white/10 overflow-hidden"
      >
        <div className="p-6 border-b border-white/10">
          <h3 className="text-xl font-bold text-white">
            {context.swapType === 'anilist' ? 'Change AniList Link' : 'Change Provider'}
          </h3>
          <p className="text-sm text-gray-400 mt-1">
            Choose how progress should be reconciled after this mapping change.
          </p>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
              <div className="text-xs text-gray-500 font-semibold uppercase">Provider</div>
              <div className="text-lg font-bold text-white mt-1">
                {context.localProgress && context.localProgress > 0
                  ? `Ch ${context.localProgress}`
                  : '—'}
              </div>
            </div>
            <div className="rounded-lg border border-white/10 bg-black/30 p-4">
              <div className="text-xs text-gray-500 font-semibold uppercase">AniList</div>
              <div className="text-lg font-bold text-white mt-1">
                {context.remoteProgress && context.remoteProgress > 0
                  ? `Ch ${context.remoteProgress}`
                  : '—'}
              </div>
            </div>
          </div>

          <div className="space-y-2">
            {RECONCILE_OPTIONS.map((option) => (
              <button
                key={option.id}
                onClick={() => onChoiceChange(option.id)}
                className={`w-full text-left px-4 py-3 rounded-lg border transition-colors text-sm font-semibold ${
                  choice === option.id
                    ? 'border-primary bg-primary/10 text-white'
                    : 'border-white/10 bg-white/5 text-gray-300 hover:bg-white/10'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 border-t border-white/10 flex items-center justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-sm font-semibold text-gray-300 hover:text-white hover:bg-white/5"
          >
            Cancel
          </button>
          <button
            onClick={onApply}
            disabled={loading}
            className="px-5 py-2 rounded-lg text-sm font-bold bg-primary text-onPrimary hover:bg-primaryHover disabled:opacity-60"
          >
            {loading ? 'Updating...' : 'Apply Mapping'}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

export default ReconcileModal;
