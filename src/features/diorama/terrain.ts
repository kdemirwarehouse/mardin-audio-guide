import type { PlaceCategory, PlaceLocationDTO, PlaceSummaryDTO } from "@/server/places/types";

/** Cutaway rectangular island dimensions in scene units (X = West->East, Z = North->South). */
export const ISLAND_WIDTH = 16;
export const ISLAND_DEPTH = 13;
export const ISLAND_HALF_W = ISLAND_WIDTH / 2;
export const ISLAND_HALF_D = ISLAND_DEPTH / 2;
export const ISLAND_BASE_Y = -2.35;

/** Playable old-town slope bounds where published place markers are projected. */
export const MARKER_ZONE = {
  minX: -5.4,
  maxX: 5.4,
  /** North = back of island, just below the citadel cliff. */
  minZ: -2.85,
  /** South = lower edge of the terraced hillside before the plain. */
  maxZ: 2.05,
} as const;

export const DEFAULT_PROJECTION_PADDING = 0.15;

export type TerrainZone = "citadel" | "cliff" | "old-town" | "plain";

export type CategoryArchetype =
  | "mosque"
  | "madrasa"
  | "church"
  | "mansion"
  | "fortification"
  | "caravanserai"
  | "bath"
  | "large-house";

export interface MappedDioramaPlace extends PlaceSummaryDTO {
  location: PlaceLocationDTO;
}

export interface ProjectedPlace {
  place: MappedDioramaPlace;
  x: number;
  y: number;
  z: number;
  archetype: CategoryArchetype;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Validates finite WGS84 coordinates. */
export function isValidDioramaCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/**
 * Computes the deterministic terrain elevation at (x, z) on Mardin's south-facing hillside.
 *
 * Orientation:
 * - `-Z` (north, back of the island): rocky citadel summit plateau (~3.6 units high)
 * - middle `-Z..+Z`: cascading old-town terraces facing south toward the viewer
 * - `+Z` (south, front of the island): gently flattening Mesopotamian plain (~0.05..0.28)
 */
export function getTerrainHeight(x: number, z: number): number {
  const cx = clamp(x, -ISLAND_HALF_W, ISLAND_HALF_W);
  const cz = clamp(z, -ISLAND_HALF_D, ISLAND_HALF_D);
  const nx = cx / ISLAND_HALF_W; // -1 (west) .. +1 (east)

  // Subtle natural ridge undulation along east-west axis (slightly higher near center ridge)
  const ridgeArch = (1 - nx * nx * 0.42) * 0.42;
  const microUndulation =
    Math.sin(cx * 0.55 + 0.4) * 0.08 +
    Math.cos(cx * 0.32 - cz * 0.48) * 0.07;

  // Northern citadel crag plateau (z in [-6.5, -3.75])
  const citadelFactor = 1 - smoothstep(-4.45, -3.55, cz);
  const citadelMesa = 3.25 + ridgeArch * 0.72 + Math.cos(nx * Math.PI * 0.75) * 0.25;

  // Main south-facing old-town slope (z from -3.75 down to +2.75)
  const slopeT = 1 - smoothstep(-3.75, 2.75, cz); // 1 at upper town, 0 at foot of hill
  const curvedSlope = Math.pow(slopeT, 1.32) * 2.55;

  // Gentle terrace shelves carved into the hillside so cubic houses step down cleanly
  const terracePhase = (cz + 3.6) * 1.15;
  const terraceWave =
    (Math.sin(terracePhase * Math.PI * 2) / (Math.PI * 2)) * 0.13 *
    smoothstep(-3.6, -2.6, cz) *
    (1 - smoothstep(1.9, 2.8, cz));

  // Mesopotamian plain (z > 2.4): low gentle earth apron fading toward the southern edge
  const plainFade = 1 - smoothstep(2.4, ISLAND_HALF_D, cz);
  const plainBase = 0.06 + plainFade * 0.18 + Math.sin(cx * 0.42 + cz * 0.35) * 0.03;

  const hillsideHeight =
    plainBase +
    curvedSlope +
    ridgeArch * (0.28 + slopeT * 0.72) +
    terraceWave +
    microUndulation * (0.35 + slopeT * 0.65);

  const combined = hillsideHeight * (1 - citadelFactor) + citadelMesa * citadelFactor;

  // Slight natural rounding on the outer 0.6u rim of the rocky plateau
  const backDrop = smoothstep(-ISLAND_HALF_D, -ISLAND_HALF_D + 0.75, cz);
  const finalHeight = combined * (0.86 + 0.14 * backDrop);

  return Math.max(0.03, finalHeight);
}

/** Classifies a point on the island surface for vertex coloring and procedural placement. */
export function getTerrainZone(x: number, z: number): TerrainZone {
  const h = getTerrainHeight(x, z);
  if (z <= -4.35 && h >= 3.1) return "citadel";
  if (z <= -3.35) return "cliff";
  if (z <= 2.35) return "old-town";
  return "plain";
}

/**
 * Maps each `PlaceCategory` to a generic low-poly silhouette archetype.
 * Never replicates specific named monuments — purely schematic forms for legibility.
 */
export function getCategoryArchetype(category: PlaceCategory): CategoryArchetype {
  switch (category) {
    case "MOSQUE":
      return "mosque";
    case "MADRASA":
      return "madrasa";
    case "CHURCH":
    case "MONASTERY":
      return "church";
    case "MANSION":
      return "mansion";
    case "FORTIFICATION":
      return "fortification";
    case "CARAVANSERAI":
      return "caravanserai";
    case "BATH":
      return "bath";
    case "MUSEUM":
    case "OTHER":
      return "large-house";
  }
}

/**
 * Projects published places with valid coordinates linearly onto the old-town hillside.
 *
 * - Places with `location === null` or invalid coordinates are omitted (shown only in the list).
 * - Adds `padding` (~15%) margin around the bounding box of all valid places.
 * - North (`maxLat`) maps toward `-Z` (back of the island); South (`minLat`) maps toward `+Z`.
 * - West (`minLng`) maps toward `-X`; East (`maxLng`) maps toward `+X`.
 * - Elevation `y` is sampled from `getTerrainHeight(x, z)`.
 */
export function projectPlacesToIsland(
  places: readonly PlaceSummaryDTO[],
  padding: number = DEFAULT_PROJECTION_PADDING
): ProjectedPlace[] {
  const valid: MappedDioramaPlace[] = [];
  for (const place of places) {
    if (
      place.location &&
      isValidDioramaCoordinate(place.location.latitude, place.location.longitude)
    ) {
      valid.push({ ...place, location: place.location });
    }
  }

  if (valid.length === 0) return [];

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const item of valid) {
    const { latitude, longitude } = item.location;
    if (latitude < minLat) minLat = latitude;
    if (latitude > maxLat) maxLat = latitude;
    if (longitude < minLng) minLng = longitude;
    if (longitude > maxLng) maxLng = longitude;
  }

  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;
  const safePad = clamp(padding, 0, 0.4);

