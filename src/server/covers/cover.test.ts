import sharp from "sharp";
import { beforeAll, describe, expect, test } from "vitest";
import type { CoverStorage } from "../../lib/images/storage";
import { createFakeDb, seedPlace } from "../translation/fake-db";
import { getCoverForAdmin, removeCover, saveCover } from "./cover";

let jpeg: Uint8Array;
beforeAll(async () => {
  jpeg = new Uint8Array(await sharp({ create: { width: 64, height: 48, channels: 3, background: "#b85" } }).jpeg().toBuffer());
});

function memoryStorage(options: { failPut?: boolean } = {}): CoverStorage & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  let counter = 0;
  return {
    kind: "local",
    files,
    async put(_key, bytes) {
      if (options.failPut) throw new Error("disk full");
      const url = `/api/cover-local/c-${++counter}.webp`;
      files.set(url, bytes);
      return { url };
    },
    async remove(url) {
      files.delete(url);
    },
  };
}

const input = (overrides: Record<string, unknown> = {}) => ({
  placeId: "p1",
  file: { name: "kapak.jpg", type: "image/jpeg", size: jpeg.length, bytes: jpeg },
  altTr: "Taş cepheli cami ve kemerli avlu",
  credit: "Foto: Ayşe Yılmaz, CC BY-SA 4.0",
  sourceUrl: "",
  ...overrides,
}) as Parameters<typeof saveCover>[2];

function seeded(status: "DRAFT" | "IN_REVIEW" | "PUBLISHED" = "DRAFT") {
  const seed = seedPlace(status);
  const env = createFakeDb(seed);
  return { ...env, place: seed.places[0], turkish: seed.translations[0] };
}

describe("saveCover", () => {
  test("uploads a processed WebP, stores credit and Turkish alt text", async () => {
    const { db, place, turkish } = seeded();
    const storage = memoryStorage();
    const result = await saveCover(db, storage, input());
    expect(result).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "uploaded", altChanged: true } });
    expect(place.coverImageUrl).toBe("/api/cover-local/c-1.webp");
    expect(place.coverImageCredit).toBe("Foto: Ayşe Yılmaz, CC BY-SA 4.0");
    expect(place.coverImageSourceUrl).toBeNull();
    expect(turkish.coverImageAlt).toBe("Taş cepheli cami ve kemerli avlu");
    const stored = storage.files.get("/api/cover-local/c-1.webp")!;
    expect((await sharp(stored).metadata()).format).toBe("webp");
  });

  test("replacing deletes the old file only after the rows point at the new one", async () => {
    const { db, place } = seeded();
    const storage = memoryStorage();
    await saveCover(db, storage, input());
    await saveCover(db, storage, input());
    expect(place.coverImageUrl).toBe("/api/cover-local/c-2.webp");
    expect([...storage.files.keys()]).toEqual(["/api/cover-local/c-2.webp"]);
  });

  test("editing only the texts keeps the file", async () => {
    const { db, place } = seeded();
    const storage = memoryStorage();
    await saveCover(db, storage, input());
    const result = await saveCover(db, storage, input({ file: null, credit: "Foto: Yeni Ad", altTr: "Taş cepheli cami ve kemerli avlu" }));
    expect(result).toMatchObject({ ok: true, value: { outcome: "updated", altChanged: false } });
    expect(place.coverImageUrl).toBe("/api/cover-local/c-1.webp");
    expect(place.coverImageCredit).toBe("Foto: Yeni Ad");
    expect(storage.files.size).toBe(1);
  });

  test("without a photo and without a file it asks for a photo", async () => {
    const { db } = seeded();
    const result = await saveCover(db, memoryStorage(), input({ file: null }));
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { file: expect.any(String) } });
  });

  test("alt text and credit are required; every problem is reported at once", async () => {
    const { db, place } = seeded();
    const storage = memoryStorage();
    const result = await saveCover(db, storage, input({ altTr: " ", credit: "", sourceUrl: "http://x.example" }));
    expect(result).toMatchObject({ ok: false, code: "VALIDATION" });
    if (!result.ok) expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["altTr", "credit", "sourceUrl"]);
    expect(place.coverImageUrl).toBeUndefined();
    expect(storage.files.size).toBe(0);
  });

  test("a bad file is refused before anything is stored", async () => {
    const { db } = seeded();
    const storage = memoryStorage();
    const fake = { name: "a.jpg", type: "image/jpeg", size: 5, bytes: Uint8Array.from([104, 101, 108, 108, 111]) };
    const result = await saveCover(db, storage, input({ file: fake }));
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { file: expect.stringContaining("fotoğraf") } });
    expect(storage.files.size).toBe(0);
  });

  test("a storage failure leaves the database untouched", async () => {
    const { db, place, turkish } = seeded();
    const result = await saveCover(db, memoryStorage({ failPut: true }), input());
    expect(result).toMatchObject({ ok: false, code: "COVER_FAILED" });
    expect(place.coverImageUrl).toBeUndefined();
    expect(turkish.coverImageAlt).toBeUndefined();
  });

  test("a missing place or Turkish text deletes the file it just stored", async () => {
    const { db, store } = createFakeDb();
    const storage = memoryStorage();
    expect(await saveCover(db, storage, input())).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(storage.files.size).toBe(0);
    store.places.push({ id: "p1", slug: "x", canonicalLocale: "tr" });
    expect(await saveCover(db, storage, input())).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(storage.files.size).toBe(0);
  });

  test("a changed Turkish alt text clears the other languages' alt text until they are translated again", async () => {
    const { db, store } = seeded("PUBLISHED");
    store.translations.push({ id: "t-en", placeId: "p1", locale: "en", title: "Great Mosque", body: "x", origin: "MACHINE_TRANSLATED", status: "PUBLISHED", coverImageAlt: "Old English alt" });
    const storage = memoryStorage();
    await saveCover(db, storage, input());
    expect(store.translations.find((t) => t.locale === "en")!.coverImageAlt).toBeNull();

    store.translations.find((t) => t.locale === "en")!.coverImageAlt = "Stone mosque with an arched courtyard";
    await saveCover(db, storage, input({ file: null, credit: "Foto: Başka" })); // same alt text
    expect(store.translations.find((t) => t.locale === "en")!.coverImageAlt).toBe("Stone mosque with an arched courtyard");
  });
});

describe("removeCover and getCoverForAdmin", () => {
  test("removing clears the photo, credit, link and every alt text, and deletes the file", async () => {
    const { db, store, place } = seeded();
    store.translations.push({ id: "t-en", placeId: "p1", locale: "en", title: "t", body: "b", coverImageAlt: "alt" });
    const storage = memoryStorage();
    await saveCover(db, storage, input({ sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" }));
    expect(await getCoverForAdmin(db, "p1")).toMatchObject({ credit: "Foto: Ayşe Yılmaz, CC BY-SA 4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" });

    expect(await removeCover(db, storage, "p1")).toMatchObject({ ok: true, value: { outcome: "removed" } });
    expect(place.coverImageUrl).toBeNull();
    expect(place.coverImageCredit).toBeNull();
    expect(store.translations.every((t) => t.coverImageAlt === null)).toBe(true);
    expect(storage.files.size).toBe(0);
    expect(await getCoverForAdmin(db, "p1")).toBeNull();
  });

  test("removing a place without a photo is a no-op; an unknown place is NOT_FOUND", async () => {
    const { db } = seeded();
    expect(await removeCover(db, memoryStorage(), "p1")).toMatchObject({ ok: true, value: { outcome: "unchanged" } });
    expect(await removeCover(db, memoryStorage(), "nope")).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});
