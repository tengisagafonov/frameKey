import { useEffect, useState } from "react";
import { useFrameKey } from "./index";

/** True once the first state snapshot has arrived from the backend. */
export function useHydrated(): boolean {
  return useFrameKey((s) => s.hydrated);
}

/**
 * Re-renders on an interval while something is generating.
 *
 * The value returned is just a clock; progress itself is always derived from
 * the job's start time, so this only decides how often the screen repaints.
 */
export function useClock(active: boolean, intervalMs = 400): number {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(id);
  }, [active, intervalMs]);

  return now;
}

/**
 * Keeps the local snapshot in step with the server: refetches on focus, and
 * polls while a run is in flight so its completion lands as it happens.
 * The server settles finished runs on every read.
 */
export function useJobReconciler(): void {
  const reconcile = useFrameKey((s) => s.reconcileJobs);
  const generating = useFrameKey((s) => s.jobs.some((j) => !j.settledAt));

  useEffect(() => {
    reconcile();
    window.addEventListener("focus", reconcile);
    return () => window.removeEventListener("focus", reconcile);
  }, [reconcile]);

  useEffect(() => {
    if (!generating) return;
    const id = window.setInterval(reconcile, 1000);
    return () => window.clearInterval(id);
  }, [generating, reconcile]);
}
