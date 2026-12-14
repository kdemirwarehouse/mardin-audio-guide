// What the service worker does with a request, and which responses it may keep (T18, ADR-022 §3).
// Pure functions: the worker only feeds them values from the browser and acts on the answer.
import { isLocale, type Locale } from "@/lib/i18n/config";
import { isBlobAudioUrl, isBlobCoverUrl } from "@/lib/tts/blob-url";

export interface RequestInfo {
  method: string;
  url: string;
  /** `request.mode`: "navigate" for a page load. */
  mode: string;
  /** True for a Next.js client-side navigation or prefetch (RSC payload): never handled. */
  isRsc: boolean;
}

export type RequestPlan =
  /** The worker does not call `respondWith`: the browser handles the request as if there were no worker. */
  | { kind: "bypass" }
  /** `/{locale}`, `/{locale}/places/{slug}` and `/{locale}/offline`: network first, then the cache, then the offline page. */
  | { kind: "page"; locale: Locale }
  /** `/p/{slug}` (the language-neutral QR link): network first; offline it opens the cached place in the visitor's language. */
  | { kind: "qr"; slug: string }
  /** Any other page of this site: network only; offline it shows the cached home or the offline page. Never stored. */
  | { kind: "shell" }
  /** Same-origin files. `revalidate` = serve the copy at once and refresh it in the background (icons, manifest). */
  | { kind: "static"; revalidate: boolean }
  /** An MP3 on our Blob store: served from the audio cache when it is there (with correct byte ranges). */
  | { kind: "audio" }
  /** A cover photo on our Blob store (`covers/*.webp`, ADR-026): served from the saved copy when there is one, else from the network. Never stored by the worker itself. */
  | { kind: "image" };

const BYPASS: RequestPlan = { kind: "bypass" };

function parse(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

/** `/tr/places/x/` -> `["tr","places","x"]` (empty segments dropped). */
function segments(pathname: string): string[] {
  return pathname.split("/").filter(Boolean);
}

export function classifyRequest(request: RequestInfo, origin: string): RequestPlan {
  if (request.method !== "GET") return BYPASS;

  const url = parse(request.url);
  if (!url) return BYPASS;

  if (url.origin !== origin) {
    // Only audio and photos of our own Blob store are ever handled. Everything else is left to the browser and never stored: map
    // tiles, and Google's Street View frame with all it loads (T33, ADR-029: Google's terms forbid keeping the imagery).
    if (isBlobAudioUrl(request.url)) return { kind: "audio" };
    return isBlobCoverUrl(request.url) ? { kind: "image" } : BYPASS;
  }

  const { pathname } = url;
  const parts = segments(pathname);
  const first = parts[0];

  // Never handled, whatever else is true: the admin area and every API route (admin, auth, tts-local, manifest).
  if (first === "admin" || first === "api") return BYPASS;
  // Next.js client navigations and prefetches. When one fails, Next falls back to a normal page load (ADR-022 §8).
  if (request.isRsc || url.searchParams.has("_rsc")) return BYPASS;

  if (first === "_next") {
    return parts[1] === "static" ? { kind: "static", revalidate: false } : BYPASS;
  }
  if (first === "icons" || pathname === "/manifest.webmanifest") return { kind: "static", revalidate: true };

  if (request.mode !== "navigate") return BYPASS;
  // A file (sitemap.xml, favicon.ico, sw.js, ...) opened directly is not a page of the app.
  if (parts.some((part) => part.includes("."))) return BYPASS;

  if (first === "p" && parts.length === 2 && parts[1]) return { kind: "qr", slug: parts[1] };

  if (isLocale(first)) {
    const isHome = parts.length === 1;
    const isPlace = parts.length === 3 && parts[1] === "places";
    const isOffline = parts.length === 2 && parts[1] === "offline";
    if (isHome || isPlace || isOffline) return { kind: "page", locale: first };
  }
  return { kind: "shell" };
}

/** The cache key of a page: its path without query, hash or trailing slash (`/tr/places/x?utm=1` and `/tr/places/x/` share one copy). */
export function pageCachePath(url: string): string | null {
  const parsed = parse(url);
  if (!parsed) return null;
  const clean = parsed.pathname.replace(/\/+$/, "");
  return clean === "" ? "/" : clean;
}

export interface ResponseInfo {
  status: number;
  /** `response.type`: "basic" (same origin), "cors" (readable cross-origin), "opaque" (unreadable). */
  type: string;
  redirected: boolean;
  cacheControl: string | null;
  contentType: string | null;
}

export type StorePurpose = "page" | "static" | "audio" | "image";

/**
 * May this response be kept? Only a plain `200` that is readable, not a redirect, and not marked `private` / `no-store`.
 * A worker cannot see `Set-Cookie`, so "never store anything private" is the guard for signed-in answers (ADR-022 §3).
 */
export function isStorableResponse(info: ResponseInfo, purpose: StorePurpose): boolean {
  if (info.status !== 200 || info.redirected) return false;

  const allowedTypes = purpose === "audio" || purpose === "image" ? ["basic", "cors"] : ["basic"];
  if (!allowedTypes.includes(info.type)) return false;

  const cacheControl = (info.cacheControl ?? "").toLowerCase();
  if (/\b(no-store|private)\b/.test(cacheControl)) return false;

  const contentType = (info.contentType ?? "").toLowerCase();
  if (purpose === "page") return contentType.startsWith("text/html");
  if (purpose === "audio") return contentType.startsWith("audio/");
  if (purpose === "image") return contentType.startsWith("image/");
  return true;
}

export function describeResponse(response: Response): ResponseInfo {
  return {
    status: response.status,
    type: response.type,
    redirected: response.redirected,
    cacheControl: response.headers.get("cache-control"),
    contentType: response.headers.get("content-type"),
  };
}
