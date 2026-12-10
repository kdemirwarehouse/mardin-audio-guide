import sharp from "sharp";
import { beforeAll, describe, expect, test } from "vitest";
import type { CoverStorage } from "../../lib/images/storage";
import { createFakeDb, seedPlace } from "../translation/fake-db";
import { addImage, getGalleryForAdmin, MAX_GALLERY_IMAGES, moveImage, removeImage, updateImage } from "./gallery";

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
      const url = `/api/cover-local/p-${++counter}.webp`;
      files.set(url, bytes);
      return { url };
    },
    async remove(url) {
      files.delete(url);
    },
  };
}

const input = (n = 1, overrides: Record<string, unknown> = {}) =>
  ({
    placeId: "p1",
    file: { name: "foto.jpg", type: "image/jpeg", size: jpeg.length, bytes: jpeg },
    altTr: `Fotoğraf ${n}: taş cephe`,
    credit: "Foto: Ayşe Yılmaz, CC BY-SA 4.0",
    sourceUrl: "",
    ...overrides,
  }) as Parameters<typeof addImage>[2];

function seeded(status: "DRAFT" | "IN_REVIEW" | "PUBLISHED" = "DRAFT") {
  const seed = seedPlace(status);
  const env = createFakeDb(seed);
  return { ...env, place: seed.places[0], turkish: seed.translations[0] };
}

async function fill(env: ReturnType<typeof seeded>, storage: CoverStorage, count: number) {
  for (let n = 1; n <= count; n++) expect((await addImage(env.db, storage, input(n))).ok).toBe(true);
}

const order = async (env: ReturnType<typeof seeded>) => (await getGalleryForAdmin(env.db, "p1")).map((item) => item.altTr);

describe("addImage", () => {
  test("stores a processed WebP and appends it with Turkish alt text, credit and size", async () => {
    const env = seeded();
    const storage = memoryStorage();
    const result = await addImage(env.db, storage, input(1, { sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg" }));
    expect(result).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "added", altChanged: true } });
    const [item] = await getGalleryForAdmin(env.db, "p1");
    expect(item).toMatchObject({ position: 0, url: "/api/cover-local/p-1.webp", width: 64, height: 48, credit: "Foto: Ayşe Yılmaz, CC BY-SA 4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:X.jpg", altTr: "Fotoğraf 1: taş cephe" });
    expect((await sharp(storage.files.get(item!.url)!).metadata()).format).toBe("webp");
  });

  test("photos get positions 0, 1, 2 in the order they were added", async () => {
    const env = seeded();
    await fill(env, memoryStorage(), 3);
    expect(await order(env)).toEqual(["Fotoğraf 1: taş cephe", "Fotoğraf 2: taş cephe", "Fotoğraf 3: taş cephe"]);
    expect((await getGalleryForAdmin(env.db, "p1")).map((item) => item.position)).toEqual([0, 1, 2]);
  });

  test("a sixth photo is refused before anything is stored", async () => {
    const env = seeded();
    const storage = memoryStorage();
    await fill(env, storage, MAX_GALLERY_IMAGES);
    const result = await addImage(env.db, storage, input(6));
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { file: expect.stringContaining("en fazla 5") } });
    expect(storage.files.size).toBe(5);
    expect(env.store.images).toHaveLength(5);
  });

  test("alt text and credit are required; every problem is reported at once and nothing is stored", async () => {
    const env = seeded();
    const storage = memoryStorage();
    const result = await addImage(env.db, storage, input(1, { altTr: " ", credit: "", sourceUrl: "http://x.example" }));
    expect(result).toMatchObject({ ok: false, code: "VALIDATION" });
    if (!result.ok) expect(Object.keys(result.fieldErrors ?? {}).sort()).toEqual(["altTr", "credit", "sourceUrl"]);
    expect(storage.files.size).toBe(0);
    expect(env.store.images).toHaveLength(0);
  });

  test("a bad file is refused before anything is stored", async () => {
    const env = seeded();
    const storage = memoryStorage();
    const fake = { name: "a.jpg", type: "image/jpeg", size: 5, bytes: Uint8Array.from([104, 101, 108, 108, 111]) };
    expect(await addImage(env.db, storage, input(1, { file: fake }))).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { file: expect.any(String) } });
    expect(storage.files.size).toBe(0);
  });

  test("a storage failure leaves the database untouched", async () => {
    const env = seeded();
    expect(await addImage(env.db, memoryStorage({ failPut: true }), input())).toMatchObject({ ok: false, code: "COVER_FAILED" });
    expect(env.store.images).toHaveLength(0);
    expect(env.store.imageAlts).toHaveLength(0);
  });

  test("a missing place or Turkish text deletes the file it just stored", async () => {
    const { db, store } = createFakeDb();
    const storage = memoryStorage();
    expect(await addImage(db, storage, input())).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(storage.files.size).toBe(0);
    store.places.push({ id: "p1", slug: "x", canonicalLocale: "tr" });
    expect(await addImage(db, storage, input())).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(storage.files.size).toBe(0);
  });
});

