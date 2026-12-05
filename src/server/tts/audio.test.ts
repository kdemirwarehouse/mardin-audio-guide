import { describe, expect, test, vi } from "vitest";
import { ContentStatus } from "../../generated/prisma/enums";
import {
  createManualUploadProvider,
  createMockTtsProvider,
  createUnconfiguredAudioStorage,
  getTtsProvider,
  MAX_AUDIO_BYTES,
  type AudioStorage,
  type GeneratingTtsProvider,
} from "../../lib/tts";
import { createMockTranslator } from "../../lib/translation";
import { updatePlace } from "../admin/places";
import { changeCanonicalStatus } from "../admin/status";
import type { PlaceInput } from "../admin/validation";
import { createFakeDb, seedPlace } from "../translation/fake-db";
import { syncMachineTranslations } from "../translation/sync";
import { generateAudio, removeAudio, uploadAudio } from "./audio";
import { getAudioForAdmin } from "./queries";

const { PUBLISHED } = ContentStatus;
const admin = { email: "admin@example.com" };
const tr = { placeId: "p1", locale: "tr" };
const en = { placeId: "p1", locale: "en" };

/** A storage that keeps files in memory, so tests can see what was written and deleted. */
function memoryStorage(hooks: { beforePut?: () => void } = {}): AudioStorage & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  let counter = 0;
  return {
    kind: "local",
    files,
    async put(_key, bytes) {
      hooks.beforePut?.();
      const url = `/api/tts-local/file-${++counter}.mp3`;
      files.set(url, bytes);
      return { url };
    },
    async remove(url) {
      files.delete(url);
    },
  };
}

function countingMock(): GeneratingTtsProvider & { calls: ReturnType<typeof vi.fn> } {
  const inner = createMockTtsProvider();
  const calls = vi.fn();
  return {
    ...inner,
    calls,
    generate: (text, options) => {
      calls(text);
      return inner.generate(text, options);
    },
  };
}

const turkish = (store: ReturnType<typeof createFakeDb>["store"]) => store.translations.find((t) => t.locale === "tr")!;
const english = (store: ReturnType<typeof createFakeDb>["store"]) => store.translations.find((t) => t.locale === "en")!;

async function mp3File(overrides: Record<string, unknown> = {}) {
  const { bytes } = await createMockTtsProvider().generate("x", { locale: "tr" });
  return { name: "anlatim.mp3", type: "audio/mpeg", size: bytes.length, bytes, ...overrides } as Parameters<
    ReturnType<typeof createManualUploadProvider>["accept"]
  >[0];
}

async function currentHash(env: ReturnType<typeof createFakeDb>, locale = "tr") {
  const views = await getAudioForAdmin(env.db, "p1");
  return views.find((v) => v.locale === locale)!.translation!.textHash;
}

function placeInput(overrides: Partial<PlaceInput> = {}): PlaceInput {
  return {
    slug: "ulu-cami",
    category: "MOSQUE",
    latitude: null,
    longitude: null,
    builtYearFrom: null,
    builtYearTo: null,
    title: "Ulu Cami",
    summary: "Mardin'in eski camisi",
    body: "Cami, şehrin en eski ibadethanelerinden biridir.",
    period: "12. yüzyıl",
    ...overrides,
  } as PlaceInput;
}

