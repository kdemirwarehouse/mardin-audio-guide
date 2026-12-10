import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ManifestEntry } from "./config";
import { CACHE_AUDIO, CACHE_PAGES, CACHE_SAVED } from "./config";
import { listSaved, OfflineError, refreshSaved, removePlace, savePlace } from "./store";

const ORIGIN = "https://mag.test";
const AUDIO_A = "https://abc.public.blob.vercel-storage.com/tts/ulu-cami-aaaa1111.mp3";
const AUDIO_B = "https://abc.public.blob.vercel-storage.com/tts/ulu-cami-bbbb2222.mp3";
const COVER_A = "https://abc.public.blob.vercel-storage.com/covers/ulu-cami-cccc3333.webp";
const COVER_B = "https://abc.public.blob.vercel-storage.com/covers/ulu-cami-dddd4444.webp";
const COVER_C = "https://abc.public.blob.vercel-storage.com/covers/ulu-cami-eeee5555.webp";

// --- a tiny in-memory Cache API ------------------------------------------------------------------------------------

class FakeCache {
  readonly entries = new Map<string, { body: ArrayBuffer; init: ResponseInit }>();
  private static url(request: RequestInfo | URL): string {
    return typeof request === "string" ? request : request instanceof URL ? request.href : request.url;
  }
  async put(request: RequestInfo | URL, response: Response): Promise<void> {
    this.entries.set(FakeCache.url(request), { body: await response.arrayBuffer(), init: { status: response.status, headers: [...response.headers] } });
  }
  async match(request: RequestInfo | URL): Promise<Response | undefined> {
    const hit = this.entries.get(FakeCache.url(request));
    return hit ? new Response(hit.body.slice(0), hit.init) : undefined;
  }
  async delete(request: RequestInfo | URL): Promise<boolean> {
    return this.entries.delete(FakeCache.url(request));
  }
  async keys(): Promise<Request[]> {
    return [...this.entries.keys()].map((url) => new Request(url));
  }
  paths(): string[] {
    return [...this.entries.keys()].map((url) => url.replace(ORIGIN, ""));
  }
}

class FakeCacheStorage {
  readonly all = new Map<string, FakeCache>();
  async open(name: string): Promise<FakeCache> {
    let cache = this.all.get(name);
    if (!cache) this.all.set(name, (cache = new FakeCache()));
    return cache;
  }
  get(name: string): FakeCache {
    return this.all.get(name) ?? new FakeCache();
  }
}

// --- a fake server -------------------------------------------------------------------------------------------------

/** `new Response()` has type "default"; the worker's rules want what a real network response has. */
function network(body: BodyInit | null, init: ResponseInit & { type?: ResponseType }): Response {
  const response = new Response(body, init);
  Object.defineProperty(response, "type", { value: init.type ?? "basic" });
  return response;
}

const PAGE_HTML = (chunk: string) =>
  `<html><head><script src="/_next/static/chunks/${chunk}.js?dpl=1"></script></head><body>Ulu Cami</body></html>`;

interface Server {
  files: Map<string, () => Response>;
  requests: string[];
}

function makeServer(): Server {
  const files = new Map<string, () => Response>();
  files.set("/tr/places/ulu-cami", () => network(PAGE_HTML("app"), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "s-maxage=3600" } }));
  files.set("/tr/places/hamam", () => network(PAGE_HTML("app"), { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }));
  files.set("/_next/static/chunks/app.js", () => network('load("static/chunks/lazy.js")', { status: 200, headers: { "Content-Type": "text/javascript" } }));
  files.set("/_next/static/chunks/lazy.js", () => network("// lazy", { status: 200, headers: { "Content-Type": "text/javascript" } }));
  files.set("/_next/static/chunks/old.js", () => network("// old", { status: 200, headers: { "Content-Type": "text/javascript" } }));
  for (const audio of [AUDIO_A, AUDIO_B]) {
    files.set(audio, () => network(new Uint8Array(2048), { status: 200, type: "cors", headers: { "Content-Type": "audio/mpeg", "Content-Length": "2048" } }));
  }
  for (const cover of [COVER_A, COVER_B]) {
    files.set(cover, () => network(new Uint8Array(512), { status: 200, type: "cors", headers: { "Content-Type": "image/webp" } }));
  }
  return { files, requests: [] };
}

function entry(slug: string, version: string, audioUrl: string | null, images: string | string[] | null = null): ManifestEntry {
  const imageUrls = images === null ? [] : typeof images === "string" ? [images] : images;
  return { slug, locale: "tr", path: `/tr/places/${slug}`, title: slug, version, audio: audioUrl ? { url: audioUrl, durationMs: 1000 } : null, imageUrls };
}

