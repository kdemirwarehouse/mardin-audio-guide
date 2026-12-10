import { describe, expect, test } from "vitest";
import { toImages, toSummary, type PlaceTranslationRow } from "./internal";

type Img = { position: number; url: string; credit: string; sourceUrl?: string | null; alts?: { locale: string; text: string }[] };

function row(images: Img[], locale = "tr", extra: Record<string, unknown> = {}): PlaceTranslationRow {
  return {
    title: "Ulu Cami",
    summary: null,
    period: null,
    origin: "HUMAN",
    locale,
    place: {
      slug: "ulu-cami",
      category: "MOSQUE",
      latitude: null,
      longitude: null,
      images: images.map((image) => ({ sourceUrl: null, width: null, height: null, alts: [], ...image })),
    },
    ...extra,
  } as unknown as PlaceTranslationRow;
}

const A = { position: 0, url: "/a.webp", credit: "Foto: A", alts: [{ locale: "tr", text: "Taş cephe" }, { locale: "en", text: "Stone facade" }] };
const B = { position: 1, url: "/b.webp", credit: "Foto: B", sourceUrl: "https://example.org/b", alts: [{ locale: "tr", text: "Kemerli avlu" }] };
const C = { position: 2, url: "/c.webp", credit: "Foto: C" };

describe("toSummary: photos (ADR-027)", () => {
  test("no photo: no images and no cover texts", () => {
    expect(toSummary(row([]), "tr")).toMatchObject({ images: [], coverImageUrl: null, coverImageAlt: null, coverImageCredit: null, coverImageSourceUrl: null });
  });

  test("one photo: it is the cover, with the alt text of the page's language", () => {
    expect(toSummary(row([A]), "tr")).toMatchObject({ coverImageUrl: "/a.webp", coverImageAlt: "Taş cephe", coverImageCredit: "Foto: A", images: [{ url: "/a.webp", alt: "Taş cephe" }] });
    expect(toSummary(row([A], "en"), "en").coverImageAlt).toBe("Stone facade");
  });

  test("three photos: in position order whatever the order of the rows, the first is the cover", () => {
    const dto = toSummary(row([C, A, B]), "tr");
    expect(dto.images?.map((image) => image.url)).toEqual(["/a.webp", "/b.webp", "/c.webp"]);
    expect(dto).toMatchObject({ coverImageUrl: "/a.webp", coverImageCredit: "Foto: A" });
    expect(dto.images?.[1]).toMatchObject({ sourceUrl: "https://example.org/b", credit: "Foto: B" });
  });

  test("a photo not translated yet has no alt text in that language (the page falls back to the title)", () => {
    const dto = toSummary(row([A, B], "en"), "en");
    expect(dto.images?.map((image) => image.alt)).toEqual(["Stone facade", null]);
  });

  test("an empty or blank alt text counts as none", () => {
    expect(toImages(row([{ ...A, alts: [{ locale: "tr", text: "   " }] }]))[0]!.alt).toBeNull();
  });

  test("the deprecated single-cover columns are not read any more", () => {
    const dto = toSummary(row([], "tr", {}), "tr");
    (dto as unknown as Record<string, unknown>).unused = undefined;
    const stale = row([]);
    (stale.place as unknown as Record<string, unknown>).coverImageUrl = "/old.webp";
    expect(toSummary(stale, "tr").coverImageUrl).toBeNull();
  });
});
