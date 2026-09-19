import { Providers } from '@manverse/core';
import crypto from 'node:crypto';
import { perfMonitor } from './perf-monitor.ts';

export type Provider = (typeof Providers)[keyof typeof Providers];
export type ScraperOperation = 'search' | 'details' | 'chapters' | 'chapter' | 'image';

export type ScraperQueueLimits = {
  enabled: boolean;
  globalLimit: number;
  providerLimits: Record<Provider, number>;
};

export type ScraperQueueGlobalStatus = {
  limit: number;
  active: number;
  queued: number;
};

export type ScraperQueueProviderStatus = {
  provider: Provider;
  limit: number;
  active: number;
  queued: number;
};

export type ScraperQueueStatus = {
  updatedAt: string;
  global: ScraperQueueGlobalStatus;
  providers: ScraperQueueProviderStatus[];
};

export type ScraperQueueSnapshot = {
  limits: ScraperQueueLimits;
  defaults: ScraperQueueLimits;
  status: ScraperQueueStatus;
};

const DEFAULT_GLOBAL_LIMIT = 4;
const DEFAULT_PROVIDER_LIMITS: Record<Provider, number> = {
  [Providers.AsuraScans]: 2,
  [Providers.MangaGG]: 1,
  [Providers.MangaFire]: 1,
  [Providers.Toonily]: 2,
  [Providers.DemonicScans]: 1,
  [Providers.VortexScans]: 1,
};

const clampLimit = (value: number, fallback: number) => {
  if (!Number.isFinite(value)) return fallback;
  return Math.max(1, Math.min(Math.floor(value), 10));
};

type QueueTask<T> = {
  id: string;
  provider: Provider;
  operation: ScraperOperation;
  enqueuedAt: number;
  run: () => Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
  signal?: AbortSignal;
  abortHandler?: () => void;
  started?: boolean;
};

const isHighPriorityOperation = (operation: ScraperOperation) => operation !== 'image';

class ScraperQueue {
  private enabled = true;
  private globalLimit = DEFAULT_GLOBAL_LIMIT;
  private providerLimits = new Map<Provider, number>(Object.entries(DEFAULT_PROVIDER_LIMITS) as [Provider, number][]);
  private activeGlobal = 0;
  private activeByProvider = new Map<Provider, number>();
  private queues = new Map<Provider, QueueTask<unknown>[]>();
  private draining = false;

  getDefaults(): ScraperQueueLimits {
    return {
      enabled: true,
      globalLimit: DEFAULT_GLOBAL_LIMIT,
      providerLimits: { ...DEFAULT_PROVIDER_LIMITS },
    };
  }

  getLimits(): ScraperQueueLimits {
    return {
      enabled: this.enabled,
      globalLimit: this.globalLimit,
      providerLimits: this.getProviderLimits(),
    };
  }

  updateLimits(limits: Partial<ScraperQueueLimits>): ScraperQueueLimits {
    if (typeof limits.enabled === 'boolean') {
      this.enabled = limits.enabled;
    }
    if (typeof limits.globalLimit === 'number') {
      this.globalLimit = clampLimit(limits.globalLimit, this.globalLimit);
    }
    if (limits.providerLimits) {
      for (const [provider, limit] of Object.entries(limits.providerLimits)) {
        if (!Object.values(Providers).includes(provider as Provider)) continue;
        this.providerLimits.set(provider as Provider, clampLimit(limit, this.getProviderLimit(provider as Provider)));
      }
    }
    this.scheduleDrain();
    return this.getLimits();
  }

  status(): ScraperQueueStatus {
    const providers = Object.values(Providers).map((provider) => ({
      provider,
      limit: this.getProviderLimit(provider),
      active: this.activeByProvider.get(provider) ?? 0,
      queued: this.getQueue(provider).length,
    }));
    const queuedTotal = providers.reduce((sum, entry) => sum + entry.queued, 0);
    return {
      updatedAt: new Date().toISOString(),
      global: {
        limit: this.globalLimit,
        active: this.activeGlobal,
        queued: queuedTotal,
      },
      providers,
    };
  }

  snapshot(): ScraperQueueSnapshot {
    return {
      limits: this.getLimits(),
      defaults: this.getDefaults(),
      status: this.status(),
    };
  }

  enqueue<T>(
    provider: Provider,
    operation: ScraperOperation,
    run: () => Promise<T>,
    signal?: AbortSignal,
  ): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      if (signal?.aborted) {
        reject(new Error('Request aborted'));
        return;
      }

      const task: QueueTask<T> = {
        id: crypto.randomUUID(),
        provider,
        operation,
        enqueuedAt: Date.now(),
        run,
        resolve,
        reject,
        signal,
      };

      const abortHandler = () => {
        if (task.started) return;
        this.removeTask(task);
        reject(new Error('Request aborted'));
      };
      task.abortHandler = abortHandler;
      if (signal) {
        signal.addEventListener('abort', abortHandler, { once: true });
      }

