import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { PlaceDetailDTO } from "@/server/places";
import { PlaceDetailView } from "./PlaceDetailView";

// The language switcher needs the Next.js app router, which does not exist in a plain render.
vi.mock("@/components/LanguageSwitcher", () => ({ LanguageSwitcher: () => null }));

const KEY = "test-embed-key"; // a placeholder, not a real key
const POINT = { panoId: "7NhGKbSm5N2tGJ5Sx2SKRg", latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 };

const place: PlaceDetailDTO = {
  slug: "ulu-cami",
  locale: "tr",
  title: "Ulu Cami",
  summary: "Eski cami",
  period: null,
  category: "MOSQUE",
  coverImageUrl: null,
  location: { latitude: 37.31, longitude: 40.74 },
  isMachineTranslated: false,
  body: "Metin.",
  builtYearFrom: null,
  builtYearTo: null,
  audio: null,
  sources: [{ type: "BOOK", title: "Kaynak", author: null, publisher: null, year: null, url: null, locator: null, note: null }],
  publishedAt: "2026-01-01T00:00:00.000Z",
  streetView: POINT,
};

function render(overrides: Partial<PlaceDetailDTO>, locale: "tr" | "en" = "tr"): string {
  return renderToStaticMarkup(<PlaceDetailView place={{ ...place, locale, ...overrides }} locale={locale} />);
}

afterEach(() => vi.unstubAllEnvs());

describe("PlaceDetailView: Street View button (T33)", () => {
  test("a place with a point and a key shows the button and the note, and loads nothing from Google", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", KEY);
    const html = render({});
    expect(html).toContain("Sokak görünümü");
    expect(html).toContain("Görüntü Google Street View&#x27;dan yüklenecek.");
    expect(html).not.toContain("<iframe");
    expect(html).not.toContain("google.com/maps/embed");
    // It sits with the other actions: after the sources, before the directions link.
    expect(html.indexOf("Sokak görünümü")).toBeGreaterThan(html.indexOf("Kaynaklar"));
    expect(html.indexOf("Sokak görünümü")).toBeLessThan(html.indexOf("yol tarifi al"));
  });

  test("English page", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", KEY);
    const html = render({}, "en");
    expect(html).toContain(">Street view<");
    expect(html).toContain("The image will load from Google Street View.");
  });

  test("no key: the page has no Street View button and no mention of it", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "");
    const html = render({});
    expect(html).not.toContain("Sokak görünümü");
    expect(html).not.toContain("Street View");
    expect(html).toContain("Ulu Cami"); // the rest of the page is unchanged
  });

  test("no point: no button even with a key", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", KEY);
    expect(render({ streetView: null })).not.toContain("Sokak görünümü");
    expect(render({ streetView: undefined })).not.toContain("Sokak görünümü");
  });
});