describe("generate (mock)", () => {
  test("stores the file and fills the audio fields of the row", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    const result = await generateAudio(env.db, createMockTtsProvider(), storage, tr);

    expect(result).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "generated" } });
    expect(storage.files.size).toBe(1);
    expect(turkish(env.store)).toMatchObject({
      audioUrl: [...storage.files.keys()][0],
      audioTextHash: await currentHash(env),
      audioVoice: "mock",
    });
    expect(turkish(env.store).audioDurationMs).toBeGreaterThan(900);
  });

  test("the provider reads the plain script (title, summary, body)", async () => {
    const env = createFakeDb(seedPlace());
    const provider = countingMock();
    await generateAudio(env.db, provider, memoryStorage(), tr);
    expect(provider.calls).toHaveBeenCalledWith(
      "Ulu Cami\n\nMardin'in eski camisi\n\nCami, şehrin en eski ibadethanelerinden biridir.",
    );
  });

  test("audio that is already current is not generated again: zero provider calls", async () => {
    const env = createFakeDb(seedPlace());
    const provider = countingMock();
    const storage = memoryStorage();
    await generateAudio(env.db, provider, storage, tr);
    const again = await generateAudio(env.db, provider, storage, tr);

    expect(again).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "unchanged" } });
    expect(provider.calls).toHaveBeenCalledTimes(1);
    expect(storage.files.size).toBe(1);
  });

  test("changed text -> generated again, and the old file is deleted", async () => {
    const env = createFakeDb(seedPlace());
    const provider = countingMock();
    const storage = memoryStorage();
    await generateAudio(env.db, provider, storage, tr);
    const firstUrl = turkish(env.store).audioUrl;
    turkish(env.store).body = "Yeni metin.";

    const result = await generateAudio(env.db, provider, storage, tr);
    expect(result).toMatchObject({ ok: true, value: { outcome: "generated" } });
    expect(provider.calls).toHaveBeenCalledTimes(2);
    expect(turkish(env.store).audioUrl).not.toBe(firstUrl);
    expect([...storage.files.keys()]).toEqual([turkish(env.store).audioUrl]);
  });

  test("a provider that is not configured fails visibly and changes nothing", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    const result = await generateAudio(env.db, getTtsProvider({ VERCEL_ENV: "production" }), storage, tr);
    expect(result).toMatchObject({ ok: false, code: "AUDIO_FAILED" });
    expect(storage.files.size).toBe(0);
    expect(turkish(env.store).audioUrl).toBeNull();
  });

  test("a storage that is not configured fails visibly and changes nothing", async () => {
    const env = createFakeDb(seedPlace());
    const result = await generateAudio(env.db, createMockTtsProvider(), createUnconfiguredAudioStorage(), tr);
    expect(result).toMatchObject({ ok: false, code: "AUDIO_FAILED", message: expect.stringContaining("BLOB_READ_WRITE_TOKEN") });
    expect(turkish(env.store).audioUrl).toBeNull();
  });

  test("unknown place or locale -> NOT_FOUND", async () => {
    const env = createFakeDb(seedPlace());
    expect(await generateAudio(env.db, createMockTtsProvider(), memoryStorage(), { placeId: "nope", locale: "tr" })).toMatchObject({ code: "NOT_FOUND" });
    expect(await generateAudio(env.db, createMockTtsProvider(), memoryStorage(), en)).toMatchObject({ code: "NOT_FOUND" });
  });
});

describe("upload (manual)", () => {
  const manual = createManualUploadProvider();

  test("saves a valid MP3 for the text the admin saw, with the note in the voice", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    const result = await uploadAudio(env.db, manual, storage, {
      ...tr,
      file: await mp3File(),
      expectedTextHash: await currentHash(env),
      note: "VoxCPM2",
    });

    expect(result).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "uploaded" } });
    expect(turkish(env.store)).toMatchObject({ audioVoice: "manual-upload:VoxCPM2", audioDurationMs: null });
    expect(storage.files.size).toBe(1);
  });

  test("replaces the mock audio and deletes the old file", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    await generateAudio(env.db, createMockTtsProvider(), storage, tr);
    await uploadAudio(env.db, manual, storage, { ...tr, file: await mp3File(), expectedTextHash: await currentHash(env) });
    expect(storage.files.size).toBe(1);
    expect(turkish(env.store).audioVoice).toBe("manual-upload");
  });

  test.each([
    ["a WAV file", { type: "audio/wav", name: "a.wav" }],
    ["a file over 4 MB", { size: MAX_AUDIO_BYTES + 1, bytes: new Uint8Array(MAX_AUDIO_BYTES + 1) }],
    ["an empty file", { size: 0, bytes: new Uint8Array() }],
    ["a renamed text file", { bytes: new TextEncoder().encode("not audio") }],
  ])("rejects %s: nothing is stored, the row is untouched", async (_name, overrides) => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    const result = await uploadAudio(env.db, manual, storage, {
      ...tr,
      file: await mp3File(overrides),
      expectedTextHash: await currentHash(env),
    });
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { file: expect.any(String) } });
    expect(storage.files.size).toBe(0);
    expect(turkish(env.store).audioUrl).toBeNull();
  });

  test("the text changed since the page was opened -> rejected, nothing stored", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    const seen = await currentHash(env);
    turkish(env.store).body = "Başka biri metni değiştirdi.";

    const result = await uploadAudio(env.db, manual, storage, { ...tr, file: await mp3File(), expectedTextHash: seen });
    expect(result).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(storage.files.size).toBe(0);
    expect(turkish(env.store).audioUrl).toBeNull();
  });

  test("the text changes DURING the upload -> not saved, the new file is cleaned up", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage({ beforePut: () => void (turkish(env.store).body = "Yükleme sırasında değişti.") });
    const result = await uploadAudio(env.db, manual, storage, { ...tr, file: await mp3File(), expectedTextHash: await currentHash(env) });

    expect(result).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(storage.files.size).toBe(0);
    expect(turkish(env.store).audioUrl).toBeNull();
  });
});

