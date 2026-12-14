import { describe, expect, it } from "vitest";
import { classifyRequest, isStorableResponse, pageCachePath, type RequestInfo, type ResponseInfo } from "./routing";

const ORIGIN = "https://mardin.example";
const BLOB = "https://abc123.public.blob.vercel-storage.com/tts/place-tr-XyZ.mp3";

function plan(path: string, overrides: Partial<RequestInfo> = {}) {
  return classifyRequest({ method: "GET", url: path.startsWith("http") ? path : ORIGIN + path, mode: "navigate", isRsc: false, ...overrides }, ORIGIN);
}

describe("classifyRequest: never handled", () => {
  it.each(["/admin", "/admin/places/1", "/api/admin/me", "/api/auth/session", "/api/tts-local/a.mp3", "/api/offline/manifest"])("%s", (path) => {
    expect(plan(path)).toEqual({ kind: "bypass" });
    expect(plan(path, { mode: "cors" })).toEqual({ kind: "bypass" });
  });

  it("anything but GET", () => {
    for (const method of ["POST", "PUT", "DELETE", "PATCH", "HEAD"]) {
      expect(plan("/tr", { method })).toEqual({ kind: "bypass" });
      expect(plan("/_next/static/a.js", { method })).toEqual({ kind: "bypass" });
    }
  });

  it("Next.js client navigations and prefetches (RSC)", () => {
    expect(plan("/tr/places/x", { isRsc: true })).toEqual({ kind: "bypass" });
    expect(plan("/tr/places/x?_rsc=abc12")).toEqual({ kind: "bypass" });
  });

  it("other origins, except our Blob audio", () => {
    expect(plan("https://evil.example/tts/a.mp3")).toEqual({ kind: "bypass" });
    expect(plan("https://tile.openstreetmap.org/1/2/3.png", { mode: "no-cors" })).toEqual({ kind: "bypass" });
    expect(plan("https://abc.public.blob.vercel-storage.com/images/a.png", { mode: "no-cors" })).toEqual({ kind: "bypass" });
  });

  // T33 (ADR-029): Google's Street View frame and everything it loads. Google's terms forbid storing the imagery, and the
  // worker must not even see these requests. Every request shape is tried: the frame itself (navigate), scripts / tiles / photos
  // it loads (cors, no-cors), with and without the RSC flag.
  it.each([
    "https://www.google.com/maps/embed/v1/streetview?key=test-embed-key&pano=7NhGKbSm5N2tGJ5Sx2SKRg&heading=10&pitch=0&fov=80",
    "https://www.google.com/maps/embed/v1/streetview?key=test-embed-key&location=37.31,40.73",
    // The keyless link of T33b: a normal link the visitor follows, but if it were ever fetched by the page it must be left alone too.
    "https://www.google.com/maps/@?api=1&map_action=pano&pano=7NhGKbSm5N2tGJ5Sx2SKRg&viewpoint=37.31,40.73&heading=10&pitch=0&fov=80",
    "https://www.google.com/maps/vt?pb=!1m4!1m3!1i15!2i18000!3i12000",
    "https://maps.googleapis.com/maps/api/js?key=test-embed-key",
    "https://maps.gstatic.com/maps-api-v3/api/js/60/1/main.js",
    "https://streetviewpixels-pa.googleapis.com/v1/tile?cb_client=maps_sv.tactile&panoid=7NhGKbSm5N2tGJ5Sx2SKRg",
    "https://lh3.googleusercontent.com/p/AF1QipPlaceholderPhotoSphereId0123456789ab=w203-h100-k-no-pi-0-ya350-ro0-fo100",
  ])("Google Street View addresses are never handled: %s", (url) => {
    for (const mode of ["navigate", "cors", "no-cors"]) {
      expect(plan(url, { mode })).toEqual({ kind: "bypass" });
      expect(plan(url, { mode, isRsc: true })).toEqual({ kind: "bypass" });
    }
  });

  it("files opened as a page, and non-page fetches", () => {
    expect(plan("/sitemap.xml")).toEqual({ kind: "bypass" });
    expect(plan("/sw.js")).toEqual({ kind: "bypass" });
    expect(plan("/_next/image?url=a", { mode: "no-cors" })).toEqual({ kind: "bypass" });
    expect(plan("/tr/data", { mode: "cors" })).toEqual({ kind: "bypass" });
  });

  it("garbage", () => {
    expect(classifyRequest({ method: "GET", url: "not a url", mode: "navigate", isRsc: false }, ORIGIN)).toEqual({ kind: "bypass" });
  });
});

