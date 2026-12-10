// Names, limits and message shapes shared by the offline service worker and the pages (T18, ADR-022).
// No imports from Node or React: this file is bundled into public/sw.js.

/** Every cache this app owns starts with this; a new worker deletes the ones it does not list (ADR-022 §4). */
export const CACHE_PREFIX = "mag-";

/**
 * The cache names carry a SCHEMA version, not the deploy id: a deploy must not delete a route the visitor saved.
 * Bump the number only when the layout of what is stored changes; the old caches are then removed on activation.
 */
export const CACHE_STATIC = "mag-static-v1";
export const CACHE_PAGES = "mag-pages-v1";
export const CACHE_AUDIO = "mag-audio-v1";
export const CACHE_SAVED = "mag-saved-v1";
export const CURRENT_CACHES: readonly string[] = [CACHE_STATIC, CACHE_PAGES, CACHE_AUDIO, CACHE_SAVED];

/** Most files kept per runtime cache. The oldest go first (`entriesToEvict`). Saved places are never evicted. */
export const MAX_PAGE_ENTRIES = 40;
export const MAX_AUDIO_ENTRIES = 20;

/** Network-first pages wait this long for the network before the cached copy is used (only when a copy exists). */
export const NETWORK_TIMEOUT_MS = 4000;

/** Saved places are compared with the server at most this often when a page opens (ADR-022 §7). */
export const REFRESH_INTERVAL_MS = 6 * 60 * 60 * 1000;

export const SW_URL = "/sw.js";
export const SW_SCOPE = "/";
export const OFFLINE_MANIFEST_API = "/api/offline/manifest";

/** Cache keys that are not real routes: one JSON record per saved place, in `CACHE_SAVED`. */
export const SAVED_RECORD_PREFIX = "/__offline/saved/";

/** localStorage key: when saved places were last compared with the server. */
export const LAST_REFRESH_KEY = "mag-offline-last-refresh";

/** Window <-> worker and tab <-> tab notifications. */
export const BROADCAST_CHANNEL = "mag-offline";

/** Window -> worker messages. (Refreshing saved places is done by the page, in store.ts, not by the worker.) */
export type WorkerMessage = { type: "cache-audio"; url: string };

/** One place in the manifest that `GET /api/offline/manifest` returns (published places only, AGENTS.md §8). */
export interface ManifestEntry {
  slug: string;
  locale: string;
  /** Page path, e.g. `/tr/places/mardin-ulu-camii`. */
  path: string;
  title: string;
  /** Changes whenever the visible text or the audio of this place changes (see `manifestVersion`). */
  version: string;
  audio: { url: string; durationMs: number | null } | null;
  /** The photos on our Blob store ("covers/*.webp", ADR-026, ADR-027), in order, saved with the place. Absent or empty: none. */
  imageUrls?: string[];
}

/** What is remembered about a saved place (JSON in `CACHE_SAVED` under `SAVED_RECORD_PREFIX`). */
export interface SavedRecord {
  slug: string;
  locale: string;
  path: string;
  title: string;
  version: string;
  /** Asset URLs this place's page needs (same-origin static files). */
  assets: string[];
  audioUrl: string | null;
  /** The photos saved with this place (ADR-027). Absent in records saved before galleries existed. */
  imageUrls?: string[];
  /** The single cover saved under ADR-026; read only, so that such a record is still cleaned up. Absent in new records. */
  coverUrl?: string | null;
  /** Bytes of this place's own content (page + audio + photo). The shared app files are not counted; the device total comes from `navigator.storage.estimate()`. */
  bytes: number;
  savedAt: number;
}

/** Every photo URL a saved record holds a copy of, old single-cover records included. */
export function recordImageUrls(record: Pick<SavedRecord, "imageUrls" | "coverUrl">): string[] {
  return [...new Set([...(record.imageUrls ?? []), ...(record.coverUrl ? [record.coverUrl] : [])])];
}

export function savedRecordKey(locale: string, slug: string): string {
  return `${SAVED_RECORD_PREFIX}${locale}/${slug}`;
}

export function offlinePath(locale: string): string {
  return `/${locale}/offline`;
}
