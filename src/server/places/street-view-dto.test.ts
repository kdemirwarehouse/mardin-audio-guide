import { describe, expect, test } from "vitest";
import { toDetail, toSummary, type PlaceTranslationRow } from "./internal";

const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const NONE = {
  streetViewPanoId: null,
  streetViewLatitude: null,
  streetViewLongitude: null,
  streetViewHeading: null,
  streetViewPitch: null,
  streetViewFov: null,
};

/** Prisma gives Decimal objects for the coordinates; their string form is the number. */
const decimal = (text: string) => ({ toString: () => text });

function row(placeColumns: Record<string, unknown>, locale = "tr"): PlaceTranslationRow {
  return {
    title: "Ulu Cami",
    summary: null,
    period: null,
    origin: "HUMAN",
    locale,
    body: "Metin.",
    status: "PUBLISHED",
    audioUrl: null,
    audioTextHash: null,
    publishedAt: new Date("2026-12-01T00:00:00Z"),
    updatedAt: new Date("2026-12-01T00:00:00Z"),
    place: { slug: "ulu-cami", category: "MOSQUE", latitude: null, longitude: null, builtYearFrom: null, builtYearTo: null, images: [], sources: [], ...NONE, ...placeColumns },
  } as unknown as PlaceTranslationRow;
}

describe("toSummary / toDetail: Street View (T33)", () => {
  test("a place with no point: streetView is null (so there is no button)", () => {
    expect(toSummary(row({}), "tr").streetView).toBeNull();
    expect(toDetail(row({}), "tr").streetView).toBeNull();
  });

  test("a stored point comes out as plain numbers, in every language alike", () => {
    const columns = {
      streetViewPanoId: PANO,
      streetViewLatitude: decimal("37.311248"),
      streetViewLongitude: decimal("40.734311"),
      streetViewHeading: 262.35,
      streetViewPitch: -0.28,
      streetViewFov: 75,
    };
    const expected = { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 };
    expect(toSummary(row(columns), "tr").streetView).toEqual(expected);
    expect(toDetail(row(columns, "en"), "en").streetView).toEqual(expected);
  });

  test("a panorama id alone, or a coordinate pair alone, is enough", () => {
    expect(toSummary(row({ streetViewPanoId: PANO }), "tr").streetView).toMatchObject({ panoId: PANO, latitude: null });
    expect(toSummary(row({ streetViewLatitude: decimal("37.3"), streetViewLongitude: decimal("40.7") }), "tr").streetView).toMatchObject({ latitude: 37.3, longitude: 40.7 });
  });

  test("values that cannot show anything (angles only, one coordinate) stay out of the public data", () => {
    expect(toSummary(row({ streetViewHeading: 10, streetViewFov: 80 }), "tr").streetView).toBeNull();
    expect(toSummary(row({ streetViewLatitude: decimal("37.3") }), "tr").streetView).toBeNull();
  });

  test("the place's own coordinates are not mixed up with the camera point", () => {
    const dto = toSummary(row({ latitude: decimal("37.1"), longitude: decimal("40.1"), streetViewLatitude: decimal("37.2"), streetViewLongitude: decimal("40.2") }), "tr");
    expect(dto.location).toEqual({ latitude: 37.1, longitude: 40.1 });
    expect(dto.streetView).toMatchObject({ latitude: 37.2, longitude: 40.2 });
  });
});
