import { mkdtemp, readdir, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import {
  audioStorageKind,
  createBlobAudioStorage,
  createLocalAudioStorage,
  getAudioStorage,
  LOCAL_FILE_PATTERN,
  readLocalAudio,
} from "./storage";

let dir: string;
beforeEach(async () => {
  dir = await mkdtemp(path.join(os.tmpdir(), "mag-audio-"));
});
afterEach(async () => {
  await rm(dir, { recursive: true, force: true });
});

describe("local storage", () => {
  test("stores bytes under a unique name, serves them back, deletes them", async () => {
    const storage = createLocalAudioStorage(dir);
    const bytes = new Uint8Array([1, 2, 3]);
    const first = await storage.put("tts/P1/TR", bytes);
    const second = await storage.put("tts/P1/TR", bytes);
    expect(first.url).not.toBe(second.url);
    expect(first.url).toMatch(/^\/api\/tts-local\/tts-p1-tr-[a-f0-9]{8}\.mp3$/);

    const file = first.url.split("/").pop()!;
    expect(LOCAL_FILE_PATTERN.test(file)).toBe(true);
    expect([...(await readLocalAudio(file, dir))!]).toEqual([1, 2, 3]);

    await storage.remove(first.url);
    expect(await readLocalAudio(file, dir)).toBeNull();
    expect(await readdir(dir)).toHaveLength(1);
    await storage.remove(first.url); // already gone: no error
  });

  test("never reads or deletes outside its folder", async () => {
    const storage = createLocalAudioStorage(dir);
    expect(await readLocalAudio("../secret.mp3", dir)).toBeNull();
    expect(await readLocalAudio("a/b.mp3", dir)).toBeNull();
    expect(await readLocalAudio("a.mp3.exe", dir)).toBeNull();
    await expect(storage.remove("/api/tts-local/../../package.json")).resolves.toBeUndefined();
    await expect(storage.remove("https://evil.example/x.mp3")).resolves.toBeUndefined();
  });
});

describe("blob storage", () => {
  const api = () => ({
    put: vi.fn(async (pathname: string) => ({ url: `https://abc123.public.blob.vercel-storage.com/${pathname}` })),
    del: vi.fn(async () => {}),
  });

  test("uploads a public MP3 with a random suffix and the token", async () => {
    const fake = api();
    const storage = createBlobAudioStorage("tok-123", fake as never);
    const { url } = await storage.put("tts/P1/en", new Uint8Array([9]));
    expect(url).toBe("https://abc123.public.blob.vercel-storage.com/tts/tts-p1-en.mp3");
    const [pathname, , options] = fake.put.mock.calls[0] as unknown as [string, unknown, Record<string, unknown>];
    expect(pathname).toBe("tts/tts-p1-en.mp3");
    expect(options).toMatchObject({ access: "public", addRandomSuffix: true, contentType: "audio/mpeg", token: "tok-123" });
  });

  test("deletes only its own store's URLs", async () => {
    const fake = api();
    const storage = createBlobAudioStorage("tok-123", fake as never);
    await storage.remove("/api/tts-local/x.mp3");
    await storage.remove("https://evil.example/x.mp3");
    expect(fake.del).not.toHaveBeenCalled();
    await storage.remove("https://abc123.public.blob.vercel-storage.com/tts/a.mp3");
    expect(fake.del).toHaveBeenCalledWith("https://abc123.public.blob.vercel-storage.com/tts/a.mp3", { token: "tok-123" });
  });
});

describe("getAudioStorage", () => {
  test("token -> blob; no token locally -> local; no token on Vercel -> unconfigured that refuses to write", async () => {
    expect(getAudioStorage({ BLOB_READ_WRITE_TOKEN: "t" }).kind).toBe("blob");
    expect(getAudioStorage({}).kind).toBe("local");
    expect(getAudioStorage({ BLOB_READ_WRITE_TOKEN: "  " }).kind).toBe("local");
    const onVercel = getAudioStorage({ VERCEL: "1" });
    expect(onVercel.kind).toBe("unconfigured");
    await expect(onVercel.put("k", new Uint8Array([1]))).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
    expect(audioStorageKind({ VERCEL: "1" })).toBe("unconfigured");
    expect(audioStorageKind({})).toBe("local");
  });
});
