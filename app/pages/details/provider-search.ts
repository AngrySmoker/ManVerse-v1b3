import { type Series, type SeriesDetails } from '../../types';
import { providerBaseUrl, Providers, type ProviderType } from '../../lib/providers';

const normalizeMatchText = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

export const normalizeSearchKey = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim() || value.toLowerCase().trim();

const scoreSearchTerm = (value: string) => {
  const cleaned = value.trim();
  if (!cleaned) return 0;
  const ascii = cleaned.replace(/[^a-z0-9]/gi, '');
  const asciiRatio = ascii.length / cleaned.length;
  const length = cleaned.length;
  let lengthScore = 0.2;
  if (length >= 6 && length <= 40) {
    lengthScore = 1;
  } else if (length < 6) {
    lengthScore = Math.max(0.2, length / 6);
  } else if (length > 40) {
    lengthScore = Math.max(0.2, 40 / length);
  }
  const digitBoost = /\d/.test(cleaned) ? 0.05 : 0;
  return asciiRatio * 0.6 + lengthScore * 0.35 + digitBoost;
};

export const scoreTitleMatch = (title: string, terms: string[]) => {
  const candidate = normalizeMatchText(title);
  if (!candidate) return 0;

  let best = 0;
  for (const term of terms) {
    const normalized = normalizeMatchText(term);
    if (!normalized) continue;

    if (candidate === normalized) {
      best = Math.max(best, 1);
      continue;
    }

    if (candidate.includes(normalized) || normalized.includes(candidate)) {
      best = Math.max(best, 0.9);
      continue;
    }

    const candidateTokens = candidate.split(' ');
    const termTokens = normalized.split(' ');
    const overlap = candidateTokens.filter((token) => termTokens.includes(token)).length;
    const overlapRatio = overlap / Math.max(candidateTokens.length, termTokens.length);
    const prefixBoost =
      candidate.startsWith(normalized) || normalized.startsWith(candidate) ? 0.08 : 0;
    const score = Math.min(0.88, 0.5 + overlapRatio * 0.35 + prefixBoost);
    best = Math.max(best, score);
  }

  return best;
};

export const rankProviderResults = (results: Series[], terms: string[]) => {
  if (!results.length || terms.length === 0) return results;

  return [...results]
    .map((series) => {
      const baseScore = scoreTitleMatch(series.title, terms);
      const trustBoost = series.source === Providers.AsuraScans ? 0.08 : 0;
      return { series, score: baseScore + trustBoost };
    })
    .sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return a.series.title.localeCompare(b.series.title);
    })
    .map((entry) => entry.series);
};

const expandSynonymTerms = (value: string) => {
  const trimmed = value.trim();
  if (!trimmed) return [];
  const variants = new Set<string>([trimmed]);
  const decomma = trimmed.replace(/[,:]/g, ' ').replace(/\s+/g, ' ').trim();
  if (decomma && decomma !== trimmed) {
    variants.add(decomma);
  }
  return Array.from(variants);
};

export const buildProviderSearchTerms = (details?: SeriesDetails | null) => {
  if (!details) return [];
  const candidates = new Map<string, { term: string; score: number }>();

  const push = (term: string | undefined | null, base: number) => {
    if (!term) return;
    const cleaned = term.trim();
    if (cleaned.length < 3) return;

    const key = normalizeSearchKey(cleaned);
    const score = base + scoreSearchTerm(cleaned);
    const existing = candidates.get(key);
    if (!existing || score > existing.score) {
      candidates.set(key, { term: cleaned, score });
    }
  };

  push(details.titles?.english, 3.2);
  push(details.title, 3.0);
  push(details.titles?.romaji, 2.6);
  push(details.titles?.native, 1.6);
  (details.synonyms ?? []).forEach((synonym) => {
    expandSynonymTerms(synonym).forEach((term) => push(term, 3.4));
  });

  return Array.from(candidates.values())
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.term)
    .slice(0, 8);
};

export const normalizeProviderInput = (provider: ProviderType, input: string) => {
  const trimmed = input.trim();
  if (!trimmed) return '';

  if (/^https?:\/\//i.test(trimmed)) {
    if (provider === Providers.MangaFire) {
      try {
        const url = new URL(trimmed);
        if (url.hostname.endsWith('mangafire.to') && url.pathname.startsWith('/read/')) {
          const parts = url.pathname.split('/').filter(Boolean);
          if (parts[1]) {
            return `${url.origin}/manga/${parts[1]}`;
          }
        }
      } catch {
        // Ignore parse errors and return trimmed input.
      }
    }
    return trimmed;
  }

  const baseUrl = providerBaseUrl(provider).replace(/\/+$/, '');
  if (!baseUrl) return trimmed;

  const baseHost = baseUrl.replace(/^https?:\/\//i, '');
  const cleaned = trimmed.replace(/^\/+/, '');
  const seriesPath =
    provider === Providers.Toonily
      ? 'serie'
      : provider === Providers.MangaGG
        ? 'comic'
        : provider === Providers.MangaFire
          ? 'manga'
                : provider === Providers.DemonicScans || provider === Providers.VortexScans
            ? 'manga'
            : 'series';

  if (cleaned.startsWith('series/') || cleaned.startsWith('serie/')) {
    return `${baseUrl}/${cleaned}`;
  }
  if (cleaned.startsWith('comic/')) {
    return `${baseUrl}/${cleaned}`;
  }
  if (cleaned.startsWith('manga/')) {
    return `${baseUrl}/${cleaned}`;
  }
  if (baseHost && cleaned.startsWith(`${baseHost}/`)) {
    return `https://${cleaned}`;
  }
  if (baseHost && cleaned.startsWith(`www.${baseHost}/`)) {
    return `https://${cleaned}`;
  }
  if (
    provider === Providers.MangaGG &&
    (cleaned.startsWith('mangagg.me/') || cleaned.startsWith('www.mangagg.me/'))
  ) {
    return `https://${cleaned}`;
  }
  if (
    provider === Providers.MangaFire &&
    (cleaned.startsWith('mangafire.to/') || cleaned.startsWith('www.mangafire.to/'))
  ) {
    return `https://${cleaned}`;
  }
  if (provider === Providers.MangaFire && cleaned.startsWith('read/')) {
    const parts = cleaned.split('/').filter(Boolean);
    if (parts[1]) {
      return `${baseUrl}/manga/${parts[1]}`;
    }
  }

  return `${baseUrl}/${seriesPath}/${cleaned}`;
};