describe("stale audio (text changed)", () => {
  test("editing the Turkish text marks the Turkish audio as stale", async () => {
    const env = createFakeDb(seedPlace());
    await generateAudio(env.db, createMockTtsProvider(), memoryStorage(), tr);
    let view = (await getAudioForAdmin(env.db, "p1")).find((v) => v.locale === "tr")!;
    expect(view.translation?.audio).toMatchObject({ isStale: false, isMock: true });

    const updated = await updatePlace(env.db, "p1", placeInput({ body: "Cami, 1176'da yeniden yapıldı." }), admin);
    expect(updated.ok).toBe(true);

    view = (await getAudioForAdmin(env.db, "p1")).find((v) => v.locale === "tr")!;
    expect(view.translation?.audio?.isStale).toBe(true);
  });

  test("an edit that only changes Markdown formatting does not make the audio stale", async () => {
    const env = createFakeDb(seedPlace());
    await generateAudio(env.db, createMockTtsProvider(), memoryStorage(), tr);
    await updatePlace(env.db, "p1", placeInput({ body: "Cami, **şehrin** en eski ibadethanelerinden biridir." }), admin);
    const view = (await getAudioForAdmin(env.db, "p1")).find((v) => v.locale === "tr")!;
    expect(view.translation?.audio?.isStale).toBe(false);
  });

  test("re-publishing changed Turkish re-translates English, which makes the English audio stale; unchanged text does not", async () => {
    const env = createFakeDb(seedPlace());
    const translator = createMockTranslator();
    await changeCanonicalStatus(env.db, { placeId: "p1", to: PUBLISHED, admin });
    await syncMachineTranslations(env.db, translator, { placeId: "p1", admin });
    await generateAudio(env.db, createMockTtsProvider(), memoryStorage(), en);
    const staleOf = async () => (await getAudioForAdmin(env.db, "p1")).find((v) => v.locale === "en")!.translation!.audio!.isStale;
    expect(await staleOf()).toBe(false);

    // Same text published again: English is reused, its audio stays current.
    await syncMachineTranslations(env.db, translator, { placeId: "p1", admin });
    expect(await staleOf()).toBe(false);

    // Turkish changes and is synced: English is translated again, so its audio no longer matches.
    await updatePlace(env.db, "p1", placeInput({ body: "Cami, 1176'da yeniden yapıldı." }), admin);
    await syncMachineTranslations(env.db, translator, { placeId: "p1", admin });
    expect(english(env.store).body).toContain("1176");
    expect(await staleOf()).toBe(true);
  });

  test("the admin view lists every locale, with the script and hash of the current text", async () => {
    const env = createFakeDb(seedPlace());
    const views = await getAudioForAdmin(env.db, "p1");
    expect(views.map((v) => v.locale)).toEqual(["tr", "en"]);
    expect(views[0].translation).toMatchObject({ audio: null, script: expect.stringContaining("Ulu Cami") });
    expect(views[0].translation?.textHash).toMatch(/^[0-9a-f]{64}$/);
    expect(views[1].translation).toBeNull();
    expect(await getAudioForAdmin(env.db, "nope")).toEqual([]);
  });
});

describe("remove", () => {
  test("clears the audio fields and deletes the file; a second call changes nothing", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    await generateAudio(env.db, createMockTtsProvider(), storage, tr);

    const removed = await removeAudio(env.db, storage, tr);
    expect(removed).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "removed" } });
    expect(storage.files.size).toBe(0);
    expect(turkish(env.store)).toMatchObject({ audioUrl: null, audioTextHash: null, audioDurationMs: null, audioVoice: null });

    expect(await removeAudio(env.db, storage, tr)).toMatchObject({ ok: true, value: { outcome: "unchanged" } });
  });

  test("a failing file delete never turns a finished removal into an error", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    await generateAudio(env.db, createMockTtsProvider(), storage, tr);
    storage.remove = async () => {
      throw new Error("blob unavailable, token tok-secret");
    };
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "tok-secret");
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const removed = await removeAudio(env.db, storage, tr);
    expect(removed).toMatchObject({ ok: true, value: { outcome: "removed" } });
    expect(turkish(env.store).audioUrl).toBeNull();
    expect(JSON.stringify(spy.mock.calls)).not.toContain("tok-secret");
    expect(spy.mock.calls[0]?.[0]).toBe("[tts] could not delete an audio file: Error: blob unavailable, token [redacted]");
    spy.mockRestore();
    vi.unstubAllEnvs();
  });

  test("a failing storage write logs the error name and a redacted message (a broken token is findable)", async () => {
    const env = createFakeDb(seedPlace());
    const storage = memoryStorage();
    storage.put = async () => {
      const error = new Error("Vercel Blob: Access denied at https://vercel.com/api/blob/?pathname=tts/x.mp3 with vercel_blob_rw_AbCd1234_xyz");
      error.name = "BlobAccessError";
      throw error;
    };
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await generateAudio(env.db, createMockTtsProvider(), storage, tr);
    expect(result).toMatchObject({ ok: false, code: "AUDIO_FAILED" });
    expect(spy.mock.calls[0]?.[0]).toBe("[tts] storage put failed: BlobAccessError: Vercel Blob: Access denied at [redacted] with [redacted]");
    spy.mockRestore();
  });

  test("unknown translation -> NOT_FOUND", async () => {
    const env = createFakeDb(seedPlace());
    expect(await removeAudio(env.db, memoryStorage(), en)).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });
});
