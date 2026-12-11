import { describe, expect, test, vi } from "vitest";
import { createMockTtsProvider, getTtsProvider, ttsProviderInfo, type AudioStorage, type GeneratingTtsProvider } from "../../lib/tts";
import { createFakeDb, seedPlace } from "../translation/fake-db";
import { generateAudio } from "./audio";
import { getBulkAudioOverview, totalCharacters } from "./bulk";

function memoryStorage(): AudioStorage & { files: Map<string, Uint8Array> } {
  const files = new Map<string, Uint8Array>();
  let counter = 0;
  return {
    kind: "local",
    files,
    async put(_key, bytes) {
      const url = `/api/tts-local/file-${++counter}.mp3`;
      files.set(url, bytes);
      return { url };
    },
    async remove(url) {
      files.delete(url);
    },
  };
}

function countingMock() {
  const inner = createMockTtsProvider();
  const calls = vi.fn();
  const provider: GeneratingTtsProvider = {
    ...inner,
    generate: (text, options) => {
      calls(text);
      return inner.generate(text, options);
    },
  };
  return { provider, calls };
}

/** One published place with a published Turkish text, a published English text, and a draft one for another place. */
function twoLanguages() {
  const seed = seedPlace("PUBLISHED");
  const turkish = seed.translations[0]!;
  const english = { ...turkish, id: "t-en", locale: "en", title: "Great Mosque", summary: "Old mosque", body: "The mosque is old.", origin: "MACHINE_TRANSLATED" };
  const draftPlace = { id: "p2", slug: "taslak", canonicalLocale: "tr", category: "OTHER" };
  const draft = { ...turkish, id: "t-draft", placeId: "p2", title: "Taslak", status: "DRAFT" };
  return { ...seed, places: [...seed.places, draftPlace], translations: [turkish, english, draft] };
}

describe("the list of missing audio", () => {
  test("lists published texts without audio, per language, and never a draft", async () => {
    const env = createFakeDb(twoLanguages());
    const { missing, existing } = await getBulkAudioOverview(env.db);
    expect(missing.map((item) => `${item.slug}:${item.locale}`)).toEqual(["ulu-cami:en", "ulu-cami:tr"]);
    expect(existing).toEqual([]);
  });

  test("a text that already has audio moves to the 'existing' list, and out-of-date audio is marked", async () => {
    const env = createFakeDb(twoLanguages());
    await generateAudio(env.db, createMockTtsProvider(), memoryStorage(), { placeId: "p1", locale: "tr" });
    env.store.translations.find((t) => t.locale === "tr")!.body = "Yeni metin.";
    const { missing, existing } = await getBulkAudioOverview(env.db);
    expect(missing.map((item) => item.locale)).toEqual(["en"]);
    expect(existing).toMatchObject([{ slug: "ulu-cami", locale: "tr", isStale: true, isMock: true }]);
  });

  test("characters are the spoken script, and they add up", async () => {
    const env = createFakeDb(twoLanguages());
    const { missing } = await getBulkAudioOverview(env.db);
    const tr = missing.find((item) => item.locale === "tr")!;
    expect(tr.characters).toBe("Ulu Cami\n\nMardin'in eski camisi\n\nCami, şehrin en eski ibadethanelerinden biridir.".length);
    expect(totalCharacters(missing)).toBe(missing.reduce((sum, item) => sum + item.characters, 0));
  });
});

describe("bulk modes never overwrite by accident", () => {
  const tr = { placeId: "p1", locale: "tr" };

  test("'missing' leaves existing audio alone, even when it is out of date: zero provider calls", async () => {
    const env = createFakeDb(twoLanguages());
    const storage = memoryStorage();
    await generateAudio(env.db, createMockTtsProvider(), storage, tr);
    const before = env.store.translations.find((t) => t.locale === "tr")!.audioUrl;
    env.store.translations.find((t) => t.locale === "tr")!.body = "Yeni metin.";

    const { provider, calls } = countingMock();
    const result = await generateAudio(env.db, provider, storage, tr, "missing");
    expect(result).toEqual({ ok: true, value: { slug: "ulu-cami", outcome: "unchanged" } });
    expect(calls).not.toHaveBeenCalled();
    expect(env.store.translations.find((t) => t.locale === "tr")!.audioUrl).toBe(before);
  });

  test("'missing' voices a published text without audio, and refuses a draft", async () => {
    const env = createFakeDb(twoLanguages());
    const storage = memoryStorage();
    expect(await generateAudio(env.db, createMockTtsProvider(), storage, tr, "missing")).toMatchObject({ ok: true, value: { outcome: "generated" } });
    const draft = await generateAudio(env.db, createMockTtsProvider(), storage, { placeId: "p2", locale: "tr" }, "missing");
    expect(draft).toMatchObject({ ok: false, code: "INVALID_TRANSITION" });
  });

  test("'regenerate' replaces current audio, deletes the old file, and needs audio to exist", async () => {
    const env = createFakeDb(twoLanguages());
    const storage = memoryStorage();
    expect(await generateAudio(env.db, createMockTtsProvider(), storage, tr, "regenerate")).toMatchObject({ ok: false, code: "NOT_FOUND" });
    await generateAudio(env.db, createMockTtsProvider(), storage, tr);
    const first = env.store.translations.find((t) => t.locale === "tr")!.audioUrl;

    const { provider, calls } = countingMock();
    expect(await generateAudio(env.db, provider, storage, tr, "regenerate")).toMatchObject({ ok: true, value: { outcome: "generated" } });
    expect(calls).toHaveBeenCalledTimes(1);
    const second = env.store.translations.find((t) => t.locale === "tr")!.audioUrl;
    expect(second).not.toBe(first);
    expect([...storage.files.keys()]).toEqual([second]);
  });

  test("audio added by someone else while this one was generating is not replaced", async () => {
    const env = createFakeDb(twoLanguages());
    const storage = memoryStorage();
    const slow: GeneratingTtsProvider = {
      ...createMockTtsProvider(),
      async generate(text, options) {
        const audio = await createMockTtsProvider().generate(text, options);
        env.store.translations.find((t) => t.locale === "tr")!.audioUrl = "/api/tts-local/theirs.mp3";
        return audio;
      },
    };
    const result = await generateAudio(env.db, slow, storage, tr, "missing");
    expect(result).toMatchObject({ ok: false, code: "CONFLICT" });
    expect(env.store.translations.find((t) => t.locale === "tr")!.audioUrl).toBe("/api/tts-local/theirs.mp3");
    expect(storage.files.size).toBe(0);
  });
});

describe("no provider configured", () => {
  const production = { VERCEL_ENV: "production" };

  test("production with an empty TTS_PROVIDER cannot generate, says why, and calls nothing", async () => {
    const info = ttsProviderInfo(production);
    expect(info).toMatchObject({ canGenerate: false, kind: "unconfigured", requested: false });
    expect(info.problem).toContain("TTS_PROVIDER");

    const env = createFakeDb(twoLanguages());
    const result = await generateAudio(env.db, getTtsProvider(production), memoryStorage(), { placeId: "p1", locale: "tr" }, "missing");
    expect(result).toMatchObject({ ok: false, code: "AUDIO_FAILED" });
    expect(env.store.translations.find((t) => t.locale === "tr")!.audioUrl).toBeNull();
  });

  test("openai without a key is unconfigured, and the problem text never contains a key", () => {
    const info = ttsProviderInfo({ ...production, TTS_PROVIDER: "openai", TTS_API_KEY: "" });
    expect(info).toMatchObject({ canGenerate: false, requested: true });
    expect(JSON.stringify(info)).not.toMatch(/sk-/);
  });
});
