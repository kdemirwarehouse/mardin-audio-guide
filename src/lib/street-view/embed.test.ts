import { afterEach, describe, expect, test, vi } from "vitest";
import { buildStreetViewEmbedUrl, getStreetViewEmbedKey } from "./embed";
import { EMPTY_STREET_VIEW, hasStreetView, isEmptyStreetView, type StreetViewPoint } from "./types";

const KEY = "test-embed-key"; // a placeholder, not a real key
const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const BASE = "https://www.google.com/maps/embed/v1/streetview";

const full: StreetViewPoint = { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 };

describe("buildStreetViewEmbedUrl", () => {
  test("with a panorama id AND coordinates: both are sent, pano first (Google uses location only if the pano is not found)", () => {
    expect(buildStreetViewEmbedUrl(full, KEY)).toBe(
      `${BASE}?key=${KEY}&pano=${PANO}&location=37.311248,40.734311&heading=262.35&pitch=-0.28&fov=75`,
    );
  });

  test("a panorama id without coordinates: pano only; coordinates without an id: location only", () => {
    expect(buildStreetViewEmbedUrl({ ...full, latitude: null, longitude: null }, KEY)).toBe(
      `${BASE}?key=${KEY}&pano=${PANO}&heading=262.35&pitch=-0.28&fov=75`,
    );
  });

  test("without a panorama id: location=lat,lng", () => {
    expect(buildStreetViewEmbedUrl({ ...full, panoId: null }, KEY)).toBe(
      `${BASE}?key=${KEY}&location=37.311248,40.734311&heading=262.35&pitch=-0.28&fov=75`,
    );
  });

  test("angles that are not set are left out", () => {
    expect(buildStreetViewEmbedUrl({ ...EMPTY_STREET_VIEW, latitude: 37.31, longitude: 40.73 }, KEY)).toBe(`${BASE}?key=${KEY}&location=37.31,40.73`);
    expect(buildStreetViewEmbedUrl({ ...EMPTY_STREET_VIEW, panoId: PANO, fov: 90 }, KEY)).toBe(`${BASE}?key=${KEY}&pano=${PANO}&fov=90`);
    expect(buildStreetViewEmbedUrl({ ...EMPTY_STREET_VIEW, panoId: PANO, pitch: 0, heading: 0 }, KEY)).toBe(`${BASE}?key=${KEY}&pano=${PANO}&heading=0&pitch=0`);
  });

  test("no key (missing, empty, blank) means no address at all: the page then shows no button", () => {
    for (const key of [null, undefined, "", "   "]) expect(buildStreetViewEmbedUrl(full, key)).toBeNull();
  });

  test("no usable point means no address", () => {
    expect(buildStreetViewEmbedUrl(null, KEY)).toBeNull();
    expect(buildStreetViewEmbedUrl(undefined, KEY)).toBeNull();
    expect(buildStreetViewEmbedUrl(EMPTY_STREET_VIEW, KEY)).toBeNull();
    // Angles alone, or half a coordinate pair, do not say where to look.
    expect(buildStreetViewEmbedUrl({ ...EMPTY_STREET_VIEW, heading: 10, pitch: 0, fov: 80 }, KEY)).toBeNull();
    expect(buildStreetViewEmbedUrl({ ...EMPTY_STREET_VIEW, latitude: 37.31 }, KEY)).toBeNull();
  });

  test("a panorama id that could add parameters is not sent; the coordinates are used, or nothing", () => {
    const evil = { ...full, panoId: "abc&key=other&x=1234567" };
    expect(buildStreetViewEmbedUrl(evil, KEY)).toBe(`${BASE}?key=${KEY}&location=37.311248,40.734311&heading=262.35&pitch=-0.28&fov=75`);
    expect(buildStreetViewEmbedUrl({ ...evil, latitude: null, longitude: null }, KEY)).toBeNull();
  });

  test("the key is URL-encoded, so a stray character cannot add parameters", () => {
    expect(buildStreetViewEmbedUrl(full, "a&b=c")).toContain("key=a%26b%3Dc&pano=");
  });

  test("numbers never come out in exponent form", () => {
    const url = buildStreetViewEmbedUrl({ ...EMPTY_STREET_VIEW, latitude: 0.000001, longitude: -0.000002 }, KEY);
    expect(url).toBe(`${BASE}?key=${KEY}&location=0.000001,-0.000002`);
  });

  test("the address is on www.google.com over https and nowhere else", () => {
    const url = new URL(buildStreetViewEmbedUrl(full, KEY) as string);
    expect(url.origin).toBe("https://www.google.com");
    expect(url.pathname).toBe("/maps/embed/v1/streetview");
  });
});

describe("getStreetViewEmbedKey", () => {
  afterEach(() => vi.unstubAllEnvs());

  test("is null when the variable is missing or blank", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "");
    expect(getStreetViewEmbedKey()).toBeNull();
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", "   ");
    expect(getStreetViewEmbedKey()).toBeNull();
  });

  test("is the trimmed value when it is set", () => {
    vi.stubEnv("NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY", ` ${KEY}\n`);
    expect(getStreetViewEmbedKey()).toBe(KEY);
  });
});

describe("point helpers", () => {
  test("hasStreetView: an id, or both coordinates", () => {
    expect(hasStreetView(full)).toBe(true);
    expect(hasStreetView({ ...EMPTY_STREET_VIEW, panoId: PANO })).toBe(true);
    expect(hasStreetView({ ...EMPTY_STREET_VIEW, latitude: 1, longitude: 2 })).toBe(true);
    expect(hasStreetView({ ...EMPTY_STREET_VIEW, latitude: 1 })).toBe(false);
    expect(hasStreetView({ ...EMPTY_STREET_VIEW, panoId: "short" })).toBe(false);
    expect(hasStreetView(EMPTY_STREET_VIEW)).toBe(false);
    expect(hasStreetView(null)).toBe(false);
  });

  test("isEmptyStreetView: all six empty means the place has none", () => {
    expect(isEmptyStreetView(EMPTY_STREET_VIEW)).toBe(true);
    expect(isEmptyStreetView({ ...EMPTY_STREET_VIEW, heading: 0 })).toBe(false);
  });
});
