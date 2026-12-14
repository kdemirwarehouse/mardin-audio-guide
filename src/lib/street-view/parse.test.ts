import { describe, expect, test } from "vitest";
import { STREET_VIEW_LINK_MESSAGES, parseStreetViewLink } from "./parse";

// The links below have the shape Google Maps puts in the address bar. The coordinates are around Mardin and the panorama
// ids are made-up placeholders of the right length and alphabet (22 characters; `AF1Qip…` for a user's photo sphere).
const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const SPHERE = "AF1QipPlaceholderPhotoSphereId0123456789ab";

/** The long link a person copies from the address bar while Street View is open. */
const LONG_LINK = `https://www.google.com/maps/@37.3112481,40.7343106,3a,75y,262.35h,90.28t/data=!3m7!1e1!3m5!1s${PANO}!2e0!7i16384!8i8192?entry=ttu&g_ep=EgoyMDI0MTIwOS4wIKXMDSoASAFQAw%3D%3D`;

function point(link: string) {
  const result = parseStreetViewLink(link);
  if (!result.ok) throw new Error(`expected a point, got ${result.problem}`);
  return result.point;
}

function problemOf(link: string) {
  const result = parseStreetViewLink(link);
  if (result.ok) throw new Error("expected a problem");
  return result.problem;
}

describe("parseStreetViewLink: the long link", () => {
  test("reads position, heading, field of view and the panorama id", () => {
    expect(point(LONG_LINK)).toEqual({
      panoId: PANO,
      latitude: 37.311248,
      longitude: 40.734311,
      heading: 262.35,
      pitch: 0.28, // tilt 90.28 is a hair above the horizon: pitch = tilt - 90
      fov: 75,
    });
  });

  test("tilt becomes the Embed API's pitch (pitch = tilt - 90): 90 = horizon = 0, 0 = straight down = -90, 180 = straight up = 90", () => {
    const at = (tilt: number) => point(`https://www.google.com/maps/@37.31,40.73,3a,75y,10h,${tilt}t/data=!3m4!1e1!3m2!1s${PANO}!2e0`).pitch;
    expect(at(90)).toBe(0);
    expect(at(0)).toBe(-90);
    expect(at(180)).toBe(90);
    expect(at(110)).toBe(20); // above the horizon: looking up
    expect(at(70)).toBe(-20); // below the horizon: looking down
  });

  test("a link with a place name in front of the @ part", () => {
    const link = `https://www.google.com/maps/place/Mardin+Ulu+Camii/@37.3101,40.738,3a,90y,12.5h,100t/data=!3m6!1e1!3m4!1s${PANO}!2e0!7i16384!8i8192`;
    expect(point(link)).toMatchObject({ panoId: PANO, latitude: 37.3101, longitude: 40.738, heading: 12.5, pitch: 10, fov: 90 });
  });

  test("a photo sphere of a user: the id starts with AF1Qip and the data part carries a thumbnail address", () => {
    const link = `https://www.google.com/maps/@37.3105,40.7352,3a,75y,350.12h,95.4t/data=!3m8!1e1!3m6!1s${SPHERE}!2e10!3e11!6shttps:%2F%2Flh3.googleusercontent.com%2Fp%2F${SPHERE}%3Dw203-h100-k-no-pi-0-ya350-ro0-fo100!7i16384!8i8192`;
    expect(point(link)).toMatchObject({ panoId: SPHERE, latitude: 37.3105, longitude: 40.7352, heading: 350.12, pitch: 5.4 });
  });

  test("without the data part there is no panorama id: the coordinates are what is left", () => {
    expect(point("https://www.google.com/maps/@37.3118631,40.7351469,3a,75y,262.35h,90.28t")).toMatchObject({
      panoId: null,
      latitude: 37.311863,
      longitude: 40.735147,
    });
  });

  test("Google leaves the heading out when it is 0: the heading stays empty instead of being guessed", () => {
    expect(point(`https://www.google.com/maps/@37.31,40.73,3a,90y,90t/data=!3m4!1e1!3m2!1s${PANO}!2e0`)).toMatchObject({
      heading: null,
      pitch: 0,
      fov: 90,
    });
  });

  test("a bare 3a with no angles still gives the position", () => {
    expect(point("https://www.google.com/maps/@37.31,40.73,3a")).toEqual({
      panoId: null,
      latitude: 37.31,
      longitude: 40.73,
      heading: null,
      pitch: null,
      fov: null,
    });
  });

  test("a place id (!1s0x…:0x…) in the data part is not taken for a panorama id", () => {
    const link = `https://www.google.com/maps/place/Mardin/@37.31,40.73,3a,75y,10h,90t/data=!4m6!3m5!1s0x1234abcd5678ef90:0x0fedcba987654321!8m2!3d37.31!4d40.73!3m4!1e1!3m2!1s${PANO}!2e0`;
    expect(point(link).panoId).toBe(PANO);
    const onlyPlace = "https://www.google.com/maps/place/Mardin/@37.31,40.73,3a,75y,10h,90t/data=!4m2!3m1!1s0x1234abcd5678ef90:0x0fedcba987654321";
    expect(point(onlyPlace).panoId).toBeNull();
  });

  test("a link whose ! characters were percent-encoded when it was copied", () => {
    const link = `https://www.google.com/maps/@37.31,40.73,3a,75y,262.35h,90.28t/data=%213m7%211e1%213m5%211s${PANO}%212e0%217i16384%218i8192`;
    expect(point(link).panoId).toBe(PANO);
  });

  test("country domains, maps.google.com, http, surrounding blanks and a missing https://", () => {
    const tail = "@37.31,40.73,3a,75y,262.35h,90.28t";
    for (const link of [
      `https://www.google.com.tr/maps/${tail}`,
      `https://www.google.de/maps/${tail}`,
      `https://maps.google.com/maps/${tail}`,
      `http://www.google.com/maps/${tail}`,
      `  https://www.google.com/maps/${tail}\n`,
      `www.google.com/maps/${tail}`,
      `google.com/maps/${tail}`,
    ]) {
      expect(point(link), link).toMatchObject({ latitude: 37.31, longitude: 40.73, heading: 262.35 });
    }
  });

  test("odd values are put into the range the embed accepts", () => {
    const at = (rest: string) => point(`https://www.google.com/maps/@37.31,40.73,3a,${rest}`);
    expect(at("120y,10h,90t").fov).toBe(100);
    expect(at("5y,10h,90t").fov).toBe(10);
    expect(at("75y,450h,90t").heading).toBe(90);
    expect(at("75y,-30h,90t").heading).toBe(330);
    expect(at("75y,10h,-40t").pitch).toBe(-90);
    expect(at("75y,10h,400t").pitch).toBe(90);
  });
});

