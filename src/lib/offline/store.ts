// "Save offline" from the page's side (T18, ADR-022 §7): downloads a place (page, the files it needs, audio) into the
// saved cache, lists and removes saved places, keeps them fresh, and reports storage use. Runs in the window only; the
// worker never writes to the saved cache, it just reads from it when the network is gone.
//
// A saved place is complete or it is not there: the page and the record that makes it "saved" are written LAST, after
// every file arrived, and a failed or cancelled save deletes whatever it had added.
import {
  collectStaticClosure,
  extractStaticUrls,
  unreferencedStatic,
} from "./assets";
import {
  BROADCAST_CHANNEL,
  CACHE_AUDIO,
  CACHE_PAGES,
  CACHE_SAVED,
  CACHE_STATIC,
  LAST_REFRESH_KEY,
  OFFLINE_MANIFEST_API,
  REFRESH_INTERVAL_MS,
  SAVED_RECORD_PREFIX,
  recordImageUrls,
  savedRecordKey,
  type ManifestEntry,
  type SavedRecord,
} from "./config";
import { isRefreshDue, placeKey, planRefresh } from "./freshness";
import { describeResponse, isStorableResponse } from "./routing";
import { isBlobAudioUrl, isBlobCoverUrl } from "@/lib/tts/blob-url";

export type OfflineErrorCode = "page" | "file" | "audio" | "quota" | "network" | "aborted";

export class OfflineError extends Error {
  constructor(
    readonly code: OfflineErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "OfflineError";
  }
}

export interface SaveOptions {
  /** 0..1. The page and its files count for a small first part, the audio (the bulk) for the rest, by bytes. */
  onProgress?: (fraction: number) => void;
  signal?: AbortSignal;
}

export interface StorageSummary {
  /** Bytes this site uses on the device (all caches), or null when the browser does not say. */
  usage: number | null;
  quota: number | null;
  /** Sum of the saved places' own content. */
  savedBytes: number;
}

export interface RefreshSummary {
  updated: number;
  removed: number;
  failed: number;
}

// ---------------------------------------------------------------------------------------------------------------------

/** Cache API and service workers: both are needed for "save offline". False on the server and in old browsers. */
export function isOfflineSupported(): boolean {
  return typeof window !== "undefined" && "caches" in window && "serviceWorker" in navigator;
}

