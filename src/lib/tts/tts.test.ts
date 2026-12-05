import { describe, expect, test } from "vitest";
import {
  assertUsableTtsModel,
  buildSpeechScript,
  createManualUploadProvider,
  createMockTtsProvider,
  getTtsProvider,
  hashSpeechText,
  isDeprecatedTtsModel,
  looksLikeMp3,
  MAX_AUDIO_BYTES,
  TtsError,
  ttsProviderInfo,
  validateMp3Upload,
  type UploadedFile,
} from "./index";

async function mockMp3() {
  return createMockTtsProvider().generate("merhaba", { locale: "tr" });
}

async function validFile(overrides: Partial<UploadedFile> = {}): Promise<UploadedFile> {
  const { bytes } = await mockMp3();
  return { name: "ulu-cami.mp3", type: "audio/mpeg", size: bytes.length, bytes, ...overrides };
}

function codeOf(fn: () => unknown): string | undefined {
  try {
    fn();
  } catch (error) {
    return error instanceof TtsError ? error.code : "other";
  }
  return undefined;
}

describe("mock provider", () => {
  test("makes about one second of a valid, silent MP3 with no key", async () => {
    const audio = await mockMp3();
    expect(audio.voice).toBe("mock");
    expect(audio.contentType).toBe("audio/mpeg");
    expect(audio.durationMs).toBeGreaterThan(900);
    expect(audio.durationMs).toBeLessThan(1100);
    expect(audio.bytes.length).toBeGreaterThan(0);
    expect(looksLikeMp3(audio.bytes)).toBe(true);
    // The mock's own output must pass the same validation as an upload.
    expect(codeOf(() => validateMp3Upload({ name: "m.mp3", type: "audio/mpeg", size: audio.bytes.length, bytes: audio.bytes }))).toBeUndefined();
  });
});

describe("manual upload validation (type and size)", () => {
  test("accepts a real MP3 and records the note in the voice", async () => {
    const file = await validFile();
    const audio = createManualUploadProvider().accept(file, "  VoxCPM2   Colab ");
    expect(audio.voice).toBe("manual-upload:VoxCPM2 Colab");
    expect(audio.bytes).toBe(file.bytes);
    expect(createManualUploadProvider().accept(file).voice).toBe("manual-upload");
  });

  test("accepts audio/mp3 and an empty browser type when the name ends in .mp3", async () => {
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mp3", size: 4, bytes: new Uint8Array([0x49, 0x44, 0x33, 4]) }))).toBeUndefined();
    expect(codeOf(() => validateMp3Upload({ name: "A.MP3", type: "", size: 4, bytes: new Uint8Array([0x49, 0x44, 0x33, 4]) }))).toBeUndefined();
  });

  test("rejects an empty file", async () => {
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mpeg", size: 0, bytes: new Uint8Array() }))).toBe("EMPTY_FILE");
  });

  test("rejects a file over 4 MB, by reported size and by actual bytes", async () => {
    const big = new Uint8Array(MAX_AUDIO_BYTES + 1);
    big[0] = 0x49;
    big[1] = 0x44;
    big[2] = 0x33;
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mpeg", size: big.length, bytes: big }))).toBe("TOO_LARGE");
    const lying = await validFile({ size: 10 });
    expect(codeOf(() => validateMp3Upload({ ...lying, bytes: big }))).toBe("TOO_LARGE");
    // Exactly 4 MB is still fine.
    const exact = new Uint8Array(MAX_AUDIO_BYTES);
    exact.set([0x49, 0x44, 0x33]);
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mpeg", size: exact.length, bytes: exact }))).toBeUndefined();
  });

  test("a file over the limit is rejected on its reported size alone (the caller never has to read it)", () => {
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mpeg", size: MAX_AUDIO_BYTES + 1, bytes: new Uint8Array() }))).toBe("TOO_LARGE");
  });

  test.each([
    ["a WAV by type", { type: "audio/wav", name: "a.wav" }],
    ["a PDF by type", { type: "application/pdf", name: "a.pdf" }],
    ["an unknown type without .mp3", { type: "", name: "a.bin" }],
  ])("rejects %s", async (_name, overrides) => {
    expect(codeOf(() => validateMp3Upload(Object.assign({}, awaitedFile, overrides)))).toBe("INVALID_FILE");
  });

  test("rejects a renamed non-MP3 (right type claim, wrong bytes)", async () => {
    const text = new TextEncoder().encode("this is not audio at all");
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mpeg", size: text.length, bytes: text }))).toBe("INVALID_FILE");
    const riff = new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0]);
    expect(codeOf(() => validateMp3Upload({ name: "a.mp3", type: "audio/mpeg", size: riff.length, bytes: riff }))).toBe("INVALID_FILE");
  });

  test("rejects an MPEG header that is not Layer III (e.g. MP2)", () => {
    const mp2 = new Uint8Array([0xff, 0xfd, 0x90, 0x00]);
    expect(looksLikeMp3(mp2)).toBe(false);
  });
});

