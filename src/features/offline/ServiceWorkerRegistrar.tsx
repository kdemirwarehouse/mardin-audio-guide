"use client";

// Registers the service worker, hands it audio to keep, and keeps saved places fresh (T18, ADR-022). Renders nothing.
// Production only: in `next dev` a worker would keep serving old files and hide the changes being made.
import { useEffect } from "react";
import { SW_SCOPE, SW_URL, type WorkerMessage } from "@/lib/offline/config";
import { prefersSavedData, refreshIfDue } from "@/lib/offline/store";
import { isBlobAudioUrl } from "@/lib/tts/blob-url";

function tellWorker(message: WorkerMessage): void {
  const send = (worker: ServiceWorker | null | undefined): void => worker?.postMessage(message);
  if (navigator.serviceWorker.controller) {
    send(navigator.serviceWorker.controller);
    return;
  }
  // The very first visit: the worker is installed but does not control this page yet.
  void navigator.serviceWorker.ready.then((registration) => send(registration.active));
}

/** Runs `task` when the browser has a quiet moment, so it never competes with the page's own loading. */
function whenIdle(task: () => void): () => void {
  if ("requestIdleCallback" in window) {
    const id = window.requestIdleCallback(task, { timeout: 10_000 });
    return () => window.cancelIdleCallback(id);
  }
  const id = setTimeout(task, 3000);
  return () => clearTimeout(id);
}

export function ServiceWorkerRegistrar(): null {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;

    // `updateViaCache: "none"`: the worker file is always checked against the server, never the HTTP cache.
    navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE, updateViaCache: "none" }).catch((error: unknown) => {
      console.warn("[offline] service worker registration failed", error);
    });

    // "Download on play": the first time a visitor starts a recording, the worker fetches the whole file for next time.
    // `play` does not bubble, so it is caught in the capture phase. Data Saver: the visitor decides (the save button).
    const onPlay = (event: Event): void => {
      if (prefersSavedData()) return;
      const target = event.target;
      if (!(target instanceof HTMLAudioElement)) return;
      const url = target.currentSrc || target.src;
      if (isBlobAudioUrl(url)) tellWorker({ type: "cache-audio", url });
    };
    document.addEventListener("play", onPlay, true);

    // Saved places are compared with the server when a page opens (at most every 6 hours) and when a new worker takes over.
    const cancelIdle = whenIdle(() => void refreshIfDue().catch(() => null));
    const onControllerChange = (): void => void refreshIfDue({ force: true }).catch(() => null);
    navigator.serviceWorker.addEventListener("controllerchange", onControllerChange);

    return () => {
      document.removeEventListener("play", onPlay, true);
      navigator.serviceWorker.removeEventListener("controllerchange", onControllerChange);
      cancelIdle();
    };
  }, []);

  return null;
}