let storage: FakeCacheStorage;
let server: Server;

beforeEach(() => {
  storage = new FakeCacheStorage();
  server = makeServer();
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("caches", storage);
  vi.stubGlobal("navigator", { serviceWorker: {}, onLine: true });
  vi.stubGlobal("location", { origin: ORIGIN });
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (input: RequestInfo | URL) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
      const key = raw.startsWith(ORIGIN) ? raw.slice(ORIGIN.length).split("?")[0]! : raw;
      server.requests.push(key);
      const make = server.files.get(key);
      return make ? make() : network("not found", { status: 404 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("savePlace", () => {
  it("stores the page, every file it needs (also the lazily loaded one), the audio and a record", async () => {
    const progress: number[] = [];
    const record = await savePlace(entry("ulu-cami", "v1", AUDIO_A), { onProgress: (f) => progress.push(f) });

    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).toContain("/tr/places/ulu-cami");
    expect(saved).toContain("/_next/static/chunks/app.js");
    expect(saved).toContain("/_next/static/chunks/lazy.js");
    expect(saved).toContain(AUDIO_A);
    expect(saved).toContain("/__offline/saved/tr/ulu-cami");

    expect(record).toMatchObject({ slug: "ulu-cami", version: "v1", audioUrl: AUDIO_A });
    expect(record.assets).toEqual(expect.arrayContaining(["/_next/static/chunks/app.js", "/_next/static/chunks/lazy.js"]));
    expect(record.bytes).toBeGreaterThan(2048);
    expect(await listSaved()).toHaveLength(1);
    expect(progress.at(-1)).toBe(1);
    expect(Math.max(...progress.slice(0, -1))).toBeLessThanOrEqual(1);
  });

  it("saves a place without audio", async () => {
    const record = await savePlace(entry("ulu-cami", "v1", null));
    expect(record.audioUrl).toBeNull();
    expect(storage.get(CACHE_SAVED).paths().some((path) => path.endsWith(".mp3"))).toBe(false);
  });

  it("leaves nothing half-saved when the audio fails", async () => {
    server.files.set(AUDIO_A, () => network("boom", { status: 500, type: "cors" }));
    await expect(savePlace(entry("ulu-cami", "v1", AUDIO_A))).rejects.toMatchObject({ code: "audio" });

    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).toEqual([]);
    expect(await listSaved()).toEqual([]);
  });

  it("refuses a page that must not be stored (private)", async () => {
    server.files.set("/tr/places/ulu-cami", () => network("<html></html>", { status: 200, headers: { "Content-Type": "text/html", "Cache-Control": "private, no-store" } }));
    await expect(savePlace(entry("ulu-cami", "v1", null))).rejects.toBeInstanceOf(OfflineError);
    expect(storage.get(CACHE_SAVED).paths()).toEqual([]);
  });

  it("reports an aborted save as cancelled and removes what it added", async () => {
    const controller = new AbortController();
    const fetchMock = vi.mocked(fetch);
    const original = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation(async (input, init) => {
      const raw = typeof input === "string" ? input : input instanceof URL ? input.href : (input as Request).url;
      if (raw.endsWith(".mp3")) {
        controller.abort();
        throw new DOMException("aborted", "AbortError");
      }
      return original(input, init);
    });
    await expect(savePlace(entry("ulu-cami", "v1", AUDIO_A), { signal: controller.signal })).rejects.toMatchObject({ code: "aborted" });
    expect(storage.get(CACHE_SAVED).paths()).toEqual([]);
  });

  it("re-saving a changed place switches to the new audio and deletes the old one", async () => {
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    await savePlace(entry("ulu-cami", "v2", AUDIO_B));

    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).toContain(AUDIO_B);
    expect(saved).not.toContain(AUDIO_A);
    expect((await listSaved())[0]).toMatchObject({ version: "v2", audioUrl: AUDIO_B });
  });

  it("re-uses audio the player already cached instead of downloading it again", async () => {
    const audio = await storage.open(CACHE_AUDIO);
    await audio.put(AUDIO_A, new Response(new Uint8Array(2048), { headers: { "Content-Type": "audio/mpeg" } }));
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    expect(server.requests).not.toContain(AUDIO_A);
    expect(storage.get(CACHE_SAVED).paths()).toContain(AUDIO_A);
  });
});

describe("removePlace", () => {
  it("deletes the page, the record and the audio, but keeps files another saved place still needs", async () => {
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    await savePlace(entry("hamam", "v1", null));
    await removePlace("tr", "ulu-cami");

    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).not.toContain("/tr/places/ulu-cami");
    expect(saved).not.toContain("/__offline/saved/tr/ulu-cami");
    expect(saved).not.toContain(AUDIO_A);
    // Both places use app.js and lazy.js: they stay for the place that is still saved.
    expect(saved).toContain("/_next/static/chunks/app.js");
    expect(saved).toContain("/tr/places/hamam");
    expect((await listSaved()).map((r) => r.slug)).toEqual(["hamam"]);
  });

  it("also drops the copy kept from an ordinary visit, and the audio the player cached", async () => {
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    await (await storage.open(CACHE_PAGES)).put(`${ORIGIN}/tr/places/ulu-cami`, new Response("<html></html>"));
    await (await storage.open(CACHE_AUDIO)).put(AUDIO_A, new Response(new Uint8Array(8)));
    await removePlace("tr", "ulu-cami");
    expect(storage.get(CACHE_PAGES).paths()).toEqual([]);
    expect(storage.get(CACHE_AUDIO).paths()).toEqual([]);
  });

  it("ignores a place that is not saved", async () => {
    await expect(removePlace("tr", "yok")).resolves.toBeUndefined();
  });
});

