// The service worker (T18, ADR-022). Compiled by build.ts into public/sw.js. Every decision about WHAT to do lives in
// the pure modules next to it (routing, fallback, assets, freshness); this file only talks to the browser.
import { LOCALE_COOKIE, locales } from "@/lib/i18n/config";
import { collectStaticClosure, extractStaticUrls } from "../assets";
import {
  CACHE_AUDIO,
  CACHE_PAGES,
  CACHE_PREFIX,
  CACHE_SAVED,
  CACHE_STATIC,
  CURRENT_CACHES,
  MAX_AUDIO_ENTRIES,
  MAX_PAGE_ENTRIES,
  NETWORK_TIMEOUT_MS,
  offlinePath,
  type WorkerMessage,
} from "../config";
import { fallbackPaths, type LocalePreference } from "../fallback";
import { entriesToEvict } from "../freshness";
import { respondWithRange } from "../range";
import { classifyRequest, describeResponse, isStorableResponse, pageCachePath, type RequestPlan, type StorePurpose } from "../routing";
import { isBlobAudioUrl } from "@/lib/tts/blob-url";
import type { ExtendableEventLike, FetchEventLike, MessageEventLike, WorkerScope } from "./types";

const sw = self as unknown as WorkerScope;

/** Files every visitor needs to see the offline page and the app's icons, stored when the worker installs. */
const PRECACHE_FILES = ["/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon.png"];

const noop = (): void => undefined;

// ---------------------------------------------------------------------------------------------------------------------
// Cache helpers. Keys are absolute URLs without query or hash. Lookups ignore `Vary`: Next.js pages answer with
// `Vary: rsc, next-router-state-tree, ...`, which a bare URL key would never satisfy.
// ---------------------------------------------------------------------------------------------------------------------

function keyFor(path: string): string {
  return new URL(path, sw.location.origin).href;
}

/** `https://x/_next/static/a.js?dpl=1` -> `https://x/_next/static/a.js`. */
function stripQuery(url: string): string {
  const parsed = new URL(url);
  parsed.search = "";
  parsed.hash = "";
  return parsed.href;
}

async function lookup(key: string, cacheNames: readonly string[]): Promise<Response | undefined> {
  for (const name of cacheNames) {
    const cache = await caches.open(name);
    const hit = await cache.match(key, { ignoreVary: true });
    if (hit) return hit;
  }
  return undefined;
}

async function put(cacheName: string, key: string, response: Response): Promise<void> {
  try {
    const cache = await caches.open(cacheName);
    await cache.put(key, response);
  } catch {
    // Quota exceeded or the cache was deleted underneath us: the page still works, it just is not kept.
  }
}

function storable(response: Response, purpose: StorePurpose): boolean {
  return isStorableResponse(describeResponse(response), purpose);
}

/** Keeps the newest `max` entries of a cache. `keys()` lists entries in the order they were added. */
async function trim(cacheName: string, max: number): Promise<void> {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  const doomed = entriesToEvict(
    keys.map((request, index) => ({ key: request.url, at: index })),
    max,
  );
  await Promise.all(doomed.map((key) => cache.delete(key)));
}

function isOfflinePage(path: string): boolean {
  return locales.some((locale) => path === offlinePath(locale));
}

// ---------------------------------------------------------------------------------------------------------------------
// install: keep the offline page (both languages) and what it needs, so there is always something to show.
// ---------------------------------------------------------------------------------------------------------------------

async function precacheStaticFile(path: string): Promise<void> {
  const key = stripQuery(keyFor(path));
  if (await lookup(key, [CACHE_STATIC])) return;
  const response = await fetch(key);
  if (storable(response, "static")) await put(CACHE_STATIC, key, response);
}

async function precache(): Promise<void> {
  // The offline pages are required: without them the worker is useless, so a failure here fails the install and the
  // browser tries again later. Everything else is best effort.
  const htmlTexts = await Promise.all(
    locales.map(async (locale) => {
      const key = keyFor(offlinePath(locale));
      const response = await fetch(key, { cache: "reload" });
      if (!storable(response, "page")) throw new Error(`Offline page ${offlinePath(locale)} cannot be stored (${response.status})`);
      const copy = response.clone();
      await put(CACHE_STATIC, key, copy);
      return response.text();
    }),
  );

  // Scripts and stylesheets are read once, and kept while they are read; they name more files (a font in a stylesheet,
  // a chunk loaded later), which `collectStaticClosure` follows.
  const readAndKeep = async (path: string): Promise<string | null> => {
    const key = stripQuery(keyFor(path));
    const cached = await lookup(key, [CACHE_STATIC]);
    if (cached) return cached.clone().text();
    const response = await fetch(key);
    if (!response.ok) return null;
    if (storable(response, "static")) await put(CACHE_STATIC, key, response.clone());
    return response.text();
  };
  const assets = await collectStaticClosure(
    htmlTexts.flatMap((html) => extractStaticUrls(html)),
    readAndKeep,
  );

  await Promise.allSettled([...PRECACHE_FILES, ...assets].map(precacheStaticFile));
}

