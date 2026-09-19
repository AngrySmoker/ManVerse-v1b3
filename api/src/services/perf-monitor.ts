import { randomUUID } from 'node:crypto';
import { Providers, type ProviderType } from '@manverse/core';
import type { ScraperOperation } from './scraper-queue.ts';

export type PerfEventCategory = 'http' | 'queue' | 'scraper';

export type PerfEvent = {
  id: string;
  timestamp: number;
  category: PerfEventCategory;
  name: string;
  method?: string;
  path?: string;
  requestId?: string;
  provider?: ProviderType;
  operation?: ScraperOperation;
  ok: boolean;
  statusCode?: number;
  durationMs: number;
  errorCode?: string;
  message?: string;
};

export type PerfSummaryBucket = {
  key: string;
  category: PerfEventCategory;
  count: number;
  errors: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  lastAt: string;
};

export type PerfSummary = {
  updatedAt: string;
  windowMs: number;
  total: number;
  buckets: PerfSummaryBucket[];
};

const MAX_EVENTS = 4000;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;

const redactMessage = (value?: string) => {
  if (!value) return value;
  return value
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer REDACTED')
    .replace(/(access_token|token|authorization|client_secret|client_id)=([^\s&]+)/gi, '$1=REDACTED')
    .replace(/(https?:\/\/[^\s?]+)\?[^\s]+/gi, '$1?[redacted]');
};

const parseErrorCode = (statusCode?: number, explicitCode?: string) => {
  if (explicitCode) return explicitCode;
  if (typeof statusCode === 'number' && statusCode >= 400) {
    return `HTTP_${statusCode}`;
  }
  return undefined;
};

const percentile = (values: number[], ratio: number) => {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil(sorted.length * ratio) - 1));
  return sorted[index] ?? 0;
};

export class PerfMonitor {
  private events: PerfEvent[] = [];

  record(input: Omit<PerfEvent, 'id' | 'timestamp' | 'errorCode' | 'message'> & {
    errorCode?: string;
    message?: string;
  }): PerfEvent {
    const event: PerfEvent = {
      id: randomUUID(),
      timestamp: Date.now(),
      ...input,
      errorCode: parseErrorCode(input.statusCode, input.errorCode),
      message: redactMessage(input.message),
      durationMs: Number.isFinite(input.durationMs) ? Math.max(0, Math.round(input.durationMs)) : 0,
    };
    this.events.push(event);
    if (this.events.length > MAX_EVENTS) {
      this.events.shift();
    }
    return event;
  }

  list(options?: {
    limit?: number;
    category?: PerfEventCategory;
    provider?: ProviderType;
    operation?: ScraperOperation;
    windowMs?: number;
  }): PerfEvent[] {
    const limit = Math.max(1, Math.min(options?.limit ?? 200, 1000));
    const windowMs = Math.max(1_000, options?.windowMs ?? DEFAULT_WINDOW_MS);
    const cutoff = Date.now() - windowMs;

    return this.events
      .filter((event) => event.timestamp >= cutoff)
      .filter((event) => (options?.category ? event.category === options.category : true))
      .filter((event) => (options?.provider ? event.provider === options.provider : true))
      .filter((event) => (options?.operation ? event.operation === options.operation : true))
      .slice(-limit)
      .reverse();
  }

  summary(windowMs = DEFAULT_WINDOW_MS): PerfSummary {
    const safeWindowMs = Math.max(1_000, windowMs);
    const cutoff = Date.now() - safeWindowMs;
    const scoped = this.events.filter((event) => event.timestamp >= cutoff);

    const grouped = new Map<
      string,
      {
        category: PerfEventCategory;
        durations: number[];
        count: number;
        errors: number;
        maxMs: number;
        lastAt: number;
      }
    >();

    for (const event of scoped) {
      const key = this.bucketKey(event);
      const entry = grouped.get(key) ?? {
        category: event.category,
        durations: [],
        count: 0,
        errors: 0,
        maxMs: 0,
        lastAt: 0,
      };
      entry.count += 1;
      entry.errors += event.ok ? 0 : 1;
      entry.durations.push(event.durationMs);
      entry.maxMs = Math.max(entry.maxMs, event.durationMs);
      entry.lastAt = Math.max(entry.lastAt, event.timestamp);
      grouped.set(key, entry);
    }

    const buckets: PerfSummaryBucket[] = Array.from(grouped.entries())
      .map(([key, entry]) => {
        const sum = entry.durations.reduce((acc, value) => acc + value, 0);
        return {
          key,
          category: entry.category,
          count: entry.count,
          errors: entry.errors,
          avgMs: entry.count ? Math.round(sum / entry.count) : 0,
          p50Ms: percentile(entry.durations, 0.5),
          p95Ms: percentile(entry.durations, 0.95),
          p99Ms: percentile(entry.durations, 0.99),
          maxMs: entry.maxMs,
          lastAt: new Date(entry.lastAt).toISOString(),
        };
      })
      .sort((a, b) => b.count - a.count || b.p95Ms - a.p95Ms);

    return {
      updatedAt: new Date().toISOString(),
      windowMs: safeWindowMs,
      total: scoped.length,
      buckets,
    };
  }

  clear(): number {
    const count = this.events.length;
    this.events = [];
    return count;
  }

  private bucketKey(event: PerfEvent): string {
    if (event.category === 'http') {
      return `${event.method || 'GET'} ${event.path || event.name}`;
    }
    if (event.category === 'queue' || event.category === 'scraper') {
      const provider = event.provider && Object.values(Providers).includes(event.provider)
        ? event.provider
        : 'unknown';
      const operation = event.operation || 'unknown';
      return `${event.name}:${provider}:${operation}`;
    }
    return event.name;
  }
}

export const perfMonitor = new PerfMonitor();
