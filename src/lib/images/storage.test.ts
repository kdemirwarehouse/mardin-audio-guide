import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { coverStorageKind, createBlobCoverStorage, createLocalCoverStorage, getCoverStorage, readLocalCover } from "./storage";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "mag-cover-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("local cover storage", () => {
  test("stores a .webp under a unique name, serves it back, deletes it", async () => {
    const storage = createLocalCoverStorage(dir);
    const first = await storage.put("ulu-cami", new Uint8Array([1, 2]));
    const second = await storage.put("ulu-cami", new Uint8Array([1, 2]));
    expect(first.url).not.toBe(second.url);
    expect(first.url).toMatch(/^\/api\/cover-local\/ulu-cami-[a-f0-9]{8}\.webp$/);
    const file = first.url.split("/").pop()!;
    expect([...(await readLocalCover(file, dir))!]).toEqual([1, 2]);
    await storage.remove(first.url);
    expect(await readLocalCover(file, dir)).toBeNull();
    expect(await readdir(dir)).toHaveLength(1);
  });

  test("never reads or deletes outside its folder or other file types", async () => {
    const storage = createLocalCoverStorage(dir);
    expect(await readLocalCover("../x.webp", dir)).toBeNull();
    expect(await readLocalCover("a.mp3", dir)).toBeNull();
    await expect(storage.remove("/api/cover-local/../../package.json")).resolves.toBeUndefined();
    await expect(storage.remove("/api/tts-local/a.mp3")).resolves.toBeUndefined();
  });
});

describe("blob cover storage", () => {
  const api = () => ({
    put: vi.fn(async (pathname: string) => ({ url: `https://abc.public.blob.vercel-storage.com/${pathname}` })),
    del: vi.fn(async () => {}),
  });

  test("uploads a public WebP into covers/ and deletes only cover URLs", async () => {
    const fake = api();
    const storage = createBlobCoverStorage("tok", fake as never);
    const { url } = await storage.put("Ulu Cami", new Uint8Array([9]));
    expect(fake.put).toHaveBeenCalledWith("covers/ulu-cami.webp", expect.any(Buffer), {
      access: "public",
      addRandomSuffix: true,
      contentType: "image/webp",
      token: "tok",
    });
    await storage.remove(url);
    expect(fake.del).toHaveBeenCalledWith(url, { token: "tok" });
    await storage.remove("https://abc.public.blob.vercel-storage.com/tts/a.mp3"); // audio is not ours to delete here
    await storage.remove("https://evil.example/covers/a.webp");
    expect(fake.del).toHaveBeenCalledTimes(1);
  });
});

describe("storage choice", () => {
  test("token -> blob, Vercel without token -> unconfigured that fails loudly, otherwise local", async () => {
    expect(coverStorageKind({ BLOB_READ_WRITE_TOKEN: "t" })).toBe("blob");
    expect(coverStorageKind({ VERCEL: "1" })).toBe("unconfigured");
    expect(coverStorageKind({})).toBe("local");
    const storage = getCoverStorage({ VERCEL: "1" });
    await expect(storage.put("a", new Uint8Array([1]))).rejects.toThrow("BLOB_READ_WRITE_TOKEN");
  });
});
