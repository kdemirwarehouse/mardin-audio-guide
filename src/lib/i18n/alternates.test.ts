import { expect, test } from "vitest";
import { placeAlternates } from "./alternates";

test("lists only published locales plus x-default pointing to the QR route", () => {
  expect(placeAlternates("mardin-ulu-camii", ["tr"]).languages).toEqual({
    tr: "/tr/places/mardin-ulu-camii",
    "x-default": "/p/mardin-ulu-camii",
  });
});

test("lists every published locale", () => {
  const { languages } = placeAlternates("x", ["tr", "en"]);
  expect(Object.keys(languages)).toEqual(["tr", "en", "x-default"]);
});
