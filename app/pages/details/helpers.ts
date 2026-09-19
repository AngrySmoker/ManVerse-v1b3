import {
  Providers,
  providerLabel,
  providerOptions,
  experimentalProviderOptions,
  type ProviderType,
} from '../../lib/providers';

export const PROVIDERS = providerOptions.map((provider) => ({
  id: provider.id,
  name: providerLabel(provider.id),
  enabled: true,
}));

export const EXPERIMENTAL_PROVIDERS = experimentalProviderOptions.map((provider) => ({
  id: provider.id,
  name: providerLabel(provider.id),
  enabled: true,
}));

export const DEFAULT_PROVIDER = providerOptions[0]?.id ?? Providers.AsuraScans;

export const STATUS_LABELS: Record<string, string> = {
  CURRENT: 'Reading',
  PLANNING: 'Planning',
  COMPLETED: 'Completed',
  DROPPED: 'Dropped',
  PAUSED: 'Paused',
  REPEATING: 'Rereading',
};

export const detectProviderFromSeriesId = (seriesId: string): ProviderType | null => {
  const lower = seriesId.toLowerCase();
  if (lower.includes('toonily.com')) return Providers.Toonily;
  if (lower.includes('mangagg.com') || lower.includes('mangagg.me')) return Providers.MangaGG;
  if (lower.includes('mangafire.to')) return Providers.MangaFire;
  if (lower.includes('asurascans.com') || lower.includes('asuracomic.net')) return Providers.AsuraScans;
  if (lower.includes('demonicscans.org')) return Providers.DemonicScans;
  if (lower.includes('vortexscans.org')) return Providers.VortexScans;
  return null;
};

export const formatTimeAgo = (timestamp?: number) => {
  if (!timestamp) return '';
  const seconds = Math.floor(Date.now() / 1000) - Math.floor(timestamp / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks}w ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months}mo ago`;
  const years = Math.floor(months / 12);
  return `${years}y ago`;
};

export const formatEnumLabel = (value?: string | null) => {
  if (!value) return 'Unknown';
  return value
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (match) => match.toUpperCase());
};

export const formatCountryLabel = (code?: string | null) => {
  if (!code) return '';
  const map: Record<string, string> = {
    JP: 'Japan',
    KR: 'South Korea',
    CN: 'China',
    TW: 'Taiwan',
    US: 'United States',
  };
  return map[code] ?? code;
};

type FuzzyDate = {
  year?: number | null;
  month?: number | null;
  day?: number | null;
};

export const formatFuzzyDate = (date?: FuzzyDate | null) => {
  if (!date || !date.year) return 'N/A';
  const month = date.month ? `${date.month}`.padStart(2, '0') : null;
  const day = date.day ? `${date.day}`.padStart(2, '0') : null;
  if (month && day) return `${date.year}-${month}-${day}`;
  if (month) return `${date.year}-${month}`;
  return `${date.year}`;
};

export const formatNumber = (value?: number | null) => {
  if (value === null || value === undefined) return 'N/A';
  return value.toLocaleString();
};

export const parseAniListId = (input: string) => {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (/^\d+$/.test(trimmed)) return trimmed;
  const match = trimmed.match(/anilist\.co\/manga\/(\d+)/i);
  if (match?.[1]) return match[1];
  return null;
};