describe("refreshSaved", () => {
  it("never deletes anything when the manifest is empty (server or database trouble)", async () => {
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    const summary = await refreshSaved([]);
    expect(summary).toEqual({ updated: 0, removed: 0, failed: 0 });
    expect((await listSaved()).map((r) => r.slug)).toEqual(["ulu-cami"]);
    expect(storage.get(CACHE_SAVED).paths()).toContain(AUDIO_A);
  });

  it("deletes a place the server no longer publishes, and keeps the others", async () => {
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    await savePlace(entry("hamam", "v1", null));
    const summary = await refreshSaved([entry("hamam", "v1", null)]);

    expect(summary.removed).toBe(1);
    expect((await listSaved()).map((r) => r.slug)).toEqual(["hamam"]);
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(AUDIO_A);
  });

  it("downloads a changed place again and counts it", async () => {
    await savePlace(entry("ulu-cami", "v1", AUDIO_A));
    const summary = await refreshSaved([entry("ulu-cami", "v2", AUDIO_B)]);

    expect(summary.updated).toBe(1);
    expect((await listSaved())[0]).toMatchObject({ version: "v2", audioUrl: AUDIO_B });
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(AUDIO_A);
  });

  it("drops visited pages of places that are gone, but only when the manifest is not empty", async () => {
    const pages = await storage.open(CACHE_PAGES);
    await pages.put(`${ORIGIN}/tr/places/gone`, new Response("<html></html>"));
    await pages.put(`${ORIGIN}/tr/places/hamam`, new Response("<html></html>"));
    await pages.put(`${ORIGIN}/tr`, new Response("<html></html>"));

    await refreshSaved([]);
    expect(pages.paths()).toHaveLength(3);

    await refreshSaved([entry("hamam", "v1", null)]);
    expect(pages.paths().sort()).toEqual(["/tr", "/tr/places/hamam"]);
  });

  it("prunes build files that no cached page refers to any more", async () => {
    await savePlace(entry("ulu-cami", "v1", null));
    const saved = await storage.open(CACHE_SAVED);
    await saved.put(`${ORIGIN}/_next/static/chunks/old.js`, new Response("// old", { headers: { "Content-Type": "text/javascript" } }));

    await refreshSaved([entry("ulu-cami", "v1", null)]);

    const paths = storage.get(CACHE_SAVED).paths();
    expect(paths).not.toContain("/_next/static/chunks/old.js");
    expect(paths).toContain("/_next/static/chunks/app.js");
    expect(paths).toContain("/_next/static/chunks/lazy.js");
  });
});

