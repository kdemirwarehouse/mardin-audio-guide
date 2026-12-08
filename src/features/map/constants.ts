/**
 * Constants for the Mardin Audio Guide interactive map (ROADMAP T8, ADR-011).
 * Uses OpenStreetMap tiles without an API key and displays required OSM attribution.
 */

/** Historic Mardin old city center (latitude, longitude). */
export const MARDIN_CENTER: readonly [number, number] = [37.3129, 40.735];

export const DEFAULT_ZOOM = 15;
export const MIN_ZOOM = 11;
export const MAX_ZOOM = 19;
export const FIT_BOUNDS_MAX_ZOOM = 16;

/** Standard OpenStreetMap raster tile server (no API key). */
export const OSM_TILE_URL = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

/** Required OpenStreetMap attribution link. */
export const OSM_ATTRIBUTION_HTML =
  '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors';

export const GEOLOCATION_TIMEOUT_MS = 10_000;
