import type { ProviderType } from './providers';
import type { ScraperLogHealth, ScraperQueueSnapshot } from '../types';
import { getProviderErrorInfo, type ProviderErrorInfo } from './provider-status';

export type ProviderHealthStatus =
  | 'stable'
  | 'busy'
  | 'degraded'
  | 'blocked'
  | 'rate_limited'
  | 'unknown';

export type ProviderHealthSummary = {
  status: ProviderHealthStatus;
  detail: string;
  error?: ProviderErrorInfo;
};

const RECENT_ERROR_MINUTES = 12;
const DEGRADED_FAILURE_RATE = 0.35;
const MIN_SAMPLES = 4;
const SLOW_AVG_MS = 6000;

const isRecent = (timestamp?: string, minutes = RECENT_ERROR_MINUTES) => {
  if (!timestamp) return false;
  const parsed = Date.parse(timestamp);
  if (Number.isNaN(parsed)) return false;
  return Date.now() - parsed < minutes * 60 * 1000;
};

export const deriveProviderHealth = (
  provider: ProviderType,
  health: ScraperLogHealth | null,
  queue: ScraperQueueSnapshot | null,
): ProviderHealthSummary => {
  const entry = health?.providers.find((item) => item.provider === provider);
  const queueEntry = queue?.status.providers.find((item) => item.provider === provider);
  const total = entry?.total ?? 0;
  const failed = entry?.failed ?? 0;
  const avgDuration = entry?.avgDurationMs ?? 0;
  const lastError = entry?.lastError;
  const recentError = isRecent(lastError?.at);
  const errorInfo = lastError
    ? getProviderErrorInfo({ message: lastError.message, code: lastError.code })
    : undefined;

  const failureRate = total > 0 ? failed / total : 0;
  const highFailureRate = total >= MIN_SAMPLES && failureRate >= DEGRADED_FAILURE_RATE;
  const slowResponses = total >= MIN_SAMPLES && avgDuration >= SLOW_AVG_MS;
  const queueEnabled = queue?.limits.enabled ?? false;
  const providerBusy =
    queueEnabled &&
    queueEntry &&
    (queueEntry.active >= queueEntry.limit || queueEntry.queued > 0);

  if (recentError && errorInfo?.tone === 'blocked') {
    return { status: 'blocked', detail: 'Access blocked recently.', error: errorInfo };
  }
  if (recentError && errorInfo?.tone === 'rate') {
    return { status: 'rate_limited', detail: 'Requests are being throttled.', error: errorInfo };
  }
  if (recentError) {
    return {
      status: 'degraded',
      detail: errorInfo?.tone === 'timeout' ? 'Recent timeouts detected.' : 'Recent errors detected.',
      error: errorInfo,
    };
  }
  if (highFailureRate) {
    return { status: 'degraded', detail: `Errors ${failed}/${total}.`, error: errorInfo };
  }
  if (slowResponses) {
    return {
      status: 'degraded',
      detail: `Slow responses (~${Math.round(avgDuration)}ms).`,
      error: errorInfo,
    };
  }
  if (providerBusy) {
    return {
      status: 'busy',
      detail: `Queue: ${queueEntry?.active ?? 0} active, ${queueEntry?.queued ?? 0} waiting.`,
    };
  }
  if (total > 0) {
    return {
      status: 'stable',
      detail: avgDuration
        ? `${Math.max(total - failed, 0)}/${total} OK · Avg ${Math.round(avgDuration)}ms.`
        : `${Math.max(total - failed, 0)}/${total} OK.`,
    };
  }
  return { status: 'unknown', detail: 'Collecting data.' };
};
