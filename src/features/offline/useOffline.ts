"use client";

// State hooks shared by the "save offline" screens (T18): is it supported, are we online, which places are saved on
// this device, and the progress of downloads in flight.
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { ManifestEntry, SavedRecord } from "@/lib/offline/config";
import { placeKey } from "@/lib/offline/freshness";
import { toPercent } from "@/lib/offline/format";
import { isOfflineSupported, listSaved, OfflineError, savePlace, subscribe, type OfflineErrorCode } from "@/lib/offline/store";

const never = (): (() => void) => () => undefined;

/** False on the server and in browsers without the Cache API or service workers (the screens then render nothing). */
export function useOfflineSupported(): boolean {
  return useSyncExternalStore(never, isOfflineSupported, () => false);
}

function subscribeOnline(callback: () => void): () => void {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

/** `navigator.onLine`; true on the server so the first render never claims "offline". */
export function useOnline(): boolean {
  return useSyncExternalStore(subscribeOnline, () => navigator.onLine, () => true);
}

/** The places saved on this device; `null` while loading. Updates when this tab or another saves or removes one. */
export function useSavedPlaces(): SavedRecord[] | null {
  const supported = useOfflineSupported();
  const [saved, setSaved] = useState<SavedRecord[] | null>(null);

  useEffect(() => {
    if (!supported) return;
    let current = true;
    const load = (): void => {
      void listSaved().then((records) => {
        if (current) setSaved(records);
      });
    };
    load();
    const unsubscribe = subscribe(load);
    return () => {
      current = false;
      unsubscribe();
    };
  }, [supported]);

  return saved;
}

export type SaveJob = { status: "saving"; fraction: number } | { status: "error"; code: OfflineErrorCode };

export interface SaveJobs {
  /** By `placeKey(locale, slug)`. A place with no entry is idle (or finished: see `useSavedPlaces`). */
  jobs: Readonly<Record<string, SaveJob>>;
  /** True while any download of this hook is running. */
  busy: boolean;
  /** Saves the places one after the other (one connection at a time, simple and kind to a weak network). */
  run: (entries: readonly ManifestEntry[]) => Promise<void>;
  /** Stops the running download; what it had added is deleted. Places not started yet are skipped. */
  cancel: () => void;
  dismiss: (key: string) => void;
}

function without<T>(record: Readonly<Record<string, T>>, key: string): Record<string, T> {
  const copy = { ...record };
  delete copy[key];
  return copy;
}

export function useSaveJobs(): SaveJobs {
  const [jobs, setJobs] = useState<Record<string, SaveJob>>({});
  const [busy, setBusy] = useState(false);
  const controller = useRef<AbortController | null>(null);

  // Leaving the page stops the download (and removes what it added) instead of leaving a half-saved place.
  useEffect(() => () => controller.current?.abort(), []);

  const run = useCallback(async (entries: readonly ManifestEntry[]): Promise<void> => {
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    for (const entry of entries) {
      const key = placeKey(entry.locale, entry.slug);
      setJobs((previous) => ({ ...previous, [key]: { status: "saving", fraction: 0 } }));
      try {
        await savePlace(entry, {
          signal: abort.signal,
          onProgress: (fraction) =>
            setJobs((previous) => {
              const job = previous[key];
              // The browser reports progress many times a second; the screen only needs whole percents.
              if (job?.status === "saving" && toPercent(job.fraction) === toPercent(fraction)) return previous;
              return { ...previous, [key]: { status: "saving", fraction } };
            }),
        });
        setJobs((previous) => without(previous, key));
      } catch (error) {
        const code: OfflineErrorCode = error instanceof OfflineError ? error.code : "network";
        setJobs((previous) => (code === "aborted" ? without(previous, key) : { ...previous, [key]: { status: "error", code } }));
        if (code === "aborted") break;
      }
    }
    controller.current = null;
    setBusy(false);
  }, []);

  const cancel = useCallback(() => controller.current?.abort(), []);
  const dismiss = useCallback((key: string) => setJobs((previous) => without(previous, key)), []);

  return { jobs, busy, run, cancel, dismiss };
}