/** True when the browser asks to save data (Data Saver / "reduce data usage"): downloads should be the visitor's decision. */
export function prefersSavedData(): boolean {
  if (typeof navigator === "undefined") return false;
  return (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
}

function keyFor(path: string): string {
  return new URL(path, location.origin).href;
}

function pathnameOf(url: string): string {
  return new URL(url).pathname;
}

async function lookup(key: string, cacheNames: readonly string[]): Promise<Response | undefined> {
  for (const name of cacheNames) {
    const cache = await caches.open(name);
    const hit = await cache.match(key, { ignoreVary: true });
    if (hit) return hit;
  }
  return undefined;
}

function toOfflineError(error: unknown, fallback: OfflineErrorCode): OfflineError {
  if (error instanceof OfflineError) return error;
  const name = (error as { name?: string } | null)?.name;
  if (name === "AbortError") return new OfflineError("aborted", "Cancelled");
  if (name === "QuotaExceededError") return new OfflineError("quota", "Not enough space on this device");
  const message = error instanceof Error ? error.message : String(error);
  return new OfflineError(error instanceof TypeError ? "network" : fallback, message);
}

// ---------------------------------------------------------------------------------------------------------------------
// Change notifications: this tab (listeners) and the other tabs (BroadcastChannel).
// ---------------------------------------------------------------------------------------------------------------------

const listeners = new Set<() => void>();
let channel: BroadcastChannel | null = null;

function getChannel(): BroadcastChannel | null {
  if (channel || typeof BroadcastChannel === "undefined") return channel;
  channel = new BroadcastChannel(BROADCAST_CHANNEL);
  channel.addEventListener("message", () => listeners.forEach((listener) => listener()));
  return channel;
}

function notify(): void {
  listeners.forEach((listener) => listener());
  getChannel()?.postMessage({ type: "changed" });
}

/** Calls `listener` whenever a saved place is added, updated or removed, in this tab or another. Returns the unsubscribe function. */
export function subscribe(listener: () => void): () => void {
  getChannel();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

// ---------------------------------------------------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------------------------------------------------

function isSavedRecord(value: unknown): value is SavedRecord {
  if (typeof value !== "object" || value === null) return false;
  const record = value as Partial<SavedRecord>;
  return (
    typeof record.slug === "string" &&
    typeof record.locale === "string" &&
    typeof record.path === "string" &&
    typeof record.title === "string" &&
    typeof record.version === "string" &&
    Array.isArray(record.assets) &&
    typeof record.bytes === "number"
  );
}

async function readRecord(cache: Cache, locale: string, slug: string): Promise<SavedRecord | null> {
  const response = await cache.match(keyFor(savedRecordKey(locale, slug)));
  if (!response) return null;
  try {
    const value: unknown = await response.json();
    return isSavedRecord(value) ? value : null;
  } catch {
    return null;
  }
}

/** Saved places on this device, most recently saved first. Empty where the Cache API is missing. */
export async function listSaved(): Promise<SavedRecord[]> {
  if (!isOfflineSupported()) return [];
  const cache = await caches.open(CACHE_SAVED);
  const keys = await cache.keys();
  const records: SavedRecord[] = [];
  for (const request of keys) {
    if (!pathnameOf(request.url).startsWith(SAVED_RECORD_PREFIX)) continue;
    const response = await cache.match(request);
    try {
      const value: unknown = response ? await response.json() : null;
      if (isSavedRecord(value)) records.push(value);
    } catch {
      // A damaged record is skipped; the next save of that place replaces it.
    }
  }
  return records.sort((a, b) => b.savedAt - a.savedAt);
}

export async function isSaved(locale: string, slug: string): Promise<boolean> {
  if (!isOfflineSupported()) return false;
  return (await readRecord(await caches.open(CACHE_SAVED), locale, slug)) !== null;
}

// ---------------------------------------------------------------------------------------------------------------------
// Saving
// ---------------------------------------------------------------------------------------------------------------------

const inFlight = new Map<string, Promise<SavedRecord>>();

/**
 * Downloads one place for offline use. Resolves with its record when everything is stored; rejects with an
 * `OfflineError` (and leaves nothing half-saved) when something fails or `signal` aborts.
 * Saving a place that is already saved refreshes it: the page and files are fetched again, the audio only if it changed.
 */
export function savePlace(entry: ManifestEntry, options: SaveOptions = {}): Promise<SavedRecord> {
  const key = placeKey(entry.locale, entry.slug);
  const running = inFlight.get(key);
  if (running) return running;
  const task = runSave(entry, options).finally(() => inFlight.delete(key));
  inFlight.set(key, task);
  return task;
}

async function runSave(entry: ManifestEntry, { onProgress, signal }: SaveOptions): Promise<SavedRecord> {
  if (!isOfflineSupported()) throw new OfflineError("network", "Offline storage is not supported in this browser");

  const saved = await caches.open(CACHE_SAVED);
  const previous = await readRecord(saved, entry.locale, entry.slug);
  const hasAudio = Boolean(entry.audio && isBlobAudioUrl(entry.audio.url));
  const filesSpan = hasAudio ? 0.2 : 0.95;
  const report = (fraction: number): void => onProgress?.(Math.min(1, Math.max(0, fraction)));
  /** Keys this save added to the saved cache, deleted again if it fails. */
  const added: string[] = [];

  try {
    report(0);

    // 1. The page. Kept in memory until the end: replacing the old copy is the last step.
    const pageResponse = await fetch(keyFor(entry.path), { cache: "reload", signal });
    if (!isStorableResponse(describeResponse(pageResponse), "page")) {
      throw new OfflineError("page", `The page cannot be saved (${pageResponse.status})`);
    }
    const pageBlob = await pageResponse.blob();
    const html = await pageBlob.text();
    report(filesSpan * 0.1);

    // 2. The files the page needs, including those only named inside other files (a lazily loaded map chunk, fonts).
    const downloadFile = async (path: string): Promise<Blob | null> => {
      const fileKey = keyFor(path);
      const present = await lookup(fileKey, [CACHE_STATIC, CACHE_SAVED]);
      if (present) return present.blob();
      const response = await fetch(fileKey, { signal });
      if (!response.ok) return null;
      if (!isStorableResponse(describeResponse(response), "static")) return null;
      const blob = await response.blob();
      const type = response.headers.get("content-type");
      await saved.put(fileKey, new Response(blob, { headers: type ? { "Content-Type": type } : undefined }));
      added.push(fileKey);
      return blob;
    };
    const assets = await collectStaticClosure(extractStaticUrls(html), async (path) => (await downloadFile(path))?.text() ?? null);
    report(filesSpan * 0.5);
    for (const [index, path] of assets.entries()) {
      await downloadFile(path); // a no-op for the scripts and stylesheets already read above
      report(filesSpan * (0.5 + (0.5 * (index + 1)) / assets.length));
    }

    // 3. The audio, with real progress.
    let audioBytes = 0;
    if (hasAudio && entry.audio) {
      audioBytes = await downloadAudio(saved, entry.audio.url, added, signal, (fraction) => report(filesSpan + (1 - filesSpan) * fraction));
    }

    // 3b. The photos (ADR-026, ADR-027), at most five. Small, and the page works without them, so a photo that cannot be
    // downloaded does not fail the save: it is left out of the record.
    const imageUrls: string[] = [];
    let imageBytes = 0;
    for (const url of [...new Set(entry.imageUrls ?? [])].filter(isBlobCoverUrl)) {
      try {
        imageBytes += await downloadImage(saved, url, added, signal);
        imageUrls.push(url);
      } catch (error) {
        const code = toOfflineError(error, "file").code;
        if (code === "aborted" || code === "quota") throw error;
      }
    }

    // 4. Commit: the page, then the record that makes the place "saved".
    const pageKey = keyFor(entry.path);
    await saved.put(pageKey, new Response(pageBlob, { headers: { "Content-Type": pageResponse.headers.get("content-type") ?? "text/html; charset=utf-8" } }));
    const record: SavedRecord = {
      slug: entry.slug,
      locale: entry.locale,
      path: entry.path,
      title: entry.title,
      version: entry.version,
      assets,
      audioUrl: hasAudio ? (entry.audio?.url ?? null) : null,
      imageUrls,
      bytes: pageBlob.size + audioBytes + imageBytes,
      savedAt: Date.now(),
    };
    await saved.put(keyFor(savedRecordKey(entry.locale, entry.slug)), Response.json(record));

    // 5. Only now delete what the previous version used and this one does not.
    if (previous) await deleteUnused(previous, record);
    void requestPersistence();
    report(1);
    notify();
    return record;
  } catch (error) {
    await Promise.all(added.map((key) => saved.delete(key).catch(() => false)));
    throw toOfflineError(error, "file");
  }
}

/** Streams an MP3 into the saved cache. Reuses a copy the player already cached. Returns its size in bytes. */
async function downloadAudio(
  saved: Cache,
  url: string,
  added: string[],
  signal: AbortSignal | undefined,
  onFraction: (fraction: number) => void,
): Promise<number> {
  const existing = await lookup(url, [CACHE_SAVED, CACHE_AUDIO]);
  if (existing) {
    const blob = await existing.blob();
    if (!(await saved.match(url))) {
      await saved.put(url, new Response(blob, { headers: { "Content-Type": blob.type || "audio/mpeg" } }));
      added.push(url);
    }
    onFraction(1);
    return blob.size;
  }

  // A plain CORS GET: the Blob store allows it but answers a preflight (a Range or custom header) with 405.
  const response = await fetch(url, { mode: "cors", credentials: "omit", signal });
  if (!isStorableResponse(describeResponse(response), "audio")) throw new OfflineError("audio", `The audio cannot be saved (${response.status})`);

  const total = Number(response.headers.get("content-length")) || null;
  const reader = response.body?.getReader();
  const chunks: Uint8Array<ArrayBuffer>[] = [];
  let received = 0;
  if (reader) {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(value as Uint8Array<ArrayBuffer>);
      received += value.length;
      onFraction(total ? received / total : 0.5);
    }
  }
  const type = response.headers.get("content-type") ?? "audio/mpeg";
  const blob = reader ? new Blob(chunks, { type }) : await response.blob();
  await saved.put(url, new Response(blob, { headers: { "Content-Type": type } }));
  added.push(url);
  onFraction(1);
  return blob.size;
}

/** Stores a photo in the saved cache. Reuses a copy that is already there. Returns its size in bytes. */
async function downloadImage(saved: Cache, url: string, added: string[], signal: AbortSignal | undefined): Promise<number> {
  const existing = await lookup(url, [CACHE_SAVED]);
  if (existing) return (await existing.blob()).size;

  // A plain CORS GET, like the audio: the Blob store allows it, and the stored answer stays readable (not opaque).
  const response = await fetch(url, { mode: "cors", credentials: "omit", signal });
  if (!isStorableResponse(describeResponse(response), "image")) throw new OfflineError("file", `The photo cannot be saved (${response.status})`);
  const blob = await response.blob();
  await saved.put(url, new Response(blob, { headers: { "Content-Type": response.headers.get("content-type") ?? "image/webp" } }));
  added.push(url);
  return blob.size;
}

/** Deletes the files `old` used that `current` does not and no other saved place needs. */
async function deleteUnused(old: SavedRecord, current: SavedRecord): Promise<void> {
  const saved = await caches.open(CACHE_SAVED);
  const others = (await listSaved()).filter((record) => placeKey(record.locale, record.slug) !== placeKey(old.locale, old.slug));
  const needed = new Set<string>([...current.assets, ...others.flatMap((record) => record.assets)]);
  const neededAudio = new Set<string>([current.audioUrl, ...others.map((record) => record.audioUrl)].filter((url): url is string => Boolean(url)));

  await Promise.all(old.assets.filter((path) => !needed.has(path)).map((path) => saved.delete(keyFor(path)).catch(() => false)));
  if (old.audioUrl && !neededAudio.has(old.audioUrl)) await saved.delete(old.audioUrl).catch(() => false);
  const neededImages = new Set([...recordImageUrls(current), ...others.flatMap(recordImageUrls)]);
  await Promise.all(recordImageUrls(old).filter((url) => !neededImages.has(url)).map((url) => saved.delete(url).catch(() => false)));
}

// ---------------------------------------------------------------------------------------------------------------------
// Removing
// ---------------------------------------------------------------------------------------------------------------------

/** Removes a saved place from the device: its page, its audio and the files no other saved place needs. */
export async function removePlace(locale: string, slug: string): Promise<void> {
  if (!isOfflineSupported()) return;
  const saved = await caches.open(CACHE_SAVED);
  const record = await readRecord(saved, locale, slug);

  // Record first: from this moment the place counts as "not saved", even if the rest is interrupted.
  await saved.delete(keyFor(savedRecordKey(locale, slug)));
  if (record) {
    await saved.delete(keyFor(record.path));
    const others = await listSaved();
    const neededAssets = new Set(others.flatMap((other) => other.assets));
    await Promise.all(record.assets.filter((path) => !neededAssets.has(path)).map((path) => saved.delete(keyFor(path)).catch(() => false)));

    const audioUsedElsewhere = others.some((other) => other.audioUrl === record.audioUrl);
    if (record.audioUrl && !audioUsedElsewhere) {
      await saved.delete(record.audioUrl);
      await (await caches.open(CACHE_AUDIO)).delete(record.audioUrl);
    }
    const imagesElsewhere = new Set(others.flatMap(recordImageUrls));
    await Promise.all(recordImageUrls(record).filter((url) => !imagesElsewhere.has(url)).map((url) => saved.delete(url).catch(() => false)));
    // The copy kept from an ordinary visit goes too, otherwise "remove" would leave the place readable offline.
    await (await caches.open(CACHE_PAGES)).delete(keyFor(record.path));
  }
  notify();
}

// ---------------------------------------------------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------------------------------------------------

export async function storageSummary(): Promise<StorageSummary> {
  const saved = await listSaved();
  const savedBytes = saved.reduce((sum, record) => sum + record.bytes, 0);
  try {
    const estimate = await navigator.storage?.estimate?.();
    return { usage: estimate?.usage ?? null, quota: estimate?.quota ?? null, savedBytes };
  } catch {
    return { usage: null, quota: null, savedBytes };
  }
}

/** Asks the browser not to evict our caches when space is short. Best effort: Chrome may refuse silently, Safari ignores it. */
export async function requestPersistence(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    if (await navigator.storage.persisted?.()) return true;
    return await navigator.storage.persist();
  } catch {
    return null;
  }
}

