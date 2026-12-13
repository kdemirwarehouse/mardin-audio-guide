import { describe, expect, it } from "vitest";
import type { PlaceCategory, PlaceSummaryDTO } from "@/server/places/types";
import { PLACE_CATEGORIES } from "@/components/categories";
import {
  getCategoryArchetype,
  getTerrainHeight,
  getTerrainZone,
  ISLAND_HALF_D,
  ISLAND_HALF_W,
  isValidDioramaCoordinate,
  MARKER_ZONE,
  projectPlacesToIsland,
} from "./terrain";

function makePlace(
  slug: string,
  category: PlaceCategory,
  location: { latitude: number; longitude: number } | null
): PlaceSummaryDTO {
  return {
    slug,
    locale: "tr",
    title: `TODO ${slug}`,
    summary: "Lorem ipsum summary",
    period: "TODO dönem",
    category,
    coverImageUrl: null,
    location,
    isMachineTranslated: false,
  };
}

describe("diorama terrain helpers", () => {
  it("models a south-facing hillside descending from the northern citadel to the southern plain", () => {
    const citadelHeight = getTerrainHeight(0, -5.2);
    const upperTownHeight = getTerrainHeight(0, -2.5);
    const lowerTownHeight = getTerrainHeight(0, 1.5);
    const plainHeight = getTerrainHeight(0, 5.5);

    expect(citadelHeight).toBeGreaterThan(upperTownHeight);
    expect(upperTownHeight).toBeGreaterThan(lowerTownHeight);
    expect(lowerTownHeight).toBeGreaterThan(plainHeight);
    expect(plainHeight).toBeGreaterThan(0);
  });

  it("is deterministic and finite across the entire island footprint", () => {
    for (let x = -ISLAND_HALF_W; x <= ISLAND_HALF_W; x += 2) {
      for (let z = -ISLAND_HALF_D; z <= ISLAND_HALF_D; z += 2) {
        const h1 = getTerrainHeight(x, z);
        const h2 = getTerrainHeight(x, z);
        expect(Number.isFinite(h1)).toBe(true);
        expect(h1).toBe(h2);
        expect(h1).toBeGreaterThan(0);
      }
    }
  });

  it("classifies northern summit as citadel and southern apron as plain", () => {
    expect(getTerrainZone(0, -5.1)).toBe("citadel");
    expect(getTerrainZone(0, -0.5)).toBe("old-town");
    expect(getTerrainZone(0, 5.2)).toBe("plain");
  });

  it("validates WGS84 coordinates strictly", () => {
    expect(isValidDioramaCoordinate(37.312, 40.735)).toBe(true);
    expect(isValidDioramaCoordinate(95, 40)).toBe(false);
    expect(isValidDioramaCoordinate(37, 190)).toBe(false);
    expect(isValidDioramaCoordinate(Number.NaN, 40)).toBe(false);
  });

  it("maps every Prisma PlaceCategory to a generic silhouette archetype", () => {
    for (const category of PLACE_CATEGORIES) {
      expect(getCategoryArchetype(category)).toBeTruthy();
    }
    expect(getCategoryArchetype("MOSQUE")).toBe("mosque");
    expect(getCategoryArchetype("MADRASA")).toBe("madrasa");
    expect(getCategoryArchetype("CHURCH")).toBe("church");
    expect(getCategoryArchetype("MONASTERY")).toBe("church");
    expect(getCategoryArchetype("MANSION")).toBe("mansion");
    expect(getCategoryArchetype("FORTIFICATION")).toBe("fortification");
    expect(getCategoryArchetype("CARAVANSERAI")).toBe("caravanserai");
    expect(getCategoryArchetype("BATH")).toBe("bath");
    expect(getCategoryArchetype("MUSEUM")).toBe("large-house");
    expect(getCategoryArchetype("OTHER")).toBe("large-house");
  });
});

describe("projectPlacesToIsland", () => {
  it("excludes places with null or invalid coordinates", () => {
    const places: PlaceSummaryDTO[] = [
      makePlace("with-coords", "MOSQUE", { latitude: 37.315, longitude: 40.735 }),
      makePlace("no-coords", "MADRASA", null),
      makePlace("bad-coords", "BATH", { latitude: Number.NaN, longitude: 40.735 }),
    ];

    const projected = projectPlacesToIsland(places);
    expect(projected).toHaveLength(1);
    expect(projected[0]?.place.slug).toBe("with-coords");
  });

  it("maps north to -Z (back of island) and east to +X with ~15% bounding-box padding", () => {
    const places: PlaceSummaryDTO[] = [
      makePlace("north-west", "FORTIFICATION", { latitude: 37.32, longitude: 40.72 }),
      makePlace("south-east", "MANSION", { latitude: 37.30, longitude: 40.76 }),
    ];

    const projected = projectPlacesToIsland(places, 0.15);
    expect(projected).toHaveLength(2);

    const nw = projected.find((p) => p.place.slug === "north-west")!;
    const se = projected.find((p) => p.place.slug === "south-east")!;

    // North has smaller Z than south; west has smaller X than east
    expect(nw.z).toBeLessThan(se.z);
    expect(nw.x).toBeLessThan(se.x);

    // 15% padding means extremes stay well inside MARKER_ZONE edges (0.15 / 1.30 ≈ 11.5% inset)
    expect(nw.x).toBeGreaterThan(MARKER_ZONE.minX + 0.8);
    expect(se.x).toBeLessThan(MARKER_ZONE.maxX - 0.8);
    expect(nw.z).toBeGreaterThan(MARKER_ZONE.minZ + 0.3);
    expect(se.z).toBeLessThan(MARKER_ZONE.maxZ - 0.3);

    // Elevation matches terrain surface at projected (x, z)
    expect(nw.y).toBeCloseTo(getTerrainHeight(nw.x, nw.z), 6);
    expect(se.y).toBeCloseTo(getTerrainHeight(se.x, se.z), 6);
  });

  it("centers a single place cleanly on the hillside without NaN", () => {
    const projected = projectPlacesToIsland([
      makePlace("solo", "CHURCH", { latitude: 37.313, longitude: 40.734 }),
    ]);

    expect(projected).toHaveLength(1);
    const solo = projected[0]!;
    expect(solo.x).toBeCloseTo((MARKER_ZONE.minX + MARKER_ZONE.maxX) / 2, 6);
    expect(solo.z).toBeCloseTo((MARKER_ZONE.minZ + MARKER_ZONE.maxZ) / 2, 6);
    expect(solo.y).toBeCloseTo(getTerrainHeight(solo.x, solo.z), 6);
  });

  it("returns an empty array when there are no published places", () => {
    expect(projectPlacesToIsland([])).toEqual([]);
  });
});
