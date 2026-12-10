import { describe, expect, test } from "vitest";
import { toSummary, type PlaceTranslationRow } from "./internal";

function row(place: Record<string, unknown>, translation: Record<string, unknown> = {}): PlaceTranslationRow {
  return {
    title: "Ulu Cami",
    summary: null,
    period: null,
    origin: "HUMAN",
    coverImageAlt: "Taş cepheli cami",
    place: { slug: "ulu-cami", category: "MOSQUE", latitude: null, longitude: null, ...place },
    ...translation,
  } as unknown as PlaceTranslationRow;
}

describe("toSummary: cover photo texts (ADR-026)", () => {
  test("a place with a photo carries its alt text, credit and source link", () => {
    const dto = toSummary(
      row({ coverImageUrl: "https://a.public.blob.vercel-storage.com/covers/x.webp", coverImageCredit: "Foto: A", coverImageSourceUrl: "https://example.org/x" }),
      "tr",
    );
    expect(dto).toMatchObject({ coverImageAlt: "Taş cepheli cami", coverImageCredit: "Foto: A", coverImageSourceUrl: "https://example.org/x" });
  });

  test("a place without a photo exposes none of the photo texts, even if stale values remain in the row", () => {
    const dto = toSummary(row({ coverImageUrl: null, coverImageCredit: "Foto: A", coverImageSourceUrl: "https://example.org/x" }), "tr");
    expect(dto).toMatchObject({ coverImageUrl: null, coverImageAlt: null, coverImageCredit: null, coverImageSourceUrl: null });
  });

  test("an English row not translated yet has no alt text (the page falls back to the title)", () => {
    const dto = toSummary(row({ coverImageUrl: "/x.webp", coverImageCredit: "Foto: A" }, { coverImageAlt: null }), "en");
    expect(dto.coverImageAlt).toBeNull();
  });
});
