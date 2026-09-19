export type ProviderSearchStatus = 'pending' | 'success' | 'failed';

export type ProviderErrorTone = 'rate' | 'blocked' | 'timeout' | 'busy' | 'error';

export type ProviderErrorInfo = {
  label: string;
  message: string;
  tone: ProviderErrorTone;
};

type NormalizedError = {
  status?: number;
  code?: string;
  message?: string;
};

const RATE_LIMIT_PATTERNS = [/rate limit/i, /too many/i, /429/];
const BLOCK_PATTERNS = [/access block/i, /blocked/i, /forbidden/i, /captcha/i, /cloudflare/i];
const TIMEOUT_PATTERNS = [/timeout/i, /timed out/i, /networkerror/i];
const BUSY_PATTERNS = [/busy/i, /queue/i, /capacity/i, /concurrent/i];

const toNormalizedError = (error: unknown): NormalizedError => {
  if (!error || typeof error !== 'object') {
    return {};
  }
  const err = error as { status?: number; code?: string; message?: string };
  return {
    status: err.status,
    code: err.code,
    message: err.message,
  };
};

const matchesPattern = (value: string, patterns: RegExp[]) =>
  patterns.some((pattern) => pattern.test(value));

export const getProviderErrorInfo = (error: unknown): ProviderErrorInfo => {
  const normalized = toNormalizedError(error);
  const status = normalized.status;
  const code = normalized.code;
  const message = normalized.message ?? 'Provider request failed';
  const combined = `${code ?? ''} ${message}`.toLowerCase();

  if (status === 429 || code === 'HTTP_429' || matchesPattern(combined, RATE_LIMIT_PATTERNS)) {
    return {
      label: 'Rate limited',
      message: 'Provider is throttling requests. Pause for a bit and retry.',
      tone: 'rate',
    };
  }

  if (status === 403 || code === 'HTTP_403' || matchesPattern(combined, BLOCK_PATTERNS)) {
    return {
      label: 'Blocked',
      message: 'Provider blocked this request. Try again later.',
      tone: 'blocked',
    };
  }

  if (status === 503 || matchesPattern(combined, BUSY_PATTERNS)) {
    return {
      label: 'Provider busy',
      message: 'Provider is busy right now. Wait a moment and retry.',
      tone: 'busy',
    };
  }

  if (status === 504 || matchesPattern(combined, TIMEOUT_PATTERNS)) {
    return {
      label: 'Timeout',
      message: 'Provider timed out. Try again.',
      tone: 'timeout',
    };
  }

  if (status && status >= 500) {
    return {
      label: 'Provider error',
      message: 'Provider is having trouble. Try again shortly.',
      tone: 'error',
    };
  }

  return {
    label: 'Failed',
    message: 'Provider failed to respond. Try again.',
    tone: 'error',
  };
};

export type ProviderStatusTone = 'ok' | 'pending' | 'warning' | 'failed';

export const getProviderStatusMeta = (
  status: ProviderSearchStatus,
  error?: ProviderErrorInfo,
): { label: string; tone: ProviderStatusTone } => {
  if (status === 'pending') {
    return { label: 'Searching', tone: 'pending' };
  }
  if (status === 'success') {
    return { label: 'OK', tone: 'ok' };
  }
  if (error?.tone === 'rate' || error?.tone === 'timeout' || error?.tone === 'busy') {
    return { label: error.label, tone: 'warning' };
  }
  return { label: error?.label ?? 'Failed', tone: 'failed' };
};
