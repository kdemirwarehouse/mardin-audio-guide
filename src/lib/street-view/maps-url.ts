// A plain Google Maps link that opens a Street View point (T33b, ADR-029). The free way: it needs no API key, no Cloud project
// and no billing account ("Maps URLs", developers.google.com/maps/documentation/urls). On a phone it opens the Google Maps app
// when that is installed, otherwise the browser. Nothing is embedded in our page: the visitor leaves for Google on purpose.
import { STREET_VIEW_LIMITS, PANO_ID_PATTERN, hasStreetView, type StreetViewPoint } from "./types";

const MAPS_URL_BASE = "https://www.google.com/maps/@?api=1&map_action=pano";

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** `37.3` -> "37.3"; never in exponent form, at most six decimals. */
function formatNumber(value: number): string {
  return String(Number(value.toFixed(6)));
}

/**
 * `https://www.google.com/maps/@?api=1&map_action=pano`, then `&pano=…` when there is a panorama id AND `&viewpoint=lat,lng` when
 * there are coordinates (both, as in the Embed address: Google uses the viewpoint only when it cannot find the pano), then
 * `&heading=…&pitch=…&fov=…` for each one that is set. Values are put into the ranges Maps URLs accepts (heading -180..360,
 * pitch -90..90, fov 10..100). `null` when the point cannot show anything.
 */
export function buildStreetViewMapsUrl(point: StreetViewPoint | null | undefined): string | null {
  if (!hasStreetView(point)) return null;

  const parts: string[] = [];
  if (point.panoId !== null && PANO_ID_PATTERN.test(point.panoId)) {
    parts.push(`pano=${encodeURIComponent(point.panoId)}`);
  }
  if (point.latitude !== null && point.longitude !== null) {
    parts.push(`viewpoint=${formatNumber(point.latitude)},${formatNumber(point.longitude)}`);
  }

  const { heading, pitch, fov } = STREET_VIEW_LIMITS;
  if (point.heading !== null) parts.push(`heading=${formatNumber(clamp(point.heading, heading.min, heading.max))}`);
  if (point.pitch !== null) parts.push(`pitch=${formatNumber(clamp(point.pitch, pitch.min, pitch.max))}`);
  if (point.fov !== null) parts.push(`fov=${formatNumber(clamp(point.fov, fov.min, fov.max))}`);
  return `${MAPS_URL_BASE}&${parts.join("&")}`;
}