// ---------------------------------------------------------------------------------------------------------------------
// activate: delete the caches of older layouts (`mag-*` names we no longer use) and take over open pages.
// ---------------------------------------------------------------------------------------------------------------------

async function cleanOldCaches(): Promise<void> {
  const names = await caches.keys();
  await Promise.all(names.filter((name) => name.startsWith(CACHE_PREFIX) && !CURRENT_CACHES.includes(name)).map((name) => caches.delete(name)));
}

// ---------------------------------------------------------------------------------------------------------------------
// fetch
// ---------------------------------------------------------------------------------------------------------------------

async function localePreference(): Promise<LocalePreference> {
  let cookie: string | null = null;
  try {
    cookie = (await sw.cookieStore?.get(LOCALE_COOKIE))?.value ?? null;
  } catch {
    // Not supported or blocked: the browser's languages decide.
  }
  return { cookie, languages: sw.navigator.languages };
}

function unavailable(): Response {
  return new Response("Offline", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } });
}

/** The first cached page among `paths`, with the path it was found under. Saved places come first, then visited pages. */
async function firstCached(paths: readonly string[]): Promise<{ path: string; response: Response } | null> {
  for (const path of paths) {
    const response = await lookup(keyFor(path), [CACHE_SAVED, CACHE_PAGES, CACHE_STATIC]);
    if (response) return { path, response };
  }
  return null;
}

/**
 * Keeps a page the visitor opened, so it opens again offline. A saved place is left alone: its page and the files it
 * needs were stored together, and only the refresh step replaces them together (a newer page could name chunks that
 * were never downloaded).
 */
async function storePage(path: string, response: Response): Promise<void> {
  const key = keyFor(path);
  if (await lookup(key, [CACHE_SAVED])) return;
  if (isOfflinePage(path)) {
    await put(CACHE_STATIC, key, response);
    return;
  }
  const pages = await caches.open(CACHE_PAGES);
  // Delete first so an updated page moves to the end of the list (newest), and eviction removes the least recently refreshed.
  await pages.delete(key);
  await put(CACHE_PAGES, key, response);
  await trim(CACHE_PAGES, MAX_PAGE_ENTRIES);
}

async function afterNavigation(plan: RequestPlan, request: Request, response: Response): Promise<void> {
  if (plan.kind !== "page") return;
  const path = pageCachePath(request.url);
  if (!path) return;
  // A place that is gone from the server must not stay in the visited-pages cache (AGENTS.md §8). Saved places are
  // handled by the refresh step, which has a safety net against a server that merely failed.
  if (response.status === 404 || response.status === 410) {
    const pages = await caches.open(CACHE_PAGES);
    await pages.delete(keyFor(path));
    return;
  }
  if (storable(response, "page")) await storePage(path, response);
}

/** Pages: network first, so a visitor sees today's text; the cache answers when the network is gone, or too slow. */
async function handleNavigation(event: FetchEventLike, plan: RequestPlan): Promise<Response> {
  const { request } = event;
  const candidates = fallbackPaths(plan, request.url, await localePreference()) ?? [];
  const cached = await firstCached(candidates);

  const network = fetch(request).then((response) => {
    event.waitUntil(afterNavigation(plan, request, response.clone()).catch(noop));
    return response;
  });
  network.catch(noop); // a late failure after the cache already answered is not an error

  // Nothing real to fall back on (or only the offline page): just wait for the network.
  if (!cached || isOfflinePage(cached.path)) {
    try {
      return await network;
    } catch {
      return cached?.response ?? unavailable();
    }
  }

  // A copy exists: wait for the network only as long as it takes to be worth it (a weak signal in a courtyard).
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS);
  });
  try {
    const winner = await Promise.race([network, timeout]);
    if (winner === null || winner.status >= 500) return cached.response;
    return winner;
  } catch {
    return cached.response;
  } finally {
    clearTimeout(timer);
  }
}