describe("parseStreetViewLink: the documented Maps URLs link", () => {
  test("map_action=pano with viewpoint, heading, pitch, fov and pano", () => {
    const link = `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.3112,40.7343&heading=262&pitch=-4&fov=80&pano=${PANO}`;
    expect(point(link)).toEqual({ panoId: PANO, latitude: 37.3112, longitude: 40.7343, heading: 262, pitch: -4, fov: 80 });
  });

  test("a panorama id alone is enough; so are coordinates alone", () => {
    expect(point(`https://www.google.com/maps/@?api=1&map_action=pano&pano=${PANO}`)).toMatchObject({ panoId: PANO, latitude: null });
    expect(point("https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=37.31,40.73")).toMatchObject({ panoId: null, latitude: 37.31 });
  });

  test("map_action=pano with neither is not a Street View point", () => {
    expect(problemOf("https://www.google.com/maps/@?api=1&map_action=pano")).toBe("not-street-view");
  });
});

describe("parseStreetViewLink: what is refused, and why", () => {
  test("shortened links are refused with a message that asks for the long link (they are never opened)", () => {
    for (const link of ["https://maps.app.goo.gl/AbCdEfGh12345678", "https://goo.gl/maps/AbCdEfGh12345678", "maps.app.goo.gl/AbCdEfGh12345678", "https://g.co/kgs/abc123"]) {
      const result = parseStreetViewLink(link);
      expect(result, link).toMatchObject({ ok: false, problem: "short-link" });
      if (!result.ok) {
        expect(result.message).toBe(STREET_VIEW_LINK_MESSAGES["short-link"]);
        expect(result.message).toMatch(/uzun bağlantı/);
      }
    }
  });

  test("an ordinary map link (zoom, not 3a) is not Street View", () => {
    expect(problemOf("https://www.google.com/maps/@37.3118631,40.7351469,17z")).toBe("not-street-view");
    expect(problemOf("https://www.google.com/maps/place/Mardin/@37.3,40.7,14z/data=!3m1!4b1!4m6!3m5!1s0x1234abcd5678ef90:0x0fedcba987654321!8m2!3d37.3!4d40.7")).toBe("not-street-view");
    expect(problemOf("https://www.google.com/maps")).toBe("not-street-view");
  });

  test("coordinates that cannot exist are not a point", () => {
    expect(problemOf("https://www.google.com/maps/@95.5,40.73,3a,75y,10h,90t")).toBe("not-street-view");
    expect(problemOf("https://www.google.com/maps/@37.31,200.5,3a,75y,10h,90t")).toBe("not-street-view");
  });

  test("other sites, look-alike hosts, other Google services and non-links", () => {
    for (const link of [
      "https://example.com/maps/@37.31,40.73,3a,75y,10h,90t",
      "https://www.google.com.evil.example/maps/@37.31,40.73,3a,75y,10h,90t",
      "https://evilgoogle.com/maps/@37.31,40.73,3a,75y,10h,90t",
      "https://www.google.com/search?q=%4037.31,40.73,3a",
      "javascript:alert(1)",
      "ftp://www.google.com/maps/@37.31,40.73,3a,75y,10h,90t",
      "merhaba",
      "37.31, 40.73",
    ]) {
      expect(problemOf(link), link).toBe("not-google-maps");
    }
  });

  test("empty input", () => {
    expect(problemOf("")).toBe("empty");
    expect(problemOf("   \n ")).toBe("empty");
  });

  test("every problem has a Turkish message", () => {
    for (const message of Object.values(STREET_VIEW_LINK_MESSAGES)) expect(message.length).toBeGreaterThan(20);
  });
});
