// Android Chrome/Brave intent URI for Google Street View (T33c, ADR-029).
//
// Why this exists: on Android, the keyless Maps URL (`https://www.google.com/maps/@?api=1&map_action=pano&…`) is often kept inside
// the mobile browser (Chrome / Brave), and mobile web Google Maps does not show Street View — only a map and "Get directions".
// Using Chrome's `intent:` syntax with the documented `google.streetview:` scheme launches the Google Maps Android app directly in
// Street View, and falls back to the Maps URL via `S.browser_fallback_url` when the app is not installed.
//
// Verified against:
// - Google Maps Intents for Android: https://developers.google.com/maps/documentation/urls/android-intents
//   `google.streetview:cbll=lat,lng&cbp=0,bearing,0,zoom,tilt` / `google.streetview:panoid=id&cbp=0,bearing,0,zoom,tilt`
//   `tilt`: -90 (straight up) .. 0 (horizon) .. 90 (straight down) — opposite sign of Maps URLs / Embed API `pitch`.
//   `zoom`: default 0, zoom 1 doubles magnification, clamped >= 0 (base FOV for zoom=0 is NOT stated in that doc; inferred as 90°
//   from Maps URLs / Embed API default `fov=90`).
// - Android Intents with Chrome (https://developer.chrome.com/docs/android/intents) & AOSP `Intent.java` (`toUri`/`parseUriInternal`):
//   `parseUriInternal` strips `"intent:"` (7 chars) and prepends `scheme + ":"`. For an opaque scheme like `google.streetview:`
//   (no `//`), the intent URI must be `intent:<data>#Intent;scheme=google.streetview;…;end` so `Intent.parseUri` reconstructs
//   `google.streetview:<data>` rather than `google.streetview://<data>`.
import { buildStreetViewMapsUrl } from "./maps-url";
import { PANO_ID_PATTERN, STREET_VIEW_LIMITS, hasStreetView, type StreetViewPoint } from "./types";

export const ANDROID_MAPS_PACKAGE = "com.google.android.apps.maps";
export const ANDROID_STREET_VIEW_SCHEME = "google.streetview";

/** Default horizontal FOV (degrees) in Maps URLs & Embed API; used as the zoom=0 reference for Android `cbp` zoom. */
const DEFAULT_FOV_DEGREES = 90;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** `37.3` -> "37.3"; never in exponent form, at most six decimals, never "-0". */
function formatNumber(value: number): string {
  const normalized = Number(value.toFixed(6));
  return String(normalized === 0 ? 0 : normalized);
}

/** Compass bearing in `[0, 360)` degrees clockwise from North. */
function wrapHeading(heading: number): number {
  const wrapped = ((heading % 360) + 360) % 360;
  const rounded = Number(wrapped.toFixed(6));
  return rounded === 360 || rounded === 0 ? 0 : rounded;
}

/**
 * True when a user-agent string reports an Android device (e.g. Chrome, Brave, Firefox, or Samsung Internet on Android).
 * Pure function so it is tested without a browser and called only on the client after hydration.
 */
export function isAndroidUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent) return false;
  return /\bAndroid\b/i.test(userAgent);
}

/**
 * Maps Embed / Maps URLs `pitch` (-90 down .. 0 horizon .. +90 up) to Android `google.streetview:` `cbp` `tilt`
 * (-90 straight up .. 0 horizon .. +90 straight down).
 * Verified from Google's Maps Intents for Android docs (e.g. Giza Pyramids example `cbp=0,30,0,0,-15`: "angles the camera slightly up").
 */
export function pitchToAndroidStreetViewTilt(pitch: number): number {
  const clamped = clamp(pitch, STREET_VIEW_LIMITS.pitch.min, STREET_VIEW_LIMITS.pitch.max);
  const tilt = Number((-clamped).toFixed(6));
  return tilt === 0 ? 0 : tilt;
}

/**
 * Maps Embed / Maps URLs horizontal `fov` (10..100°, default 90°) to Android `google.streetview:` `cbp` `zoom`.
 * Google's Android Intents doc states default zoom is 0, zoom 1 doubles magnification, and values < 0 clamp to 0,
 * without specifying the FOV of zoom 0; we anchor zoom 0 to the Maps URLs / Embed default of 90°: `max(0, log2(90 / fov))`.
 */
export function fovToAndroidStreetViewZoom(fov: number): number {
  const clamped = clamp(fov, STREET_VIEW_LIMITS.fov.min, STREET_VIEW_LIMITS.fov.max);
  const zoom = Math.max(0, Math.log2(DEFAULT_FOV_DEGREES / clamped));
  const rounded = Math.round(zoom * 100) / 100;
  return rounded === 0 ? 0 : rounded;
}

/**
 * Builds a Chrome/Android `intent:` URI targeting Google Maps (`com.google.android.apps.maps`) with the `google.streetview:`
 * scheme and `S.browser_fallback_url` set to the percent-encoded keyless Maps URL (`buildStreetViewMapsUrl`).
 * Returns `null` when the point cannot show anything.
 */
export function buildStreetViewAndroidIntentUrl(point: StreetViewPoint | null | undefined): string | null {
  const fallbackUrl = buildStreetViewMapsUrl(point);
  if (!fallbackUrl || !hasStreetView(point)) return null;

  const dataParts: string[] = [];
  if (point.panoId !== null && PANO_ID_PATTERN.test(point.panoId)) {
    dataParts.push(`panoid=${encodeURIComponent(point.panoId)}`);
  }
  if (point.latitude !== null && point.longitude !== null) {
    dataParts.push(`cbll=${formatNumber(point.latitude)},${formatNumber(point.longitude)}`);
  }

  if (point.heading !== null || point.pitch !== null || point.fov !== null) {
    const bearing = point.heading !== null ? formatNumber(wrapHeading(point.heading)) : "";
    const zoom = point.fov !== null ? formatNumber(fovToAndroidStreetViewZoom(point.fov)) : "0";
    const tilt = point.pitch !== null ? formatNumber(pitchToAndroidStreetViewTilt(point.pitch)) : "0";
    dataParts.push(`cbp=0,${bearing},0,${zoom},${tilt}`);
  }

  return [
    `intent:${dataParts.join("&")}#Intent`,
    `scheme=${ANDROID_STREET_VIEW_SCHEME}`,
    `package=${ANDROID_MAPS_PACKAGE}`,
    `S.browser_fallback_url=${encodeURIComponent(fallbackUrl)}`,
    "end",
  ].join(";");
}

export interface ResolvedStreetViewMapsLink {
  href: string;
  opensInAndroidApp: boolean;
}

/** Picks the Android intent link on Android devices and keeps the regular Maps URL everywhere else. */
export function resolveStreetViewMapsLink({
  mapsUrl,
  androidIntentUrl,
  userAgent,
}: {
  mapsUrl: string;
  androidIntentUrl: string | null;
  userAgent: string | null | undefined;
}): ResolvedStreetViewMapsLink {
  if (androidIntentUrl && isAndroidUserAgent(userAgent)) {
    return { href: androidIntentUrl, opensInAndroidApp: true };
  }
  return { href: mapsUrl, opensInAndroidApp: false };
}
