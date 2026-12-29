import { useEffect } from 'react';

/** Repeats `work` while `active`, waiting for each run to finish first. */
export function usePolling(work, intervalMs, active) {
  useEffect(() => {
    if (!active) return undefined;
    let timer;
    let stopped = false;
    const next = () => {
      timer = setTimeout(async () => {
        await work();
        if (!stopped) next();
      }, intervalMs);
    };
    next();
    return () => { stopped = true; clearTimeout(timer); };
  }, [work, intervalMs, active]);
}
