import { describe, expect, test } from "vitest";
import {
  ANDROID_MAPS_PACKAGE,
  ANDROID_STREET_VIEW_SCHEME,
  buildStreetViewAndroidIntentUrl,
  fovToAndroidStreetViewZoom,
  isAndroidUserAgent,
  pitchToAndroidStreetViewTilt,
  resolveStreetViewMapsLink,
} from "./android-intent";
import { buildStreetViewMapsUrl } from "./maps-url";
import { EMPTY_STREET_VIEW, type StreetViewPoint } from "./types";

const PANO = "ghdbOKiz8IN9L-4wZ1bysw";
const REAL_POINT: StreetViewPoint = {
  panoId: PANO,
  latitude: 37.307418,
  longitude: 40.720014,
  heading: 337.11,
  pitch: 3.59,
  fov: 75,
};

const CHROME_ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const BRAVE_ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
const FIREFOX_ANDROID_UA = "Mozilla/5.0 (Android 14; Mobile; rv:132.0) Gecko/132.0 Firefox/132.0";
const DESKTOP_CHROME_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const IOS_SAFARI_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.6 Mobile/15E148 Safari/604.1";

/** Mimics AOSP `Intent.parseUriInternal` on an `intent:` URI so tests verify the exact URI Android hands to Google Maps. */
function parseIntentUri(intentUri: string): {
  dataUri: string;
  scheme: string | null;
  pkg: string | null;
  fallbackUrl: string | null;
  rawFallback: string | null;
} {
  const hashIndex = intentUri.lastIndexOf("#Intent;");
  expect(hashIndex).toBeGreaterThan(0);
  const rawData = intentUri.slice(0, hashIndex);
  const fragment = intentUri.slice(hashIndex + "#Intent;".length);
  expect(fragment.endsWith(";end")).toBe(true);

  let scheme: string | null = null;
  let pkg: string | null = null;
  let rawFallback: string | null = null;

  for (const part of fragment.slice(0, -";end".length).split(";")) {
    const eq = part.indexOf("=");
    expect(eq).toBeGreaterThan(0);
    const key = part.slice(0, eq);
    const value = part.slice(eq + 1);
    if (key === "scheme") scheme = decodeURIComponent(value);
    else if (key === "package") pkg = decodeURIComponent(value);
    else if (key === "S.browser_fallback_url") rawFallback = value;
  }

  expect(rawData.startsWith("intent:")).toBe(true);
  const stripped = rawData.slice("intent:".length);
  const dataUri = scheme ? `${scheme}:${stripped}` : stripped;
  return {
    dataUri,
    scheme,
    pkg,
    rawFallback,
    fallbackUrl: rawFallback !== null ? decodeURIComponent(rawFallback) : null,
  };
}

describe("isAndroidUserAgent", () => {
  test("detects Android browsers (Chrome, Brave, Firefox)", () => {
    expect(isAndroidUserAgent(CHROME_ANDROID_UA)).toBe(true);
    expect(isAndroidUserAgent(BRAVE_ANDROID_UA)).toBe(true);
    expect(isAndroidUserAgent(FIREFOX_ANDROID_UA)).toBe(true);
  });

  test("returns false on desktop, iOS, and empty/missing values", () => {
    expect(isAndroidUserAgent(DESKTOP_CHROME_UA)).toBe(false);
    expect(isAndroidUserAgent(IOS_SAFARI_UA)).toBe(false);
    expect(isAndroidUserAgent("")).toBe(false);
    expect(isAndroidUserAgent(null)).toBe(false);
    expect(isAndroidUserAgent(undefined)).toBe(false);
  });
});