describe("photos (ADR-026, ADR-027)", () => {
  it("saves the photo with the place, counts its bytes and records its URL", async () => {
    const record = await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    expect(storage.get(CACHE_SAVED).paths()).toContain(COVER_A);
    expect(record.imageUrls).toEqual([COVER_A]);
    expect(record.bytes).toBeGreaterThanOrEqual(512);
  });

  it("a place without a photo saves none", async () => {
    expect((await savePlace(entry("hamam", "v1", null))).imageUrls).toEqual([]);
  });

  it("a foreign image URL in the manifest is never downloaded", async () => {
    const record = await savePlace(entry("hamam", "v1", null, "https://evil.example/covers/x.webp"));
    expect(record.imageUrls).toEqual([]);
    expect(server.requests).not.toContain("https://evil.example/covers/x.webp");
  });

  it("a photo that cannot be downloaded does not fail the save", async () => {
    server.files.set(COVER_A, () => network("nope", { status: 500, type: "cors" }));
    const record = await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    expect(record.imageUrls).toEqual([]);
    expect(storage.get(CACHE_SAVED).paths()).toContain("/tr/places/ulu-cami");
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(COVER_A);
  });

  it("a response that is not an image is not stored", async () => {
    server.files.set(COVER_A, () => network("<html></html>", { status: 200, type: "cors", headers: { "Content-Type": "text/html" } }));
    const record = await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    expect(record.imageUrls).toEqual([]);
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(COVER_A);
  });

  it("re-saving with a replaced photo switches to the new one and deletes the old one", async () => {
    await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    await savePlace(entry("ulu-cami", "v2", null, COVER_B));
    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).toContain(COVER_B);
    expect(saved).not.toContain(COVER_A);
  });

  it("removing the photo from a place deletes the saved copy on the next save", async () => {
    await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    await savePlace(entry("ulu-cami", "v2", null, null));
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(COVER_A);
  });

  it("removing a place deletes its photo, but not one another saved place (the other language) still shows", async () => {
    await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    await savePlace({ ...entry("ulu-cami", "v1", null, COVER_A), locale: "en", path: "/tr/places/hamam" });
    await removePlace("tr", "ulu-cami");
    expect(storage.get(CACHE_SAVED).paths()).toContain(COVER_A);
    await removePlace("en", "ulu-cami");
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(COVER_A);
  });

  it("saves every photo of a place and records them in order", async () => {
    server.files.set(COVER_C, () => network("c".repeat(300), { status: 200, type: "cors", headers: { "Content-Type": "image/webp" } }));
    const record = await savePlace(entry("ulu-cami", "v1", null, [COVER_A, COVER_B, COVER_C]));
    expect(record.imageUrls).toEqual([COVER_A, COVER_B, COVER_C]);
    expect(storage.get(CACHE_SAVED).paths()).toEqual(expect.arrayContaining([COVER_A, COVER_B, COVER_C]));
  });

  it("one photo that fails is left out, the others are saved", async () => {
    server.files.set(COVER_B, () => network("nope", { status: 500, type: "cors" }));
    const record = await savePlace(entry("ulu-cami", "v1", null, [COVER_A, COVER_B]));
    expect(record.imageUrls).toEqual([COVER_A]);
  });

  it("re-saving deletes only the photos that are gone and keeps those another saved place still uses", async () => {
    await savePlace(entry("ulu-cami", "v1", null, [COVER_A, COVER_B]));
    await savePlace(entry("ulu-cami", "v2", null, [COVER_B]));
    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).toContain(COVER_B);
    expect(saved).not.toContain(COVER_A);
  });

  it("removing a place deletes all its photos", async () => {
    await savePlace(entry("ulu-cami", "v1", null, [COVER_A, COVER_B]));
    await removePlace("tr", "ulu-cami");
    const saved = storage.get(CACHE_SAVED).paths();
    expect(saved).not.toContain(COVER_A);
    expect(saved).not.toContain(COVER_B);
  });

  it("a record saved under ADR-026 (single coverUrl) is still cleaned up when it is removed or refreshed", async () => {
    await savePlace(entry("ulu-cami", "v1", null, COVER_A));
    const saved = await storage.open(CACHE_SAVED);
    const key = `${ORIGIN}/__offline/saved/tr/ulu-cami`;
    const record = JSON.parse(await (await saved.match(key))!.text());
    delete record.imageUrls;
    record.coverUrl = COVER_A;
    await saved.put(key, Response.json(record));
    await refreshSaved([entry("ulu-cami", "v2", null, [COVER_B])]);
    expect(storage.get(CACHE_SAVED).paths()).not.toContain(COVER_A);
    expect((await listSaved())[0]).toMatchObject({ imageUrls: [COVER_B] });
  });

  it("a record saved before photos existed (no imageUrls) is still read and refreshed", async () => {
    await savePlace(entry("ulu-cami", "v1", null));
    const saved = await storage.open(CACHE_SAVED);
    const key = `${ORIGIN}/__offline/saved/tr/ulu-cami`;
    const record = JSON.parse(await (await saved.match(key))!.text());
    delete record.imageUrls;
    await saved.put(key, Response.json(record));

    const summary = await refreshSaved([entry("ulu-cami", "v2", null, COVER_A)]);
    expect(summary.updated).toBe(1);
    expect((await listSaved())[0]).toMatchObject({ version: "v2", imageUrls: [COVER_A] });
  });
});