describe("updateImage", () => {
  test("changes credit and link; a new Turkish alt text clears that photo's English text only", async () => {
    const env = seeded("PUBLISHED");
    await fill(env, memoryStorage(), 2);
    const [first, second] = await getGalleryForAdmin(env.db, "p1");
    env.store.imageAlts.push({ id: "en-1", imageId: first!.id, locale: "en", text: "Old first" }, { id: "en-2", imageId: second!.id, locale: "en", text: "Second" });

    const result = await updateImage(env.db, { imageId: first!.id, altTr: "Yeni alt metin", credit: "Foto: Yeni", sourceUrl: "https://example.org/x" });
    expect(result).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "updated", altChanged: true } });
    expect((await getGalleryForAdmin(env.db, "p1"))[0]).toMatchObject({ altTr: "Yeni alt metin", credit: "Foto: Yeni", sourceUrl: "https://example.org/x" });
    expect(env.store.imageAlts.filter((a) => a.locale === "en").map((a) => a.id)).toEqual(["en-2"]);
  });

  test("the same alt text keeps the English text and needs no new translation", async () => {
    const env = seeded();
    await fill(env, memoryStorage(), 1);
    const [first] = await getGalleryForAdmin(env.db, "p1");
    env.store.imageAlts.push({ id: "en-1", imageId: first!.id, locale: "en", text: "English" });
    const result = await updateImage(env.db, { imageId: first!.id, altTr: first!.altTr, credit: "Foto: Başka", sourceUrl: "" });
    expect(result).toMatchObject({ ok: true, value: { altChanged: false } });
    expect(env.store.imageAlts.some((a) => a.id === "en-1")).toBe(true);
  });

  test("required fields and unknown photos are checked", async () => {
    const env = seeded();
    await fill(env, memoryStorage(), 1);
    const [first] = await getGalleryForAdmin(env.db, "p1");
    expect(await updateImage(env.db, { imageId: first!.id, altTr: "", credit: "x", sourceUrl: "" })).toMatchObject({ ok: false, code: "VALIDATION" });
    expect(await updateImage(env.db, { imageId: "nope", altTr: "a", credit: "b", sourceUrl: "" })).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});

describe("moveImage", () => {
  test("up and down swap neighbours; the cover is whatever is first", async () => {
    const env = seeded();
    await fill(env, memoryStorage(), 3);
    const [a, b, c] = await getGalleryForAdmin(env.db, "p1");
    expect(await moveImage(env.db, { imageId: c!.id, direction: "up" })).toMatchObject({ ok: true, value: { outcome: "moved", altChanged: true } });
    expect((await getGalleryForAdmin(env.db, "p1")).map((x) => x.id)).toEqual([a!.id, c!.id, b!.id]);
    await moveImage(env.db, { imageId: c!.id, direction: "up" });
    expect((await getGalleryForAdmin(env.db, "p1")).map((x) => x.id)).toEqual([c!.id, a!.id, b!.id]);
    await moveImage(env.db, { imageId: c!.id, direction: "down" });
    expect((await getGalleryForAdmin(env.db, "p1")).map((x) => x.id)).toEqual([a!.id, c!.id, b!.id]);
  });

  test("the first photo cannot go up and the last cannot go down: nothing changes", async () => {
    const env = seeded();
    await fill(env, memoryStorage(), 2);
    const [a, b] = await getGalleryForAdmin(env.db, "p1");
    expect(await moveImage(env.db, { imageId: a!.id, direction: "up" })).toMatchObject({ ok: true, value: { outcome: "unchanged", altChanged: false } });
    expect(await moveImage(env.db, { imageId: b!.id, direction: "down" })).toMatchObject({ ok: true, value: { outcome: "unchanged" } });
    expect((await getGalleryForAdmin(env.db, "p1")).map((x) => x.id)).toEqual([a!.id, b!.id]);
  });

  test("an unknown photo is NOT_FOUND, and old gaps in the positions are repaired by a move", async () => {
    const env = seeded();
    await fill(env, memoryStorage(), 3);
    env.store.images[0]!.position = 0;
    env.store.images[1]!.position = 4;
    env.store.images[2]!.position = 9;
    expect(await moveImage(env.db, { imageId: "nope", direction: "up" })).toMatchObject({ ok: false, code: "NOT_FOUND" });
    await moveImage(env.db, { imageId: env.store.images[2]!.id as string, direction: "up" });
    expect(env.store.images.map((i) => i.position).sort()).toEqual([0, 1, 2]);
  });
});

describe("removeImage", () => {
  test("deletes the row, its alt texts in every language and the file; the others close the gap", async () => {
    const env = seeded();
    const storage = memoryStorage();
    await fill(env, storage, 3);
    const [a, b, c] = await getGalleryForAdmin(env.db, "p1");
    env.store.imageAlts.push({ id: "en-b", imageId: b!.id, locale: "en", text: "English" });

    expect(await removeImage(env.db, storage, b!.id)).toMatchObject({ ok: true, value: { outcome: "removed", altChanged: true } });
    const rest = await getGalleryForAdmin(env.db, "p1");
    expect(rest.map((x) => [x.id, x.position])).toEqual([[a!.id, 0], [c!.id, 1]]);
    expect(env.store.imageAlts.filter((x) => x.imageId === b!.id)).toEqual([]);
    expect([...storage.files.keys()]).toEqual([a!.url, c!.url]);
  });

  test("removing the cover promotes the next photo; removing the last leaves none", async () => {
    const env = seeded();
    const storage = memoryStorage();
    await fill(env, storage, 2);
    const [a, b] = await getGalleryForAdmin(env.db, "p1");
    await removeImage(env.db, storage, a!.id);
    expect((await getGalleryForAdmin(env.db, "p1"))[0]).toMatchObject({ id: b!.id, position: 0 });
    await removeImage(env.db, storage, b!.id);
    expect(await getGalleryForAdmin(env.db, "p1")).toEqual([]);
    expect(storage.files.size).toBe(0);
  });

  test("an unknown photo is NOT_FOUND and deletes no file", async () => {
    const env = seeded();
    const storage = memoryStorage();
    await fill(env, storage, 1);
    expect(await removeImage(env.db, storage, "nope")).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(storage.files.size).toBe(1);
  });
});