describe("angle conversions for google.streetview: cbp", () => {
  test("pitch -> tilt negates the sign (+pitch up becomes -tilt up, -pitch down becomes +tilt down)", () => {
    expect(pitchToAndroidStreetViewTilt(3.59)).toBe(-3.59);
    expect(pitchToAndroidStreetViewTilt(15)).toBe(-15); // Giza Pyramids example: -15 looks slightly up
    expect(pitchToAndroidStreetViewTilt(-20)).toBe(20);
    expect(pitchToAndroidStreetViewTilt(90)).toBe(-90);
    expect(pitchToAndroidStreetViewTilt(-90)).toBe(90);
    expect(pitchToAndroidStreetViewTilt(0)).toBe(0);
    expect(Object.is(pitchToAndroidStreetViewTilt(0), -0)).toBe(false);
  });

  test("pitch out of range is clamped before negating", () => {
    expect(pitchToAndroidStreetViewTilt(120)).toBe(-90);
    expect(pitchToAndroidStreetViewTilt(-120)).toBe(90);
  });

  test("fov -> zoom anchors 90 deg at 0, doubles magnification per +1 zoom, and clamps >= 0", () => {
    expect(fovToAndroidStreetViewZoom(90)).toBe(0);
    expect(fovToAndroidStreetViewZoom(100)).toBe(0); // wider than 90° clamps to default zoom 0
    expect(fovToAndroidStreetViewZoom(150)).toBe(0); // clamped to 100° first, still 0
    expect(fovToAndroidStreetViewZoom(75)).toBe(0.26);
    expect(fovToAndroidStreetViewZoom(45)).toBe(1);
    expect(fovToAndroidStreetViewZoom(22.5)).toBe(2);
    expect(fovToAndroidStreetViewZoom(10)).toBe(3.17);
    expect(fovToAndroidStreetViewZoom(5)).toBe(3.17); // clamped to min FOV 10°
    expect(Object.is(fovToAndroidStreetViewZoom(90), -0)).toBe(false);
  });
});

