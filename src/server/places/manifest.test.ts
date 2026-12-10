import { describe, expect, test } from "vitest";
import { manifestVersion, toManifestEntry } from "./manifest";
import type { PlaceDetailDTO } from "./types";

const place: PlaceDetailDTO = {
  slug: "ulu-cami",
  locale: "tr",
  title: "Ulu Cami",
  summary: "Eski cami",
  period: "12. yüzyıl",
  category: "MOSQUE",
  coverImageUrl: null,
  location: { latitude: 37.31, longitude: 40.74 },
  isMachineTranslated: false,
  body: "Metin.",
  builtYearFrom: null,
  builtYearTo: null,
  audio: { url: "https://x.public.blob.vercel-storage.com/tts/ulu-cami-ab12.mp3", durationMs: 61_000 },
  sources: [
    { type: "BOOK", title: "Kaynak", author: null, publisher: null, year: null, url: null, locator: null, note: null },
  ],
  publishedAt: "2026-01-01T00:00:00.000Z",
};

describe("toManifestEntry", () => {
  test("describes the page path, title and audio", () => {
    expect(toManifestEntry(place)).toEqual({
      slug: "ulu-cami",
      locale: "tr",
      path: "/tr/places/ulu-cami",
      title: "Ulu Cami",
      version: manifestVersion(place),
      audio: { url: place.audio!.url, durationMs: 61_000 },
      coverImageUrl: null,
    });
  });

  test("lists the cover photo only when it is a cover file of our Blob store (ADR-026)", () => {
    const cover = "https://x.public.blob.vercel-storage.com/covers/ulu-cami-ab12.webp";
    expect(toManifestEntry({ ...place, coverImageUrl: cover }).coverImageUrl).toBe(cover);
    expect(toManifestEntry({ ...place, coverImageUrl: "/api/cover-local/x.webp" }).coverImageUrl).toBeNull();
    expect(toManifestEntry({ ...place, coverImageUrl: "https://evil.example/covers/x.webp" }).coverImageUrl).toBeNull();
  });

  test("a place without public audio has audio: null", () => {
    expect(toManifestEntry({ ...place, audio: null }).audio).toBeNull();
  });

  test("uses the locale of the text in the path", () => {
    expect(toManifestEntry({ ...place, locale: "en" }).path).toBe("/en/places/ulu-cami");
  });
});

describe("manifestVersion", () => {
  test("is stable for the same content", () => {
    expect(manifestVersion(place)).toBe(manifestVersion({ ...place }));
    expect(manifestVersion(place)).toMatch(/^[0-9a-f]{16}$/);
  });

  const changes: [string, Partial<PlaceDetailDTO>][] = [
    ["the text", { body: "Düzeltilmiş metin." }],
    ["the title", { title: "Ulu Camii" }],
    ["the audio", { audio: { url: "https://x.public.blob.vercel-storage.com/tts/ulu-cami-cd34.mp3", durationMs: 61_000 } }],
    ["the audio being hidden", { audio: null }],
    ["the sources", { sources: [] }],
    ["the cover photo", { coverImageUrl: "https://x.public.blob.vercel-storage.com/covers/ulu-cami-ab12.webp" }],
    ["the cover alt text", { coverImageAlt: "Taş cephe" }],
    ["the cover credit", { coverImageCredit: "Foto: A" }],
    ["the machine-translation label", { isMachineTranslated: true }],
  ];

  test.each(changes)("changes when %s changes", (_name, change) => {
    expect(manifestVersion({ ...place, ...change })).not.toBe(manifestVersion(place));
  });
});
