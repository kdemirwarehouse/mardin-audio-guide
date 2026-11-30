import { describe, expect, it } from "vitest";

import example from "../../prisma/seed/ornek-yapi.json";
import { parsePlaceFile } from "../../scripts/import/schema";

const filename = "data/places/ornek-yapi.json";

function parse(input: unknown) {
  return parsePlaceFile(filename, JSON.stringify(input));
}

describe("content import format", () => {
  it("accepts a title-only source", () => {
    expect(parse(example).sources).toEqual([{ title: "TODO" }]);
  });

  it.each([undefined, []])("rejects a missing or empty source list (%j)", (sources) => {
    expect(() => parse({ ...example, sources })).toThrow(`${filename}: sources:`);
  });

  it("rejects a blank source title even with a URL", () => {
    expect(() => parse({ ...example, sources: [{ title: " ", url: "https://example.com" }] }))
      .toThrow(`${filename}: sources.0.title:`);
  });

  it("reports missing Turkish text fields with the filename", () => {
    expect(() => parse({ ...example, tr: { ...example.tr, body: undefined } }))
      .toThrow(`${filename}: tr.body:`);
  });

  it("rejects invalid coordinates and imported status or origin", () => {
    const input = { ...example, latitude: 91, status: "PUBLISHED", origin: "MACHINE_TRANSLATED" };
    expect(() => parse(input)).toThrow(/latitude:.*origin:.*status/);
  });

  it("reports malformed JSON with its filename", () => {
    expect(() => parsePlaceFile(filename, "{")).toThrow(`${filename}: invalid JSON`);
  });
});
