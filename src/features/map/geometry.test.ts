import { describe, expect, it } from "vitest";
import type { PlaceSummaryDTO } from "@/server/places/types";
import {
  buildPlaceHref,
  computePlacesBounds,
  filterPlacesByCategory,
  isValidCoordinate,
  partitionPlacesByLocation,
} from "./geometry";

function makePlace(overrides: Partial<PlaceSummaryDTO> = {}): PlaceSummaryDTO {
  return {
    slug: "ornek-yapi",
    locale: "tr",
    title: "Örnek Yapı",
    summary: null,
    period: null,
    category: "MOSQUE",
    coverImageUrl: null,
    location: { latitude: 37.313, longitude: 40.735 },
    isMachineTranslated: false,
    ...overrides,
  };
}

describe("isValidCoordinate", () => {
  it("accepts valid WGS84 coordinates", () => {
    expect(isValidCoordinate(37.3129, 40.735)).toBe(true);
    expect(isValidCoordinate(-90, -180)).toBe(true);
    expect(isValidCoordinate(90, 180)).toBe(true);
  });

  it("rejects out-of-range or non-finite values", () => {
    expect(isValidCoordinate(91, 40)).toBe(false);
    expect(isValidCoordinate(37, 181)).toBe(false);
    expect(isValidCoordinate(Number.NaN, 40)).toBe(false);
    expect(isValidCoordinate(37, Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("partitionPlacesByLocation", () => {
  it("separates places with valid coordinates from null or invalid ones", () => {
    const valid = makePlace({ slug: "valid" });
    const missing = makePlace({ slug: "missing", location: null });
    const invalid = makePlace({
      slug: "invalid",
      location: { latitude: 999, longitude: 40 },
    });

    const { mapped, unmapped } = partitionPlacesByLocation([valid, missing, invalid]);
    expect(mapped.map((p) => p.slug)).toEqual(["valid"]);
    expect(unmapped.map((p) => p.slug)).toEqual(["missing", "invalid"]);
  });
});

describe("filterPlacesByCategory", () => {
  it("returns all places for ALL and filters by specific category", () => {
    const mosque = makePlace({ slug: "m", category: "MOSQUE" });
    const church = makePlace({ slug: "c", category: "CHURCH" });

    expect(filterPlacesByCategory([mosque, church], "ALL")).toHaveLength(2);
    expect(filterPlacesByCategory([mosque, church], "CHURCH").map((p) => p.slug)).toEqual([
      "c",
    ]);
  });
});

describe("computePlacesBounds", () => {
  it("returns null for empty list", () => {
    expect(computePlacesBounds([])).toBeNull();
  });

  it("computes min/max bounds across places", () => {
    const { mapped } = partitionPlacesByLocation([
      makePlace({ slug: "a", location: { latitude: 37.31, longitude: 40.73 } }),
      makePlace({ slug: "b", location: { latitude: 37.32, longitude: 40.75 } }),
    ]);
    expect(computePlacesBounds(mapped)).toEqual([
      [37.31, 40.73],
      [37.32, 40.75],
    ]);
  });
});

describe("buildPlaceHref", () => {
  it("builds localized place URLs", () => {
    expect(buildPlaceHref("tr", "test-yapi-1")).toBe("/tr/places/test-yapi-1");
    expect(buildPlaceHref("en", "test-yapi-1")).toBe("/en/places/test-yapi-1");
  });
});
