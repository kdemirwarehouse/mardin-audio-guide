// A Google Street View point of a place (T33, ADR-029). Plain values only: no imports, so the admin form (browser), the
// server and the tests all use the same shapes and the same limits.

/**
 * Where the camera stands and where it looks. Every field is optional; a place with all six empty has no Street View.
 * A usable point has a `panoId`, or both `latitude` and `longitude` (see `hasStreetView`).
 */
export interface StreetViewPoint {
  /** Google panorama id (the `!1s…` part of a Street View link). Sent first; the coordinates are the fallback if Google cannot find it. */
  panoId: string | null;
  latitude: number | null;
  longitude: number | null;
  /** Degrees clockwise from north. */
  heading: number | null;
  /** Degrees, -90 (down) to 90 (up): the value the Embed API wants, NOT the `t` value of a Google Maps link. */
  pitch: number | null;
  /** Horizontal field of view in degrees; smaller = more zoom. */
  fov: number | null;
}

/** The ranges the Maps Embed API accepts for the `streetview` mode (developers.google.com/maps/documentation/embed). */
export const STREET_VIEW_LIMITS = {
  latitude: { min: -90, max: 90 },
  longitude: { min: -180, max: 180 },
  heading: { min: -180, max: 360 },
  pitch: { min: -90, max: 90 },
  fov: { min: 10, max: 100 },
} as const;

/**
 * Panorama ids are URL-safe base64 text: 22 characters for Google's own cars, much longer for photo spheres from users.
 * Anything else (spaces, `&`, `=`, `/`) is refused, so an id can never add parameters to the embed address.
 */
export const PANO_ID_PATTERN = /^[A-Za-z0-9_-]{10,200}$/;

export const EMPTY_STREET_VIEW: StreetViewPoint = {
  panoId: null,
  latitude: null,
  longitude: null,
  heading: null,
  pitch: null,
  fov: null,
};

/** True when nothing is set at all ("this place has no Street View"). */
export function isEmptyStreetView(point: StreetViewPoint): boolean {
  return Object.values(point).every((value) => value === null);
}

/** True when the embed can ask Google for a panorama: an id, or a complete coordinate pair. */
export function hasStreetView(point: StreetViewPoint | null | undefined): point is StreetViewPoint {
  if (!point) return false;
  if (point.panoId !== null && PANO_ID_PATTERN.test(point.panoId)) return true;
  return point.latitude !== null && point.longitude !== null;
}
