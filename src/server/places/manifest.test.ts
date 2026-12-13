import { createHash } from "node:crypto";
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
      imageUrls: [],
    });
  });

  test("lists every photo in order, only files of our Blob store (ADR-026, ADR-027)", () => {
    const blob = (name: string) => `https://x.public.blob.vercel-storage.com/covers/${name}.webp`;
    const image = (url: string) => ({ url, alt: null, credit: "Foto: A", sourceUrl: null, width: null, height: null });
    const images = [image(blob("a-1")), image("/api/cover-local/x.webp"), image("https://evil.example/covers/x.webp"), image(blob("b-2"))];
    expect(toManifestEntry({ ...place, images }).imageUrls).toEqual([blob("a-1"), blob("b-2")]);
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
    ["the photos", { images: [{ url: "https://x.public.blob.vercel-storage.com/covers/ulu-cami-ab12.webp", alt: null, credit: "Foto: A", sourceUrl: null, width: null, height: null }] }],
    ["the cover alt text", { coverImageAlt: "Taş cephe" }],
    ["the cover credit", { coverImageCredit: "Foto: A" }],
    ["the machine-translation label", { isMachineTranslated: true }],
  ];

  test.each(changes)("changes when %s changes", (_name, change) => {
    expect(manifestVersion({ ...place, ...change })).not.toBe(manifestVersion(place));
  });

  test("does not change when the Street View point changes or appears (it is never saved offline, T33)", () => {
    const point = { panoId: "7NhGKbSm5N2tGJ5Sx2SKRg", latitude: 37.31, longitude: 40.73, heading: 10, pitch: 0, fov: 80 };
    expect(manifestVersion({ ...place, streetView: point })).toBe(manifestVersion(place));
    expect(manifestVersion({ ...place, streetView: null })).toBe(manifestVersion(place));
    expect(manifestVersion({ ...place, streetView: { ...point, heading: 200 } })).toBe(manifestVersion({ ...place, streetView: point }));
  });

  test("keeps the fingerprint layout of before T33: saved places on visitors' devices are not suddenly out of date", () => {
    const before = createHash("sha256").update(JSON.stringify(place)).digest("hex").slice(0, 16);
    expect(manifestVersion({ ...place, streetView: null })).toBe(before);
  });
});