describe("buildStreetViewAndroidIntentUrl", () => {
  test("real place example: builds opaque google.streetview: intent targeting Maps with encoded fallback URL", () => {
    const fallback = buildStreetViewMapsUrl(REAL_POINT) as string;
    const intent = buildStreetViewAndroidIntentUrl(REAL_POINT) as string;
    const parsed = parseIntentUri(intent);

    expect(parsed.scheme).toBe(ANDROID_STREET_VIEW_SCHEME);
    expect(parsed.pkg).toBe(ANDROID_MAPS_PACKAGE);
    // No leading "//" after google.streetview: — opaque URI matches Google's Android Intents docs.
    expect(parsed.dataUri).toBe(
      `google.streetview:panoid=${PANO}&cbll=37.307418,40.720014&cbp=0,337.11,0,0.26,-3.59`,
    );
    expect(parsed.fallbackUrl).toBe(fallback);
    // Semicolons, hashes, colons, slashes, and ampersands in fallback are percent-encoded so they cannot break #Intent; parsing.
    expect(parsed.rawFallback).toBe(encodeURIComponent(fallback));
    expect(parsed.rawFallback).not.toMatch(/[;#=&/:?]/);
  });

  test("panorama id alone (no coordinates, no angles)", () => {
    const point: StreetViewPoint = { ...EMPTY_STREET_VIEW, panoId: PANO };
    const parsed = parseIntentUri(buildStreetViewAndroidIntentUrl(point) as string);

    expect(parsed.dataUri).toBe(`google.streetview:panoid=${PANO}`);
    expect(parsed.fallbackUrl).toBe(buildStreetViewMapsUrl(point));
  });

  test("coordinates alone (no panorama id, no angles)", () => {
    const point: StreetViewPoint = { ...EMPTY_STREET_VIEW, latitude: 37.311248, longitude: 40.734311 };
    const parsed = parseIntentUri(buildStreetViewAndroidIntentUrl(point) as string);

    expect(parsed.dataUri).toBe("google.streetview:cbll=37.311248,40.734311");
    expect(parsed.fallbackUrl).toBe(buildStreetViewMapsUrl(point));
  });

  test("both panorama id and coordinates without angles omit cbp", () => {
    const point: StreetViewPoint = { ...EMPTY_STREET_VIEW, panoId: PANO, latitude: 37.311248, longitude: 40.734311 };
    const parsed = parseIntentUri(buildStreetViewAndroidIntentUrl(point) as string);

    expect(parsed.dataUri).toBe(`google.streetview:panoid=${PANO}&cbll=37.311248,40.734311`);
  });

  test("wraps negative and >=360 headings into 0..360 for cbp bearing", () => {
    const neg = parseIntentUri(buildStreetViewAndroidIntentUrl({ ...REAL_POINT, heading: -90 }) as string);
    expect(neg.dataUri).toContain("&cbp=0,270,0,0.26,-3.59");

    const full = parseIntentUri(buildStreetViewAndroidIntentUrl({ ...REAL_POINT, heading: 360 }) as string);
    expect(full.dataUri).toContain("&cbp=0,0,0,0.26,-3.59");
  });

  test("leaves bearing empty when heading is null so Maps is not forced to face North", () => {
    const point: StreetViewPoint = { ...EMPTY_STREET_VIEW, latitude: 37.3, longitude: 40.7, pitch: 15 };
    const parsed = parseIntentUri(buildStreetViewAndroidIntentUrl(point) as string);

    expect(parsed.dataUri).toBe("google.streetview:cbll=37.3,40.7&cbp=0,,0,0,-15");
  });

  test("zero heading and zero pitch are still sent in cbp", () => {
    const point: StreetViewPoint = { ...EMPTY_STREET_VIEW, panoId: PANO, heading: 0, pitch: 0 };
    const parsed = parseIntentUri(buildStreetViewAndroidIntentUrl(point) as string);

    expect(parsed.dataUri).toBe(`google.streetview:panoid=${PANO}&cbp=0,0,0,0,0`);
  });

  test("unsafe panorama id is omitted; coordinates are kept, or null when there are none", () => {
    const evil = "abc&cbll=0,0#Intent;end";
    const withCoords = parseIntentUri(buildStreetViewAndroidIntentUrl({ ...REAL_POINT, panoId: evil }) as string);
    expect(withCoords.dataUri).toBe("google.streetview:cbll=37.307418,40.720014&cbp=0,337.11,0,0.26,-3.59");
    expect(withCoords.dataUri).not.toContain("panoid=");

    expect(buildStreetViewAndroidIntentUrl({ ...EMPTY_STREET_VIEW, panoId: evil })).toBeNull();
  });

  test("no usable point returns null", () => {
    expect(buildStreetViewAndroidIntentUrl(null)).toBeNull();
    expect(buildStreetViewAndroidIntentUrl(undefined)).toBeNull();
    expect(buildStreetViewAndroidIntentUrl(EMPTY_STREET_VIEW)).toBeNull();
    expect(buildStreetViewAndroidIntentUrl({ ...EMPTY_STREET_VIEW, heading: 10, pitch: 5, fov: 75 })).toBeNull();
    expect(buildStreetViewAndroidIntentUrl({ ...EMPTY_STREET_VIEW, latitude: 37.3 })).toBeNull();
  });

  test("numbers never come out in exponent form", () => {
    const point: StreetViewPoint = { ...EMPTY_STREET_VIEW, latitude: 0.000001, longitude: -0.000002 };
    const parsed = parseIntentUri(buildStreetViewAndroidIntentUrl(point) as string);
    expect(parsed.dataUri).toBe("google.streetview:cbll=0.000001,-0.000002");
  });
});

describe("resolveStreetViewMapsLink", () => {
  const mapsUrl = buildStreetViewMapsUrl(REAL_POINT) as string;
  const androidIntentUrl = buildStreetViewAndroidIntentUrl(REAL_POINT) as string;

  test("uses the Android intent URI on Android user agents", () => {
    expect(resolveStreetViewMapsLink({ mapsUrl, androidIntentUrl, userAgent: CHROME_ANDROID_UA })).toEqual({
      href: androidIntentUrl,
      opensInAndroidApp: true,
    });
    expect(resolveStreetViewMapsLink({ mapsUrl, androidIntentUrl, userAgent: BRAVE_ANDROID_UA })).toEqual({
      href: androidIntentUrl,
      opensInAndroidApp: true,
    });
  });

  test("keeps the regular Maps URL on desktop, iOS, and during SSR (empty user agent)", () => {
    for (const userAgent of [DESKTOP_CHROME_UA, IOS_SAFARI_UA, "", null, undefined]) {
      expect(resolveStreetViewMapsLink({ mapsUrl, androidIntentUrl, userAgent })).toEqual({
        href: mapsUrl,
        opensInAndroidApp: false,
      });
    }
  });

  test("falls back to the regular Maps URL if androidIntentUrl is null", () => {
    expect(resolveStreetViewMapsLink({ mapsUrl, androidIntentUrl: null, userAgent: CHROME_ANDROID_UA })).toEqual({
      href: mapsUrl,
      opensInAndroidApp: false,
    });
  });
});
