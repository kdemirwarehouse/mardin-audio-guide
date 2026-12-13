import { describe, expect, test } from "vitest";
import { EMPTY_FIELDS, fieldsFromPoint, pointFromFields, readPastedLink } from "./fields";
import { EMPTY_STREET_VIEW } from "./types";

const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";
const LINK = `https://www.google.com/maps/@37.3112481,40.7343106,3a,75y,262.35h,90.28t/data=!3m7!1e1!3m5!1s${PANO}!2e0!7i16384!8i8192`;

describe("fields <-> point", () => {
  test("a point shows as text, empty values as empty strings", () => {
    expect(fieldsFromPoint({ panoId: PANO, latitude: 37.3, longitude: 40.7, heading: 0, pitch: -4, fov: null })).toEqual({
      panoId: PANO,
      latitude: "37.3",
      longitude: "40.7",
      heading: "0",
      pitch: "-4",
      fov: "",
    });
    expect(fieldsFromPoint(EMPTY_STREET_VIEW)).toEqual(EMPTY_FIELDS);
  });

  test("text becomes numbers (decimal comma allowed); blank or unreadable text becomes null", () => {
    expect(pointFromFields({ panoId: ` ${PANO} `, latitude: "37,311248", longitude: " 40.734311 ", heading: "0", pitch: "abc", fov: "" })).toEqual({
      panoId: PANO,
      latitude: 37.311248,
      longitude: 40.734311,
      heading: 0,
      pitch: null,
      fov: null,
    });
    expect(pointFromFields(EMPTY_FIELDS)).toEqual(EMPTY_STREET_VIEW);
  });
});

describe("readPastedLink", () => {
  test("a Street View link fills all six fields", () => {
    const reading = readPastedLink(LINK);
    expect(reading).toMatchObject({ kind: "filled" });
    if (reading.kind === "filled") {
      expect(reading.fields).toEqual({ panoId: PANO, latitude: "37.311248", longitude: "40.734311", heading: "262.35", pitch: "-0.28", fov: "75" });
    }
  });

  test("a value the link lacks comes out empty, so an older value does not stay behind", () => {
    const reading = readPastedLink("https://www.google.com/maps/@37.31,40.73,3a,90y,90t");
    if (reading.kind !== "filled") throw new Error("expected filled");
    expect(reading.fields.panoId).toBe("");
    expect(reading.fields.heading).toBe("");
  });

  test("blank input is 'empty', not an error", () => {
    expect(readPastedLink("")).toEqual({ kind: "empty" });
    expect(readPastedLink("  \n")).toEqual({ kind: "empty" });
  });

  test("a shortened link gives the clear Turkish message that asks for the long link", () => {
    const reading = readPastedLink("https://maps.app.goo.gl/AbCdEfGh12345678");
    expect(reading.kind).toBe("problem");
    if (reading.kind === "problem") expect(reading.message).toMatch(/kısaltılmış bir bağlantı[\s\S]*uzun bağlantıyı/);
  });

  test("other text is a problem and fills nothing", () => {
    expect(readPastedLink("merhaba")).toMatchObject({ kind: "problem" });
    expect(readPastedLink("https://www.google.com/maps/@37.31,40.73,17z")).toMatchObject({ kind: "problem" });
  });
});
