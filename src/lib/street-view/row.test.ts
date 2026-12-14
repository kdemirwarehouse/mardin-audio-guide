import { describe, expect, test } from "vitest";
import { columnsFromPoint, pointFromColumns, publicPointFromColumns, type StreetViewColumns } from "./row";
import { EMPTY_STREET_VIEW } from "./types";

const EMPTY_ROW: StreetViewColumns = {
  streetViewPanoId: null,
  streetViewLatitude: null,
  streetViewLongitude: null,
  streetViewHeading: null,
  streetViewPitch: null,
  streetViewFov: null,
};

/** Prisma's Decimal is an object whose string form is the number (`Number(decimal)` is what the code does). */
const decimal = (text: string) => ({ toString: () => text });

describe("Street View columns <-> point", () => {
  test("Decimal coordinates become plain numbers", () => {
    expect(
      pointFromColumns({ ...EMPTY_ROW, streetViewPanoId: "7NhGKbSm5N2tGJ5Sx2SKRg", streetViewLatitude: decimal("37.311248"), streetViewLongitude: decimal("40.734311"), streetViewHeading: 262.35, streetViewPitch: -0.28, streetViewFov: 75 }),
    ).toEqual({ panoId: "7NhGKbSm5N2tGJ5Sx2SKRg", latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 });
  });

  test("a place with nothing stored has an empty point, and the public view of it is null", () => {
    expect(pointFromColumns(EMPTY_ROW)).toEqual(EMPTY_STREET_VIEW);
    expect(publicPointFromColumns(EMPTY_ROW)).toBeNull();
  });

  test("the public view is null when the stored values cannot show anything (angles only, half a pair)", () => {
    expect(publicPointFromColumns({ ...EMPTY_ROW, streetViewHeading: 10, streetViewFov: 80 })).toBeNull();
    expect(publicPointFromColumns({ ...EMPTY_ROW, streetViewLatitude: 37.3 })).toBeNull();
  });

  test("the public view is the point when it can show something", () => {
    expect(publicPointFromColumns({ ...EMPTY_ROW, streetViewLatitude: decimal("37.3"), streetViewLongitude: decimal("40.7") })).toMatchObject({ latitude: 37.3, longitude: 40.7 });
    expect(publicPointFromColumns({ ...EMPTY_ROW, streetViewPanoId: "7NhGKbSm5N2tGJ5Sx2SKRg" })).toMatchObject({ panoId: "7NhGKbSm5N2tGJ5Sx2SKRg" });
  });

  test("writing and reading back gives the same point", () => {
    const point = { panoId: "7NhGKbSm5N2tGJ5Sx2SKRg", latitude: 37.311248, longitude: 40.734311, heading: 10, pitch: 0, fov: 90 };
    expect(pointFromColumns(columnsFromPoint(point))).toEqual(point);
    expect(pointFromColumns(columnsFromPoint(EMPTY_STREET_VIEW))).toEqual(EMPTY_STREET_VIEW);
  });
});
