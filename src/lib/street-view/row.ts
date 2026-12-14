// Database row <-> StreetViewPoint (T33, ADR-029). One place for the six `Place.streetView*` columns, so the admin read, the
// public DTO and the admin write cannot drift apart. Relative imports and structural types on purpose: no Prisma import here.
import { hasStreetView, type StreetViewPoint } from "./types";

/** Prisma returns `Decimal` objects for the coordinate columns; `Number(...)` turns them (or a plain number) into a number. */
type NumberLike = number | { toString(): string };

export interface StreetViewColumns {
  streetViewPanoId: string | null;
  streetViewLatitude: NumberLike | null;
  streetViewLongitude: NumberLike | null;
  streetViewHeading: number | null;
  streetViewPitch: number | null;
  streetViewFov: number | null;
}

function numberOrNull(value: NumberLike | null): number | null {
  return value === null ? null : Number(value);
}

/** What is stored, as plain numbers. All six empty gives a point with all six empty (the place has no Street View). */
export function pointFromColumns(row: StreetViewColumns): StreetViewPoint {
  return {
    panoId: row.streetViewPanoId,
    latitude: numberOrNull(row.streetViewLatitude),
    longitude: numberOrNull(row.streetViewLongitude),
    heading: row.streetViewHeading,
    pitch: row.streetViewPitch,
    fov: row.streetViewFov,
  };
}

/** What visitors get: the point, or `null` when it cannot show anything (nothing stored, or only angles without a position). */
export function publicPointFromColumns(row: StreetViewColumns): StreetViewPoint | null {
  const point = pointFromColumns(row);
  return hasStreetView(point) ? point : null;
}

/** The `data` for `place.update`. */
export function columnsFromPoint(point: StreetViewPoint): {
  streetViewPanoId: string | null;
  streetViewLatitude: number | null;
  streetViewLongitude: number | null;
  streetViewHeading: number | null;
  streetViewPitch: number | null;
  streetViewFov: number | null;
} {
  return {
    streetViewPanoId: point.panoId,
    streetViewLatitude: point.latitude,
    streetViewLongitude: point.longitude,
    streetViewHeading: point.heading,
    streetViewPitch: point.pitch,
    streetViewFov: point.fov,
  };
}