describe("classifyRequest: pages", () => {
  it("home, place and offline pages in a locale", () => {
    expect(plan("/tr")).toEqual({ kind: "page", locale: "tr" });
    expect(plan("/en/")).toEqual({ kind: "page", locale: "en" });
    expect(plan("/en/places/mardin-ulu-camii")).toEqual({ kind: "page", locale: "en" });
    expect(plan("/tr/offline")).toEqual({ kind: "page", locale: "tr" });
  });

  it("other pages of the site are only a shell (never stored)", () => {
    expect(plan("/")).toEqual({ kind: "shell" });
    expect(plan("/xx/places/a")).toEqual({ kind: "shell" });
    expect(plan("/tr/about")).toEqual({ kind: "shell" });
    expect(plan("/tr/places")).toEqual({ kind: "shell" });
    expect(plan("/tr/places/a/b")).toEqual({ kind: "shell" });
  });

  it("the QR link", () => {
    expect(plan("/p/mardin-ulu-camii")).toEqual({ kind: "qr", slug: "mardin-ulu-camii" });
    expect(plan("/p")).toEqual({ kind: "shell" });
  });
});

describe("classifyRequest: files", () => {
  it("hashed Next.js files are cache-first", () => {
    expect(plan("/_next/static/chunks/a.js", { mode: "no-cors" })).toEqual({ kind: "static", revalidate: false });
    expect(plan("/_next/static/media/font.woff2", { mode: "cors" })).toEqual({ kind: "static", revalidate: false });
  });

  it("icons and the manifest are served at once and refreshed in the background", () => {
    expect(plan("/icons/icon-192.png", { mode: "no-cors" })).toEqual({ kind: "static", revalidate: true });
    expect(plan("/manifest.webmanifest", { mode: "cors" })).toEqual({ kind: "static", revalidate: true });
  });

  it("our Blob audio, with or without CORS mode", () => {
    expect(plan(BLOB, { mode: "no-cors" })).toEqual({ kind: "audio" });
    expect(plan(BLOB, { mode: "cors" })).toEqual({ kind: "audio" });
  });

  it("our Blob cover photos (covers/*.webp, ADR-026), as an <img> request", () => {
    const cover = "https://abc123.public.blob.vercel-storage.com/covers/ulu-cami-XyZ.webp";
    expect(plan(cover, { mode: "no-cors" })).toEqual({ kind: "image" });
    expect(plan(cover, { mode: "cors" })).toEqual({ kind: "image" });
    expect(plan("https://abc123.public.blob.vercel-storage.com/covers/sub/a.webp", { mode: "no-cors" })).toEqual({ kind: "bypass" });
    expect(plan("https://abc123.public.blob.vercel-storage.com/covers/a.png", { mode: "no-cors" })).toEqual({ kind: "bypass" });
    expect(plan("https://evil.example/covers/a.webp", { mode: "no-cors" })).toEqual({ kind: "bypass" });
  });

  it("the admin area and the dev cover route are never handled", () => {
    expect(plan("/admin/places/x", { mode: "navigate" })).toEqual({ kind: "bypass" });
    expect(plan("/api/cover-local/a.webp", { mode: "no-cors" })).toEqual({ kind: "bypass" });
  });
});