  const paddedMinLat = minLat - latSpan * safePad;
  const paddedMaxLat = maxLat + latSpan * safePad;
  const paddedMinLng = minLng - lngSpan * safePad;
  const paddedMaxLng = maxLng + lngSpan * safePad;

  const paddedLatSpan = paddedMaxLat - paddedMinLat;
  const paddedLngSpan = paddedMaxLng - paddedMinLng;

  const centerX = (MARKER_ZONE.minX + MARKER_ZONE.maxX) / 2;
  const centerZ = (MARKER_ZONE.minZ + MARKER_ZONE.maxZ) / 2;

  return valid.map((place) => {
    const u =
      paddedLngSpan > 1e-9
        ? (place.location.longitude - paddedMinLng) / paddedLngSpan
        : 0.5;
    // Higher latitude (north) => smaller Z (back of island)
    const vNorth =
      paddedLatSpan > 1e-9
        ? (paddedMaxLat - place.location.latitude) / paddedLatSpan
        : 0.5;

    const x =
      paddedLngSpan > 1e-9
        ? MARKER_ZONE.minX + u * (MARKER_ZONE.maxX - MARKER_ZONE.minX)
        : centerX;
    const z =
      paddedLatSpan > 1e-9
        ? MARKER_ZONE.minZ + vNorth * (MARKER_ZONE.maxZ - MARKER_ZONE.minZ)
        : centerZ;
    const y = getTerrainHeight(x, z);

    return {
      place,
      x,
      y,
      z,
      archetype: getCategoryArchetype(place.category),
    };
  });
}
