import { describe, expect, test } from "vitest";
import { parseLinkForm, parsePlaceForm, parseSourceForm, parseStatusBody } from "./validation";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

const validPlace = {
  slug: "ulu-cami",
  category: "MOSQUE",
  latitude: "37,3128",
  longitude: "40.7357",
  builtYearFrom: "1176",
  builtYearTo: "1200",
  title: "Ulu Cami",
  summary: "",
  body: "Satır 1\r\nSatır 2\r\n",
  period: "12. yüzyıl",
};

describe("parsePlaceForm", () => {
  test("accepts a valid form and normalizes it", () => {
    const result = parsePlaceForm(form(validPlace));
    expect(result).toEqual({
      ok: true,
      value: {
        slug: "ulu-cami",
        category: "MOSQUE",
        latitude: 37.3128, // decimal comma accepted
        longitude: 40.7357,
        builtYearFrom: 1176,
        builtYearTo: 1200,
        title: "Ulu Cami",
        summary: null, // blank -> null
        body: "Satır 1\nSatır 2", // CRLF -> LF, trimmed
        period: "12. yüzyıl",
      },
    });
  });

  test("slug is lowercased and must be URL-safe", () => {
    expect(parsePlaceForm(form({ ...validPlace, slug: " Ulu-Cami " }))).toMatchObject({ ok: true, value: { slug: "ulu-cami" } });
    for (const slug of ["", "ulu cami", "ulu_cami", "-ulu", "ulu--cami", "ulu/cami", "../x"]) {
      expect(parsePlaceForm(form({ ...validPlace, slug }))).toMatchObject({ ok: false, code: "VALIDATION" });
    }
  });

  test("coordinates: range, both-or-neither", () => {
    expect(parsePlaceForm(form({ ...validPlace, latitude: "91" }))).toMatchObject({ ok: false });
    expect(parsePlaceForm(form({ ...validPlace, longitude: "181" }))).toMatchObject({ ok: false });
    expect(parsePlaceForm(form({ ...validPlace, latitude: "abc" }))).toMatchObject({ ok: false });
    expect(parsePlaceForm(form({ ...validPlace, latitude: "", longitude: "" }))).toMatchObject({
      ok: true,
      value: { latitude: null, longitude: null },
    });
    const half = parsePlaceForm(form({ ...validPlace, latitude: "", longitude: "40.1" }));
    expect(half).toMatchObject({ ok: false, fieldErrors: { longitude: expect.any(String) } });
  });

  test("years: integers, from <= to", () => {
    expect(parsePlaceForm(form({ ...validPlace, builtYearFrom: "1200.5" }))).toMatchObject({ ok: false });
    expect(parsePlaceForm(form({ ...validPlace, builtYearFrom: "1300", builtYearTo: "1200" }))).toMatchObject({
      ok: false,
      fieldErrors: { builtYearTo: expect.any(String) },
    });
    expect(parsePlaceForm(form({ ...validPlace, builtYearFrom: "", builtYearTo: "" }))).toMatchObject({ ok: true });
  });

  test("title and body are required, category must be known", () => {
    expect(parsePlaceForm(form({ ...validPlace, title: "  " }))).toMatchObject({ ok: false, fieldErrors: { title: expect.any(String) } });
    expect(parsePlaceForm(form({ ...validPlace, body: " \n " }))).toMatchObject({ ok: false, fieldErrors: { body: expect.any(String) } });
    expect(parsePlaceForm(form({ ...validPlace, category: "CASTLE" }))).toMatchObject({ ok: false, fieldErrors: { category: expect.any(String) } });
  });
});

describe("parseSourceForm", () => {
  const validSource = { type: "BOOK", title: "Mardin Tarihi", author: "", publisher: "", year: "1999", url: "", accessedAt: "", notes: "" };

  test("accepts a minimal source", () => {
    expect(parseSourceForm(form(validSource))).toMatchObject({
      ok: true,
      value: { type: "BOOK", title: "Mardin Tarihi", author: null, year: 1999, url: null, accessedAt: null },
    });
  });

  test("url must be http(s); date must be a real date", () => {
    expect(parseSourceForm(form({ ...validSource, url: "https://example.org/a" }))).toMatchObject({ ok: true });
    for (const url of ["javascript:alert(1)", "ftp://x.org", "example.org", "data:text/html,x"]) {
      expect(parseSourceForm(form({ ...validSource, url }))).toMatchObject({ ok: false, fieldErrors: { url: expect.any(String) } });
    }
    expect(parseSourceForm(form({ ...validSource, accessedAt: "2026-12-02" }))).toMatchObject({
      ok: true,
      value: { accessedAt: new Date("2026-12-02T00:00:00Z") },
    });
    expect(parseSourceForm(form({ ...validSource, accessedAt: "2026-13-45" }))).toMatchObject({ ok: false });
  });

  test("title required, type known", () => {
    expect(parseSourceForm(form({ ...validSource, title: "" }))).toMatchObject({ ok: false });
    expect(parseSourceForm(form({ ...validSource, type: "BLOG" }))).toMatchObject({ ok: false });
  });
});

describe("parseLinkForm / parseStatusBody", () => {
  test("link fields are optional", () => {
    expect(parseLinkForm(form({ locator: " s. 112–118 ", note: "" }))).toEqual({
      ok: true,
      value: { locator: "s. 112–118", note: null },
    });
  });

  test("status body must carry a known status", () => {
    expect(parseStatusBody({ status: "PUBLISHED" })).toEqual({ ok: true, value: "PUBLISHED" });
    expect(parseStatusBody({ status: "LIVE" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(parseStatusBody({})).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(parseStatusBody(null)).toMatchObject({ ok: false, code: "VALIDATION" });
  });
});