describe("pageCachePath", () => {
  it("drops query, hash and trailing slash", () => {
    expect(pageCachePath(`${ORIGIN}/tr/places/x/?utm=1#top`)).toBe("/tr/places/x");
    expect(pageCachePath(`${ORIGIN}/tr/`)).toBe("/tr");
    expect(pageCachePath(`${ORIGIN}/`)).toBe("/");
    expect(pageCachePath("nope")).toBeNull();
  });
});

describe("isStorableResponse", () => {
  const ok: ResponseInfo = { status: 200, type: "basic", redirected: false, cacheControl: "public, max-age=0", contentType: "text/html; charset=utf-8" };

  it("keeps a plain 200 page", () => {
    expect(isStorableResponse(ok, "page")).toBe(true);
    expect(isStorableResponse({ ...ok, cacheControl: null }, "page")).toBe(true);
  });

  it("refuses errors, redirects and partial answers", () => {
    expect(isStorableResponse({ ...ok, status: 404 }, "page")).toBe(false);
    expect(isStorableResponse({ ...ok, status: 500 }, "page")).toBe(false);
    expect(isStorableResponse({ ...ok, status: 206 }, "audio")).toBe(false);
    expect(isStorableResponse({ ...ok, redirected: true }, "page")).toBe(false);
  });

  it("refuses private and no-store answers (signed-in pages)", () => {
    expect(isStorableResponse({ ...ok, cacheControl: "private, no-store" }, "page")).toBe(false);
    expect(isStorableResponse({ ...ok, cacheControl: "private, no-cache, no-store, max-age=0, must-revalidate" }, "page")).toBe(false);
    expect(isStorableResponse({ ...ok, cacheControl: "NO-STORE" }, "static")).toBe(false);
    expect(isStorableResponse({ ...ok, cacheControl: "private" }, "audio")).toBe(false);
  });

  it("a page must be HTML", () => {
    expect(isStorableResponse({ ...ok, contentType: "application/json" }, "page")).toBe(false);
    expect(isStorableResponse({ ...ok, contentType: null }, "page")).toBe(false);
  });

  it("opaque answers are never kept, cross-origin readable ones only for audio", () => {
    expect(isStorableResponse({ ...ok, type: "opaque" }, "audio")).toBe(false);
    expect(isStorableResponse({ ...ok, type: "opaque" }, "static")).toBe(false);
    expect(isStorableResponse({ ...ok, type: "cors", contentType: "audio/mpeg" }, "audio")).toBe(true);
    expect(isStorableResponse({ ...ok, type: "cors" }, "page")).toBe(false);
    expect(isStorableResponse({ ...ok, type: "cors" }, "static")).toBe(false);
  });

  it("an image must be an image, and may be readable cross-origin", () => {
    const image = { ...ok, type: "cors", contentType: "image/webp" };
    expect(isStorableResponse(image, "image")).toBe(true);
    expect(isStorableResponse({ ...image, contentType: "text/html" }, "image")).toBe(false);
    expect(isStorableResponse({ ...image, type: "opaque" }, "image")).toBe(false);
    expect(isStorableResponse({ ...image, status: 404 }, "image")).toBe(false);
  });

  it("audio must be audio", () => {
    expect(isStorableResponse({ ...ok, type: "cors", contentType: "audio/mpeg" }, "audio")).toBe(true);
    expect(isStorableResponse({ ...ok, type: "cors", contentType: "text/html" }, "audio")).toBe(false);
    expect(isStorableResponse({ ...ok, type: "cors", contentType: "application/octet-stream" }, "audio")).toBe(false);
  });

  it("static files of any content type", () => {
    expect(isStorableResponse({ ...ok, contentType: "text/javascript" }, "static")).toBe(true);
    expect(isStorableResponse({ ...ok, contentType: null, cacheControl: "public, max-age=31536000, immutable" }, "static")).toBe(true);
  });
});
