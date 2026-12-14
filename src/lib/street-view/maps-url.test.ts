import { describe, expect, test } from "vitest";
import { buildStreetViewMapsUrl } from "./maps-url";
import { parseStreetViewLink } from "./parse";
import { EMPTY_STREET_VIEW, type StreetViewPoint } from "./types";

const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const BASE = "https://www.google.com/maps/@?api=1&map_action=pano";

const full: StreetViewPoint = { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: 0.28, fov: 75 };

const at = (overrides: Partial<StreetViewPoint>) => buildStreetViewMapsUrl({ ...full, ...overrides });

describe("buildStreetViewMapsUrl", () => {
  test("a panorama id alone", () => {
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, panoId: PANO })).toBe(`${BASE}&pano=${PANO}`);
  });

  test("coordinates alone: viewpoint=lat,lng", () => {
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, latitude: 37.311248, longitude: 40.734311 })).toBe(`${BASE}&viewpoint=37.311248,40.734311`);
  });

  test("both: pano first, then viewpoint (Google uses the viewpoint only when it cannot find the pano)", () => {
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, panoId: PANO, latitude: 37.311248, longitude: 40.734311 })).toBe(
      `${BASE}&pano=${PANO}&viewpoint=37.311248,40.734311`,
    );
  });

  test("with heading, pitch and fov, in that order, after the position", () => {
    expect(buildStreetViewMapsUrl(full)).toBe(`${BASE}&pano=${PANO}&viewpoint=37.311248,40.734311&heading=262.35&pitch=0.28&fov=75`);
  });

  test("angles that are not set are left out; a zero angle is not 'not set'", () => {
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, panoId: PANO, fov: 90 })).toBe(`${BASE}&pano=${PANO}&fov=90`);
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, panoId: PANO, heading: 0, pitch: 0 })).toBe(`${BASE}&pano=${PANO}&heading=0&pitch=0`);
  });

  test("values at the limits of Maps URLs are kept", () => {
    expect(at({ heading: -180, pitch: -90, fov: 10 })).toContain("&heading=-180&pitch=-90&fov=10");
    expect(at({ heading: 360, pitch: 90, fov: 100 })).toContain("&heading=360&pitch=90&fov=100");
  });

  test("values outside the limits are held at the limit (heading -180..360, pitch -90..90, fov 10..100)", () => {
    expect(at({ heading: -200, pitch: -120, fov: 5 })).toContain("&heading=-180&pitch=-90&fov=10");
    expect(at({ heading: 400, pitch: 120, fov: 150 })).toContain("&heading=360&pitch=90&fov=100");
  });

  test("no usable point, no link", () => {
    expect(buildStreetViewMapsUrl(null)).toBeNull();
    expect(buildStreetViewMapsUrl(undefined)).toBeNull();
    expect(buildStreetViewMapsUrl(EMPTY_STREET_VIEW)).toBeNull();
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, heading: 10, pitch: 0, fov: 80 })).toBeNull();
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, latitude: 37.3 })).toBeNull();
  });

  test("a panorama id that could add parameters is not sent; the coordinates are used, or nothing", () => {
    const evil = "abc&api=0&x=1234567";
    expect(at({ panoId: evil })).toBe(`${BASE}&viewpoint=37.311248,40.734311&heading=262.35&pitch=0.28&fov=75`);
    expect(at({ panoId: evil, latitude: null, longitude: null })).toBeNull();
  });

  test("needs no key: nothing in the link asks for one", () => {
    const url = buildStreetViewMapsUrl(full) as string;
    expect(url).not.toMatch(/key=/i);
    expect(new URL(url).origin).toBe("https://www.google.com");
    expect(new URL(url).pathname).toBe("/maps/@");
  });

  test("numbers never come out in exponent form", () => {
    expect(buildStreetViewMapsUrl({ ...EMPTY_STREET_VIEW, latitude: 0.000001, longitude: -0.000002 })).toBe(`${BASE}&viewpoint=0.000001,-0.000002`);
  });

  test("stays far below the 2,048-character limit of Maps URLs, even with the longest panorama id", () => {
    expect((at({ panoId: "A".repeat(200) }) as string).length).toBeLessThan(400);
  });
});

describe("round trip with the link reader (parse.ts, the map_action=pano form)", () => {
  const points: [string, StreetViewPoint][] = [
    ["every value", full],
    ["a panorama id alone", { ...EMPTY_STREET_VIEW, panoId: PANO }],
    ["coordinates alone", { ...EMPTY_STREET_VIEW, latitude: 37.3, longitude: 40.7 }],
    ["position and angles, no id", { ...EMPTY_STREET_VIEW, latitude: 37.3, longitude: 40.7, heading: 12.5, pitch: -20, fov: 55 }],
    ["zero angles", { ...EMPTY_STREET_VIEW, panoId: PANO, heading: 0, pitch: 0 }],
    ["looking up and down at the limits", { ...EMPTY_STREET_VIEW, panoId: PANO, pitch: 90, fov: 100 }],
    ["a photo sphere id", { ...EMPTY_STREET_VIEW, panoId: "AF1QipPlaceholderPhotoSphereId0123456789ab", latitude: 37.31, longitude: 40.73 }],
  ];

  test.each(points)("%s: the link gives back the same point", (_name, point) => {
    const url = buildStreetViewMapsUrl(point) as string;
    expect(parseStreetViewLink(url)).toEqual({ ok: true, point });
  });

  test("a negative heading comes back as the same direction (the reader writes headings as 0..360)", () => {
    const url = buildStreetViewMapsUrl({ ...full, heading: -90 }) as string;
    const result = parseStreetViewLink(url);
    expect(result.ok && result.point.heading).toBe(270);
  });

  test("a link the reader accepts can be built again from what it read, and is the same link", () => {
    const first = buildStreetViewMapsUrl(full) as string;
    const parsed = parseStreetViewLink(first);
    if (!parsed.ok) throw new Error("expected a point");
    expect(buildStreetViewMapsUrl(parsed.point)).toBe(first);
  });
});