      if (!this.enabled) {
        this.startTask(task);
        return;
      }

      this.getQueue(provider).push(task as QueueTask<unknown>);
      this.scheduleDrain();
    });
  }

  private getQueue(provider: Provider): QueueTask<unknown>[] {
    const existing = this.queues.get(provider);
    if (existing) return existing;
    const queue: QueueTask<unknown>[] = [];
    this.queues.set(provider, queue);
    return queue;
  }

  private getProviderLimit(provider: Provider): number {
    return this.providerLimits.get(provider) ?? 2;
  }

  private getProviderLimits(): Record<Provider, number> {
    const limits: Record<Provider, number> = {
      [Providers.AsuraScans]: this.getProviderLimit(Providers.AsuraScans),
      [Providers.MangaGG]: this.getProviderLimit(Providers.MangaGG),
      [Providers.MangaFire]: this.getProviderLimit(Providers.MangaFire),
      [Providers.Toonily]: this.getProviderLimit(Providers.Toonily),
      [Providers.DemonicScans]: this.getProviderLimit(Providers.DemonicScans),
      [Providers.VortexScans]: this.getProviderLimit(Providers.VortexScans),
    };
    return limits;
  }

  private removeTask<T>(task: QueueTask<T>) {
    const queue = this.getQueue(task.provider) as QueueTask<T>[];
    const index = queue.indexOf(task);
    if (index >= 0) {
      queue.splice(index, 1);
    }
  }

  private shiftNextTask(queue: QueueTask<unknown>[]): QueueTask<unknown> | undefined {
    if (queue.length === 0) return undefined;
    const prioritizedIndex = queue.findIndex((task) => isHighPriorityOperation(task.operation));
    if (prioritizedIndex <= 0) {
      return queue.shift();
    }
    const [task] = queue.splice(prioritizedIndex, 1);
    return task;
  }

  private scheduleDrain() {
    if (this.draining) return;
    this.draining = true;
    queueMicrotask(() => {
      this.draining = false;
      this.drain();
    });
  }

  private drain() {
    let progressed = true;
    const providers = Object.values(Providers);

    if (!this.enabled) {
      for (const provider of providers) {
        const queue = this.getQueue(provider);
        while (queue.length) {
          const task = this.shiftNextTask(queue);
          if (!task) break;
          if (task.signal?.aborted) {
            task.reject(new Error('Request aborted'));
            continue;
          }
          this.startTask(task);
        }
      }
      return;
    }

    while (progressed) {
      progressed = false;
      if (this.activeGlobal >= this.globalLimit) return;

      for (const provider of providers) {
        if (this.activeGlobal >= this.globalLimit) return;
        const queue = this.getQueue(provider);
        if (!queue.length) continue;
        const active = this.activeByProvider.get(provider) ?? 0;
        const limit = this.getProviderLimit(provider);
        if (active >= limit) continue;

        const task = this.shiftNextTask(queue);
        if (!task) continue;
        if (task.signal?.aborted) {
          task.reject(new Error('Request aborted'));
          continue;
        }

        this.startTask(task);
        progressed = true;
        if (this.activeGlobal >= this.globalLimit) return;
      }
    }
  }

  private startTask<T>(task: QueueTask<T>) {
    task.started = true;
    if (task.signal && task.abortHandler) {
      task.signal.removeEventListener('abort', task.abortHandler);
    }
    const queueWaitMs = Math.max(0, Date.now() - task.enqueuedAt);
    perfMonitor.record({
      category: 'queue',
      name: 'scraper.queue.wait',
      provider: task.provider,
      operation: task.operation,
      requestId: task.id,
      ok: true,
      durationMs: queueWaitMs,
    });

    this.activeGlobal += 1;
    const active = this.activeByProvider.get(task.provider) ?? 0;
    this.activeByProvider.set(task.provider, active + 1);
    const startedAt = Date.now();
    let failed = false;
    let errorMessage: string | undefined;

    Promise.resolve()
      .then(() => task.run())
      .then((value) => task.resolve(value))
      .catch((error) => {
        failed = true;
        errorMessage = error instanceof Error ? error.message : String(error);
        task.reject(error);
      })
      .finally(() => {
        perfMonitor.record({
          category: 'scraper',
          name: 'scraper.task.exec',
          provider: task.provider,
          operation: task.operation,
          requestId: task.id,
          ok: !failed,
          durationMs: Date.now() - startedAt,
          message: failed ? errorMessage : undefined,
        });
        this.activeGlobal = Math.max(0, this.activeGlobal - 1);
        const current = this.activeByProvider.get(task.provider) ?? 1;
        this.activeByProvider.set(task.provider, Math.max(0, current - 1));
        this.scheduleDrain();
      });
  }
}

export const scraperQueue = new ScraperQueue();
