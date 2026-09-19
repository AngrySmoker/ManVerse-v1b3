import { useEffect, useState } from 'react';
import { api } from './api';
import type { ScraperLogHealth, ScraperQueueSnapshot } from '../types';

type ScraperStatusState = {
  health: ScraperLogHealth | null;
  queue: ScraperQueueSnapshot | null;
};

export const useScraperStatus = (enabled: boolean, intervalMs = 15000): ScraperStatusState => {
  const [health, setHealth] = useState<ScraperLogHealth | null>(null);
  const [queue, setQueue] = useState<ScraperQueueSnapshot | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const load = async () => {
      try {
        const [healthData, queueData] = await Promise.all([
          api.getScraperHealth(),
          api.getScraperQueueSnapshot(),
        ]);
        if (cancelled) return;
        setHealth(healthData);
        setQueue(queueData);
      } catch {
        if (cancelled) return;
      }
    };

    load();
    const timer = window.setInterval(load, intervalMs);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [enabled, intervalMs]);

  return { health, queue };
};