// Built once for the table above (test.each cannot await).
const awaitedFile: UploadedFile = {
  name: "a.mp3",
  type: "audio/mpeg",
  size: 4,
  bytes: new Uint8Array([0x49, 0x44, 0x33, 4]),
};

describe("getTtsProvider", () => {
  test("empty or mock outside production -> mock", () => {
    expect(getTtsProvider({}).kind).toBe("mock");
    expect(getTtsProvider({ TTS_PROVIDER: "mock" }).kind).toBe("mock");
    expect(getTtsProvider({ VERCEL_ENV: "preview" }).kind).toBe("mock");
  });

  test("production without a real provider -> unconfigured, generating fails and nothing is made", async () => {
    const provider = getTtsProvider({ VERCEL_ENV: "production" });
    expect(provider.kind).toBe("unconfigured");
    await expect(provider.generate("x", { locale: "tr" })).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
    expect(getTtsProvider({ VERCEL_ENV: "production", TTS_PROVIDER: "mock" }).kind).toBe("unconfigured");
  });

  test("an unknown provider name is refused, never silently mocked", async () => {
    const provider = getTtsProvider({ TTS_PROVIDER: "elevenlabs", TTS_API_KEY: "sk-secret-123456" });
    expect(provider.kind).toBe("unconfigured");
    const error = await provider.generate("x", { locale: "tr" }).catch((e: unknown) => e);
    expect(error).toMatchObject({ code: "NOT_CONFIGURED" });
    expect((error as Error).message).not.toContain("sk-secret");
  });

  test("openai with a key -> the OpenAI provider, model and voice from the environment", () => {
    const provider = getTtsProvider({ TTS_PROVIDER: " OpenAI ", TTS_API_KEY: "sk-secret-123456" });
    expect(provider).toMatchObject({ kind: "openai", id: "openai:gpt-audio-1.5" });
    expect(getTtsProvider({ TTS_PROVIDER: "openai", TTS_API_KEY: "sk-x", TTS_MODEL: "gpt-audio-9" }).id).toBe("openai:gpt-audio-9");
    // Real narration is allowed in production once it is switched on on purpose.
    expect(getTtsProvider({ TTS_PROVIDER: "openai", TTS_API_KEY: "sk-x", VERCEL_ENV: "production" }).kind).toBe("openai");
  });

  test("openai without TTS_API_KEY -> unconfigured and says why; TRANSLATION_API_KEY is NOT reused", async () => {
    const provider = getTtsProvider({ TTS_PROVIDER: "openai", TRANSLATION_API_KEY: "sk-translation-123456" });
    expect(provider.kind).toBe("unconfigured");
    expect(provider.problem).toContain("TTS_API_KEY");
    await expect(provider.generate("x", { locale: "tr" })).rejects.toMatchObject({ code: "NOT_CONFIGURED" });
    expect(getTtsProvider({ TTS_PROVIDER: "openai", TTS_API_KEY: "   " }).kind).toBe("unconfigured");
  });

  test("openai with a deprecated model -> unconfigured, never a call to a model that is being shut down", () => {
    for (const TTS_MODEL of ["tts-1", "tts-1-hd", "gpt-4o-mini-tts"]) {
      const provider = getTtsProvider({ TTS_PROVIDER: "openai", TTS_API_KEY: "sk-x", TTS_MODEL });
      expect(provider.kind).toBe("unconfigured");
      expect(provider.problem).toContain(TTS_MODEL);
    }
  });

  test("provider info has no key and tells the admin what is wrong", () => {
    const mock = ttsProviderInfo({ TTS_PROVIDER: "mock", TTS_API_KEY: "sk-secret-123456" });
    expect(mock).toEqual({ kind: "mock", canGenerate: true, label: "Mock (sessiz deneme)", problem: null, requested: true });
    expect(JSON.stringify(mock)).not.toContain("sk-secret");

    const openai = ttsProviderInfo({ TTS_PROVIDER: "openai", TTS_API_KEY: "sk-secret-123456", TTS_VOICE: "cedar" });
    expect(openai).toMatchObject({ kind: "openai", canGenerate: true, label: "OpenAI gpt-audio-1.5 · cedar", problem: null });
    expect(JSON.stringify(openai)).not.toContain("sk-secret");

    const missingKey = ttsProviderInfo({ TTS_PROVIDER: "openai" });
    expect(missingKey).toMatchObject({ kind: "unconfigured", canGenerate: false, requested: true });
    expect(missingKey.problem).toContain("TTS_API_KEY");

    // Production with nothing set is a normal, quiet state: unconfigured but not "requested".
    expect(ttsProviderInfo({ VERCEL_ENV: "production" })).toMatchObject({ kind: "unconfigured", canGenerate: false, requested: false });
  });
});

