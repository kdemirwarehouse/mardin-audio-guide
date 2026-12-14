import { describe, expect, test, vi } from "vitest";
import type { PrismaClient } from "../../generated/prisma/client";
import { removeStreetView, saveStreetView } from "./street-view";
import { parseStreetViewForm } from "./validation";

const PANO = "7NhGKbSm5N2tGJ5Sx2SKRg";

function form(values: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(values)) data.set(key, value);
  return data;
}

function parse(values: Record<string, string>) {
  return parseStreetViewForm(form(values));
}

describe("parseStreetViewForm", () => {
  test("a full point; numbers may use a decimal comma", () => {
    expect(parse({ panoId: ` ${PANO} `, latitude: "37,311248", longitude: "40.734311", heading: "262,35", pitch: "-0.28", fov: "75" })).toEqual({
      ok: true,
      value: { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 },
    });
  });

  test("a panorama id alone is enough, so are both coordinates alone", () => {
    expect(parse({ panoId: PANO })).toMatchObject({ ok: true, value: { panoId: PANO, latitude: null, fov: null } });
    expect(parse({ latitude: "37.31", longitude: "40.73" })).toMatchObject({ ok: true, value: { panoId: null, latitude: 37.31 } });
  });

  test("everything empty is refused, with a pointer to the remove button (an empty save must not wipe data by accident)", () => {
    const result = parse({});
    expect(result).toMatchObject({ ok: false, code: "VALIDATION" });
    if (!result.ok) expect(result.fieldErrors?.panoId).toMatch(/Kaldır/);
  });

  test("only angles, without where to look, are refused", () => {
    const result = parse({ heading: "10", fov: "80" });
    expect(result).toMatchObject({ ok: false, code: "VALIDATION" });
    if (!result.ok) expect(result.fieldErrors?.panoId).toMatch(/Panorama kimliği ya da enlem/);
  });

  test("latitude and longitude come as a pair", () => {
    expect(parse({ latitude: "37.31" })).toMatchObject({ ok: false, fieldErrors: { longitude: "Enlem ve boylam birlikte girilmeli." } });
    expect(parse({ panoId: PANO, longitude: "40.7" })).toMatchObject({ ok: false, fieldErrors: { longitude: "Enlem ve boylam birlikte girilmeli." } });
  });

  test("values outside what the Embed API accepts get a message on their own field", () => {
    const result = parse({ panoId: PANO, latitude: "91", longitude: "181", heading: "361", pitch: "-91", fov: "101" });
    expect(result).toMatchObject({ ok: false, code: "VALIDATION" });
    if (!result.ok) expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["fov", "heading", "latitude", "longitude", "pitch"]);
    expect(parse({ panoId: PANO, fov: "9" })).toMatchObject({ ok: false, fieldErrors: { fov: expect.stringMatching(/en az 10/) } });
    expect(parse({ panoId: PANO, heading: "abc" })).toMatchObject({ ok: false, fieldErrors: { heading: expect.stringMatching(/geçerli bir sayı/) } });
  });

  test("the range limits themselves are accepted", () => {
    expect(parse({ panoId: PANO, heading: "-180", pitch: "90", fov: "100" }).ok).toBe(true);
    expect(parse({ panoId: PANO, heading: "360", pitch: "-90", fov: "10" }).ok).toBe(true);
  });

  test("a panorama id that is too short or has characters that could add parameters is refused", () => {
    for (const bad of ["abc", "abc&key=other&x=123456", "has space in it 1234", "slash/in/it/1234567", "ü".repeat(12)]) {
      expect(parse({ panoId: bad, latitude: "37.3", longitude: "40.7" }), bad).toMatchObject({
        ok: false,
        fieldErrors: { panoId: expect.stringMatching(/Panorama kimliği/) },
      });
    }
  });
});

function fakeDb(update: (args: { where: { id: string }; data: Record<string, unknown>; select: { slug: true } }) => Promise<{ slug: string }>) {
  const place = { update: vi.fn(update) };
  return { db: { place } as unknown as PrismaClient, place };
}

describe("saveStreetView / removeStreetView", () => {
  test("save writes the six columns of that place and returns its slug (for the cache tag)", async () => {
    const { db, place } = fakeDb(async () => ({ slug: "ulu-cami" }));
    const point = { panoId: PANO, latitude: 37.311248, longitude: 40.734311, heading: 262.35, pitch: -0.28, fov: 75 };

    expect(await saveStreetView(db, "p1", point)).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "saved" } });
    expect(place.update).toHaveBeenCalledTimes(1);
    expect(place.update).toHaveBeenCalledWith({
      where: { id: "p1" },
      data: {
        streetViewPanoId: PANO,
        streetViewLatitude: 37.311248,
        streetViewLongitude: 40.734311,
        streetViewHeading: 262.35,
        streetViewPitch: -0.28,
        streetViewFov: 75,
      },
      select: { slug: true },
    });
  });

  test("a partial point leaves the other columns empty (they are overwritten, never kept from before)", async () => {
    const { db, place } = fakeDb(async () => ({ slug: "ulu-cami" }));
    await saveStreetView(db, "p1", { panoId: null, latitude: 37.3, longitude: 40.7, heading: null, pitch: null, fov: null });
    expect(place.update.mock.calls[0][0].data).toEqual({
      streetViewPanoId: null,
      streetViewLatitude: 37.3,
      streetViewLongitude: 40.7,
      streetViewHeading: null,
      streetViewPitch: null,
      streetViewFov: null,
    });
  });

  test("remove sets all six columns back to empty", async () => {
    const { db, place } = fakeDb(async () => ({ slug: "ulu-cami" }));

    expect(await removeStreetView(db, "p1")).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "removed" } });
    expect(Object.values(place.update.mock.calls[0][0].data)).toEqual([null, null, null, null, null, null]);
    expect(Object.keys(place.update.mock.calls[0][0].data)).toHaveLength(6);
  });

  test("the writes touch nothing but the Street View columns (no status, text or stamp)", async () => {
    const { db, place } = fakeDb(async () => ({ slug: "ulu-cami" }));
    await saveStreetView(db, "p1", { panoId: PANO, latitude: null, longitude: null, heading: null, pitch: null, fov: null });
    await removeStreetView(db, "p1");
    for (const [args] of place.update.mock.calls) {
      for (const column of Object.keys(args.data)) expect(column).toMatch(/^streetView/);
    }
  });

  test("a place that is gone (Prisma P2025) is a NOT_FOUND result, not a crash", async () => {
    const { db } = fakeDb(async () => {
      throw Object.assign(new Error("Record not found"), { code: "P2025" });
    });
    expect(await saveStreetView(db, "gone", { panoId: PANO, latitude: null, longitude: null, heading: null, pitch: null, fov: null })).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
    expect(await removeStreetView(db, "gone")).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });

  test("any other database error is not hidden", async () => {
    const { db } = fakeDb(async () => {
      throw new Error("connection lost");
    });
    await expect(removeStreetView(db, "p1")).rejects.toThrow("connection lost");
  });
});
