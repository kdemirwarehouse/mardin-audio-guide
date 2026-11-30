import { expect, test } from "vitest";
import { getDirectionsUrl } from "./maps";

test("builds a keyless Google Maps directions URL", () => {
  expect(getDirectionsUrl(37.3129, 40.7339)).toBe(
    "https://www.google.com/maps/dir/?api=1&destination=37.3129%2C40.7339",
  );
});

test("rejects invalid coordinates", () => {
  expect(() => getDirectionsUrl(91, 0)).toThrow(RangeError);
  expect(() => getDirectionsUrl(0, -181)).toThrow(RangeError);
  expect(() => getDirectionsUrl(Number.NaN, 0)).toThrow(RangeError);
});
