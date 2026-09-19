import React from 'react';
import type { ProviderType } from '../lib/providers';
import {
  getProviderStatusMeta,
  type ProviderSearchStatus,
  type ProviderErrorInfo,
} from '../lib/provider-status';

type ProviderStatusItem = {
  id: ProviderType;
  label: string;
  status: ProviderSearchStatus;
  error?: ProviderErrorInfo;
};

type ProviderStatusPillsProps = {
  items: ProviderStatusItem[];
  className?: string;
};

const toneStyles: Record<string, string> = {
  ok: 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30',
  pending: 'bg-white/5 text-gray-300 border-white/10',
  warning: 'bg-amber-500/10 text-amber-300 border-amber-500/30',
  failed: 'bg-red-500/10 text-red-300 border-red-500/30',
};

const ProviderStatusPills: React.FC<ProviderStatusPillsProps> = ({ items, className }) => {
  if (!items.length) return null;

  return (
    <div className={`flex flex-wrap gap-3 ${className ?? ''}`}>
      {items.map((item) => {
        const meta = getProviderStatusMeta(item.status, item.error);
        const showSpinner = item.status === 'pending';
        return (
          <span
            key={item.id}
            className={`flex items-center gap-2.5 rounded-full px-4 py-2 text-xs sm:text-sm font-semibold border ${
              toneStyles[meta.tone] ?? toneStyles.failed
            }`}
          >
            {showSpinner && (
              <span className="inline-flex h-4 w-4 animate-spin rounded-full border border-current/40 border-t-transparent" />
            )}
            <span className="whitespace-nowrap">{item.label}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider">
              {meta.label}
            </span>
          </span>
        );
      })}
    </div>
  );
};

export default ProviderStatusPills;