describe("deprecated models", () => {
  test.each(["tts-1", "tts-1-hd", "gpt-4o-mini-tts", "TTS-1-HD", "tts-1-hd-1106", "gpt-4o-mini-tts-2025-12-15"])("%s is refused", (model) => {
    expect(isDeprecatedTtsModel(model)).toBe(true);
    expect(codeOf(() => assertUsableTtsModel(model))).toBe("DEPRECATED_MODEL");
  });
  test("other models pass", () => {
    expect(isDeprecatedTtsModel("gpt-realtime-2.1-mini")).toBe(false);
    expect(codeOf(() => assertUsableTtsModel("gpt-realtime-2.1-mini"))).toBeUndefined();
  });
});

describe("speech script and hash", () => {
  const source = { title: "Ulu Cami", summary: "Eski cami", body: "## Tarih\n\nCami **1176** yılında [yapıldı](https://x.org).\n\n- bir\n- iki" };

  test("strips Markdown and skips an empty summary", () => {
    expect(buildSpeechScript(source)).toBe("Ulu Cami\n\nEski cami\n\nTarih\n\nCami 1176 yılında yapıldı.\n\nbir\niki");
    expect(buildSpeechScript({ ...source, summary: null, body: "Metin" })).toBe("Ulu Cami\n\nMetin");
  });

  test("the hash changes with the read text, not with Markdown-only edits", () => {
    expect(hashSpeechText(source)).toBe(hashSpeechText({ ...source }));
    expect(hashSpeechText({ ...source, body: source.body.replace("1176", "1177") })).not.toBe(hashSpeechText(source));
    expect(hashSpeechText({ ...source, title: "Ulu Camii" })).not.toBe(hashSpeechText(source));
    expect(hashSpeechText({ ...source, body: source.body.replace("**1176**", "1176") })).toBe(hashSpeechText(source));
  });
});