/** True when the browser promised to keep our caches when space is short; null when it cannot say. */
export async function isPersisted(): Promise<boolean | null> {
  try {
    return (await navigator.storage?.persisted?.()) ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------------------------------
// Freshness (ADR-022 §7)
// ---------------------------------------------------------------------------------------------------------------------

function isManifestEntry(value: unknown): value is ManifestEntry {
  if (typeof value !== "object" || value === null) return false;
  const entry = value as Partial<ManifestEntry>;
  return typeof entry.slug === "string" && typeof entry.locale === "string" && typeof entry.path === "string" && typeof entry.title === "string" && typeof entry.version === "string";
}

/** The places the server publishes now, or null when it cannot be read: "unknown" never means "delete everything". */
export async function fetchManifest(signal?: AbortSignal): Promise<ManifestEntry[] | null> {
  try {
    const response = await fetch(OFFLINE_MANIFEST_API, { cache: "no-store", signal });
    if (!response.ok) return null;
    const body: unknown = await response.json();
    const places = (body as { places?: unknown }).places;
    return Array.isArray(places) ? places.filter(isManifestEntry) : null;
  } catch {
    return null;
  }
}

/**
 * Brings saved places in line with the server: changed ones are downloaded again, withdrawn ones are deleted from the
 * device (AGENTS.md §8), the visited-pages cache loses places that are gone, and unused build files are pruned.
 * An empty manifest changes nothing (`planRefresh`).
 */
export async function refreshSaved(manifest: readonly ManifestEntry[]): Promise<RefreshSummary> {
  const summary: RefreshSummary = { updated: 0, removed: 0, failed: 0 };
  const saved = await listSaved();
  const plan = planRefresh(saved, manifest);
  const byKey = new Map(manifest.map((entry) => [placeKey(entry.locale, entry.slug), entry]));

  for (const record of plan.remove) {
    await removePlace(record.locale, record.slug);
    summary.removed += 1;
  }

  // Changed places, and the unchanged ones too: a new deploy gives the page new file names, and the page and its files
  // are replaced together (see storePage in the worker).
  const toSave = [...plan.update, ...plan.keep.map((record) => byKey.get(placeKey(record.locale, record.slug))).filter((entry): entry is ManifestEntry => Boolean(entry))];
  for (const entry of toSave) {
    try {
      const wasChanged = plan.update.includes(entry);
      await savePlace(entry);
      if (wasChanged) summary.updated += 1;
    } catch {
      summary.failed += 1;
    }
  }

  if (manifest.length > 0) await dropWithdrawnVisitedPages(manifest);
  await pruneStatic().catch(() => 0);
  return summary;
}

/** Places visited earlier (not saved) that the server no longer publishes. */
async function dropWithdrawnVisitedPages(manifest: readonly ManifestEntry[]): Promise<void> {
  const published = new Set(manifest.map((entry) => entry.path));
  const pages = await caches.open(CACHE_PAGES);
  for (const request of await pages.keys()) {
    const path = pathnameOf(request.url);
    if (/^\/[a-z]{2}\/places\/[^/]+$/.test(path) && !published.has(path)) await pages.delete(request);
  }
}

/**
 * Deletes cached build files that no cached page needs any more (older deploys). "Needs" follows references from every
 * cached page through scripts and stylesheets, so lazily loaded chunks of pages that ARE cached are kept.
 * Does nothing when no page is found at all: that looks like an unreadable cache, not an unused one.
 */
export async function pruneStatic(): Promise<number> {
  const [staticCache, savedCache, pagesCache] = await Promise.all([caches.open(CACHE_STATIC), caches.open(CACHE_SAVED), caches.open(CACHE_PAGES)]);

  const cachedStatic: string[] = [];
  const roots = new Set<string>();
  let pageCount = 0;

  for (const cache of [staticCache, savedCache, pagesCache]) {
    for (const request of await cache.keys()) {
      const path = pathnameOf(request.url);
      if (path.startsWith("/_next/static/")) {
        if (cache !== pagesCache) cachedStatic.push(path);
        continue;
      }
      if (path.startsWith(SAVED_RECORD_PREFIX) || path.startsWith("/icons/") || path.endsWith(".webmanifest")) continue;
      const response = await cache.match(request);
      if (!response || !(response.headers.get("content-type") ?? "").startsWith("text/html")) continue;
      pageCount += 1;
      for (const found of extractStaticUrls(await response.text())) roots.add(found);
    }
  }
  if (pageCount === 0) return 0;
  for (const record of await listSaved()) for (const asset of record.assets) roots.add(asset);

  const referenced = await collectStaticClosure(roots, async (path) => {
    const hit = await lookup(keyFor(path), [CACHE_STATIC, CACHE_SAVED]);
    return hit ? hit.text() : null;
  });
  const doomed = unreferencedStatic(cachedStatic, referenced);
  await Promise.all(
    doomed.flatMap((path) => [staticCache.delete(keyFor(path)).catch(() => false), savedCache.delete(keyFor(path)).catch(() => false)]),
  );
  return doomed.length;
}

function readLastRefresh(): number | null {
  try {
    const raw = localStorage.getItem(LAST_REFRESH_KEY);
    return raw === null ? null : Number(raw);
  } catch {
    return null;
  }
}

/**
 * Runs `refreshSaved` when the last run is old enough (every 6 hours at most) and the device is online. `force` skips
 * the timing, e.g. right after a new worker took over. Returns null when it did not run or the manifest was unreadable.
 */
export async function refreshIfDue(options: { force?: boolean; now?: number } = {}): Promise<RefreshSummary | null> {
  if (!isOfflineSupported() || !navigator.onLine) return null;
  const now = options.now ?? Date.now();
  if (!options.force && !isRefreshDue(readLastRefresh(), now, REFRESH_INTERVAL_MS)) return null;

  const manifest = await fetchManifest();
  if (!manifest) return null;

  const summary = await refreshSaved(manifest);
  try {
    localStorage.setItem(LAST_REFRESH_KEY, String(now));
  } catch {
    // Private mode: it just runs again on the next page open.
  }
  if (summary.updated + summary.removed > 0) notify();
  return summary;
}