/** Hashed build files never change (cache first); icons and the manifest are shown at once and refreshed behind. */
async function handleStatic(event: FetchEventLike, revalidate: boolean): Promise<Response> {
  const key = stripQuery(event.request.url);
  const hit = await lookup(key, [CACHE_STATIC, CACHE_SAVED]);
  if (hit) {
    if (revalidate) {
      event.waitUntil(
        fetch(key)
          .then((fresh) => (storable(fresh, "static") ? put(CACHE_STATIC, key, fresh) : undefined))
          .catch(noop),
      );
    }
    return hit;
  }
  const response = await fetch(event.request);
  if (storable(response, "static")) event.waitUntil(put(CACHE_STATIC, key, response.clone()));
  return response;
}

// ---------------------------------------------------------------------------------------------------------------------
// audio
// ---------------------------------------------------------------------------------------------------------------------

/**
 * An MP3 from our Blob store. When the whole file is cached it answers from there, with a real `206` for every byte
 * range (an <audio> element asks for ranges to start and to seek); otherwise the request goes to the network untouched.
 */
async function handleAudio(event: FetchEventLike): Promise<Response> {
  const hit = await lookup(event.request.url, [CACHE_SAVED, CACHE_AUDIO]);
  if (!hit) return fetch(event.request);
  return respondWithRange(hit, event.request.headers.get("range"));
}

/**
 * A cover photo from our Blob store. Answered from the copy saved with the place ("save offline", ADR-026) when there
 * is one, otherwise from the network exactly as without a worker. The worker never stores a photo on its own.
 */
async function handleImage(event: FetchEventLike): Promise<Response> {
  const hit = await lookup(event.request.url, [CACHE_SAVED]);
  return hit ?? fetch(event.request);
}

const audioDownloads = new Set<string>();

/**
 * Downloads a whole MP3 into the audio cache, once the visitor has pressed play ("download on play", ADR-022 §6).
 * A plain CORS GET with no custom header: the Blob store answers it with `Access-Control-Allow-Origin: *` but refuses a
 * preflight (405), so a `Range` header would fail. The response stays readable (not opaque), so it can be sliced later.
 */
async function cacheAudio(url: string): Promise<void> {
  if (!isBlobAudioUrl(url) || audioDownloads.has(url)) return;
  if (await lookup(url, [CACHE_SAVED, CACHE_AUDIO])) return;

  audioDownloads.add(url);
  try {
    const response = await fetch(url, { mode: "cors", credentials: "omit" });
    if (!storable(response, "audio")) return;
    await put(CACHE_AUDIO, url, response);
    await trim(CACHE_AUDIO, MAX_AUDIO_ENTRIES);
  } finally {
    audioDownloads.delete(url);
  }
}

function readMessage(data: unknown): WorkerMessage | null {
  if (typeof data !== "object" || data === null) return null;
  const message = data as { type?: unknown; url?: unknown };
  if (message.type === "cache-audio" && typeof message.url === "string") return { type: "cache-audio", url: message.url };
  return null;
}

sw.addEventListener("install", (event: ExtendableEventLike) => {
  event.waitUntil(precache().then(() => sw.skipWaiting()));
});

sw.addEventListener("activate", (event: ExtendableEventLike) => {
  event.waitUntil(cleanOldCaches().then(() => sw.clients.claim()));
});

sw.addEventListener("fetch", (event: FetchEventLike) => {
  const { request } = event;
  const plan = classifyRequest(
    { method: request.method, url: request.url, mode: request.mode, isRsc: request.headers.has("rsc") },
    sw.location.origin,
  );

  switch (plan.kind) {
    case "static":
      event.respondWith(handleStatic(event, plan.revalidate));
      return;
    case "audio":
      event.respondWith(handleAudio(event));
      return;
    case "image":
      event.respondWith(handleImage(event));
      return;
    case "page":
    case "qr":
    case "shell":
      event.respondWith(handleNavigation(event, plan));
      return;
    default:
      // "bypass": not calling respondWith leaves the request to the browser, as if there were no worker.
      return;
  }
});

sw.addEventListener("message", (event: MessageEventLike) => {
  const message = readMessage(event.data);
  if (message?.type === "cache-audio") event.waitUntil(cacheAudio(message.url).catch(noop));
});
