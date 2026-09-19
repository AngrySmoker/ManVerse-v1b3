import { useCallback, useEffect, useRef, useState } from 'react';
import { api, type DownloadJob } from '../../lib/api';

export interface DownloadProgressEntry {
  status: DownloadJob['status'];
  total: number;
  current: number;
  percent: number;
  chapterNumber: string;
}

export interface UseDownloadProgressResult {
  progressByChapterId: Record<string, DownloadProgressEntry>;
  activeJobs: DownloadJob[];
  activeCount: number;
  refresh: () => void;
}

const ACTIVE_POLL_INTERVAL_MS = 2000;
const RETRY_POLL_INTERVAL_MS = 6000;

function isActiveJob(job: DownloadJob): boolean {
  return job.status === 'queued' || job.status === 'downloading';
}

/**
 * Download jobs are keyed by chapter id when the caller supplied one, which lets
 * the UI map a running job straight onto the chapter row that queued it.
 */
function jobKey(job: DownloadJob): string {
  return job.chapterId ?? job.chapterUrl ?? `job:${job.id}`;
}

function toProgressEntry(job: DownloadJob): DownloadProgressEntry {
  const total = job.progress?.total ?? 0;
  const current = job.progress?.current ?? 0;
  const percent = total > 0 ? Math.max(0, Math.min(100, Math.round((current / total) * 100))) : 0;
  return {
    status: job.status,
    total,
    current,
    percent,
    chapterNumber: job.chapterNumber,
  };
}

/**
 * Polls the download queue while jobs are in flight so the UI can render live
 * progress. Polling stops as soon as nothing is queued/downloading, and can be
 * restarted on demand via `refresh()` (used right after queueing a chapter) or
 * when the window regains focus.
 */
export function useDownloadProgress(options?: {
  enabled?: boolean;
  onChapterCompleted?: (job: DownloadJob) => void;
}): UseDownloadProgressResult {
  const enabled = options?.enabled ?? true;
  const onCompletedRef = useRef(options?.onChapterCompleted);
  const completedJobIdsRef = useRef<Set<string>>(new Set());
  const [jobs, setJobs] = useState<DownloadJob[]>([]);
  const [progressByChapterId, setProgressByChapterId] = useState<
    Record<string, DownloadProgressEntry>
  >({});
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    onCompletedRef.current = options?.onChapterCompleted;
  }, [options?.onChapterCompleted]);

  const refresh = useCallback(() => {
    setGeneration((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const applyJobs = (list: DownloadJob[]) => {
      setJobs(list);

      const next: Record<string, DownloadProgressEntry> = {};
      list.forEach((job) => {
        next[jobKey(job)] = toProgressEntry(job);
      });
      setProgressByChapterId(next);

      list.forEach((job) => {
        if (job.status === 'completed' && !completedJobIdsRef.current.has(job.id)) {
          completedJobIdsRef.current.add(job.id);
          onCompletedRef.current?.(job);
        }
      });
    };

    const schedule = (delay: number) => {
      if (cancelled) return;
      timer = setTimeout(() => {
        void poll();
      }, delay);
    };

    const poll = async () => {
      try {
        const list = await api.listDownloads();
        if (cancelled) return;
        applyJobs(list);
        if (list.some(isActiveJob)) {
          schedule(ACTIVE_POLL_INTERVAL_MS);
        }
      } catch {
        schedule(RETRY_POLL_INTERVAL_MS);
      }
    };

    void poll();
    const onFocus = () => {
      void poll();
    };
    window.addEventListener('focus', onFocus);

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [enabled, generation]);

  const activeJobs = jobs.filter(isActiveJob);

  return {
    progressByChapterId,
    activeJobs,
    activeCount: activeJobs.length,
    refresh,
  };
}

export default useDownloadProgress;
