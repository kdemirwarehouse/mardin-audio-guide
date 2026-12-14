// The address of the Google Maps Embed API `streetview` iframe (T33, ADR-029).
// Docs: https://developers.google.com/maps/documentation/embed/embedding-map
import { PANO_ID_PATTERN, hasStreetView, type StreetViewPoint } from "./types";

/** The only Google origin the page ever talks to. The service worker never touches it (it only handles our own files). */
export const STREET_VIEW_EMBED_ORIGIN = "https://www.google.com";

const EMBED_BASE = `${STREET_VIEW_EMBED_ORIGIN}/maps/embed/v1/streetview`;

/**
 * The Embed API key, or `null` when none is set (then no Street View button is shown at all, and nothing fails).
 * The value is public by design: it ends up in the browser anyway, so its protection is the HTTP-referrer and API
 * restriction set on it in Google Cloud. Read with the literal name so Next.js can put it into the browser bundle.
 */
export function getStreetViewEmbedKey(): string | null {
  const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim();
  return key ? key : null;
}

/** `37.3` -> "37.3"; never in exponent form, at most six decimals. */
function formatNumber(value: number): string {
  return String(Number(value.toFixed(6)));
}

/**
 * `https://www.google.com/maps/embed/v1/streetview?key=…` followed by `&pano=…` when the point has a panorama id AND
 * `&location=lat,lng` when it has both coordinates, then `&heading=…&pitch=…&fov=…` for each one that is set.
 * Both are sent on purpose: Google does not promise that a panorama id stays valid (not beyond a user session), and the Embed
 * API uses `location` only when it cannot find the `pano` (ADR-029). `null` without a key or without a usable point.
 */
export function buildStreetViewEmbedUrl(point: StreetViewPoint | null | undefined, key: string | null | undefined): string | null {
  const apiKey = key?.trim();
  if (!apiKey || !hasStreetView(point)) return null;

  const parts = [`key=${encodeURIComponent(apiKey)}`];
  if (point.panoId !== null && PANO_ID_PATTERN.test(point.panoId)) {
    parts.push(`pano=${encodeURIComponent(point.panoId)}`);
  }
  if (point.latitude !== null && point.longitude !== null) {
    parts.push(`location=${formatNumber(point.latitude)},${formatNumber(point.longitude)}`);
  }
  if (point.heading !== null) parts.push(`heading=${formatNumber(point.heading)}`);
  if (point.pitch !== null) parts.push(`pitch=${formatNumber(point.pitch)}`);
  if (point.fov !== null) parts.push(`fov=${formatNumber(point.fov)}`);
  return `${EMBED_BASE}?${parts.join("&")}`;
}
