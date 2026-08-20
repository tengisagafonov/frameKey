"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useFrameKey } from "./index";

function subscribeToHydration(onChange: () => void): () => void {
  // On the server zustand skips the persist middleware entirely, so there is
  // nothing to subscribe to.
  return useFrameKey.persist?.onFinishHydration(onChange) ?? (() => {});
}

/**
 * True once the persisted store has been read from localStorage.
 *
 * The server snapshot is always false, so the first client paint matches the
 * markup the server produced; the client snapshot reports the real state and
 * the subscription re-renders when hydration finishes.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribeToHydration,
    () => useFrameKey.persist?.hasHydrated() ?? true,
    () => false,
  );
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
 * Settles finished runs on mount and then periodically, so a campaign that
 * completed while the user was on another screen lands as soon as they return.
 */
export function useJobReconciler(): void {
  const reconcile = useFrameKey((s) => s.reconcileJobs);
  const hydrated = useHydrated();

  useEffect(() => {
    if (!hydrated) return;
    reconcile();
    const id = window.setInterval(reconcile, 1000);
    return () => window.clearInterval(id);
  }, [hydrated, reconcile]);
}
