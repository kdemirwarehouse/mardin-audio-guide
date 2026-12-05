// No real API call anywhere in this file: `fetchImpl` is a mock (T15b).
import { describe, expect, test, vi } from "vitest";
import { chunkText } from "./chunk";
import { concatMp3, createSilentMp3, looksLikeMp3, stripId3 } from "./mp3";
import { buildNarratorPrompt, createOpenAiTtsProvider, transcriptMatches } from "./openai";
import { TtsError } from "./types";

const KEY = "sk-test-secret-key-123456";
const TEXT = "Bu bir deneme metnidir. Örnek Yapı, yer tutucu bir metindir.";

/** An ID3v2 tag with `bodySize` bytes of body (syncsafe size), followed by silent frames. */
function mp3WithId3(bodySize: number): Uint8Array {
  const frames = createSilentMp3(0.1).bytes;
  const tag = new Uint8Array(10 + bodySize);
  tag.set([0x49, 0x44, 0x33, 4, 0, 0, 0, 0, (bodySize >> 7) & 0x7f, bodySize & 0x7f]);
  const out = new Uint8Array(tag.length + frames.length);
  out.set(tag);
  out.set(frames, tag.length);
  return out;
}

const b64 = (bytes: Uint8Array) => Buffer.from(bytes).toString("base64");

function ok(bytes: Uint8Array, transcript: string): Response {
  return new Response(JSON.stringify({ choices: [{ message: { audio: { data: b64(bytes), transcript } } }] }), { status: 200 });
}

function provider(fetchImpl: typeof fetch, extra: Partial<Parameters<typeof createOpenAiTtsProvider>[0]> = {}) {
  return createOpenAiTtsProvider({ apiKey: KEY, fetchImpl, ...extra });
}

async function rejection(promise: Promise<unknown>): Promise<TtsError> {
  const error = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  expect(error).toBeInstanceOf(TtsError);
  return error as TtsError;
}

describe("request", () => {
  test("asks gpt-audio-1.5 for MP3 with the configured voice, key only in the header", async () => {
    const fetchImpl = vi.fn(async () => ok(createSilentMp3(1).bytes, TEXT));
    const audio = await provider(fetchImpl as unknown as typeof fetch, { voice: "cedar" }).generate(TEXT, { locale: "tr" });

    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.openai.com/v1/chat/completions");
    expect((init.headers as Record<string, string>).Authorization).toBe(`Bearer ${KEY}`);
    const body = JSON.parse(init.body as string);
    expect(body).toMatchObject({ model: "gpt-audio-1.5", modalities: ["text", "audio"], audio: { voice: "cedar", format: "mp3" } });
    expect(body.messages[0]).toMatchObject({ role: "system" });
    expect(body.messages[0].content).toContain("Turkish");
    expect(body.messages[1]).toEqual({ role: "user", content: TEXT });
    expect(init.body).not.toContain(KEY);

    expect(looksLikeMp3(audio.bytes)).toBe(true);
    expect(audio).toMatchObject({ contentType: "audio/mpeg", durationMs: null, voice: "openai:gpt-audio-1.5:cedar" });
    expect(audio.voice).not.toContain(KEY);
  });

  test("the prompt names the language of the locale", () => {
    expect(buildNarratorPrompt("en")).toContain("English");
  });

  test("tts-1, tts-1-hd and gpt-4o-mini-tts are refused when the provider is created", () => {
    for (const model of ["tts-1", "tts-1-hd", "gpt-4o-mini-tts", "gpt-4o-mini-tts-2025-12-15"]) {
      expect(() => createOpenAiTtsProvider({ apiKey: KEY, model, fetchImpl: vi.fn() as unknown as typeof fetch })).toThrowError(
        expect.objectContaining({ code: "DEPRECATED_MODEL" }),
      );
    }
  });
});

describe("long text", () => {
  test("is split, read piece by piece in order, and joined without the later ID3 tags", async () => {
    const text = ["Birinci paragraf burada.", "İkinci paragraf burada.", "Üçüncü paragraf burada."].join("\n\n");
    const pieces = [mp3WithId3(20), mp3WithId3(30), mp3WithId3(40)];
    const transcripts = ["Birinci paragraf burada.", "İkinci paragraf burada.", "Üçüncü paragraf burada."];
    let call = 0;
    const fetchImpl = vi.fn(async () => {
      const i = call++;
      return ok(pieces[i], transcripts[i]);
    });
    const audio = await provider(fetchImpl as unknown as typeof fetch, { maxChunkChars: 30 }).generate(text, { locale: "tr" });

    expect(fetchImpl).toHaveBeenCalledTimes(3);
    const sent = fetchImpl.mock.calls.map((c) => JSON.parse((c as unknown as [string, RequestInit])[1].body as string).messages[1].content);
    expect(sent).toEqual(transcripts);
    const frames = createSilentMp3(0.1).bytes.length;
    expect(audio.bytes.length).toBe(pieces[0].length + frames + frames);
    expect(looksLikeMp3(audio.bytes)).toBe(true);
  });

  test("stops at the first failing piece: later pieces are never requested", async () => {
    const fetchImpl = vi.fn(async () => new Response("{}", { status: 500 }));
    const text = "Birinci paragraf burada.\n\nİkinci paragraf burada.";
    await rejection(provider(fetchImpl as unknown as typeof fetch, { maxChunkChars: 30 }).generate(text, { locale: "tr" }));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  test("empty text is refused without a request", async () => {
    const fetchImpl = vi.fn();
    const error = await rejection(provider(fetchImpl as unknown as typeof fetch).generate("  \n\n ", { locale: "tr" }));
    expect(error.code).toBe("BAD_OUTPUT");
    expect(fetchImpl).not.toHaveBeenCalled();
  });
});

describe("output checks", () => {
  test("a transcript that is not the source text -> BAD_OUTPUT (the model answered instead of reading)", async () => {
    const fetchImpl = async () => ok(createSilentMp3(1).bytes, "Elbette, size nasıl yardımcı olabilirim?");
    const error = await rejection(provider(fetchImpl as unknown as typeof fetch).generate(TEXT, { locale: "tr" }));
    expect(error.code).toBe("BAD_OUTPUT");
    expect(error.message).toContain("uyuşmuyor");
  });

  test("no transcript -> BAD_OUTPUT, because the reading cannot be verified", async () => {
    const response = () => new Response(JSON.stringify({ choices: [{ message: { audio: { data: b64(createSilentMp3(1).bytes) } } }] }));
    expect((await rejection(provider(response as unknown as typeof fetch).generate(TEXT, { locale: "tr" }))).code).toBe("BAD_OUTPUT");
  });

  test("no audio, a refusal, bad JSON and non-MP3 bytes -> BAD_OUTPUT", async () => {
    const cases: Response[] = [
      new Response(JSON.stringify({ choices: [{ message: { content: "hi" } }] })),
      new Response(JSON.stringify({ choices: [{ message: { refusal: "no" } }] })),
      new Response("not json"),
      ok(new Uint8Array([1, 2, 3, 4, 5, 6]), TEXT),
    ];
    for (const response of cases) {
      const fetchImpl = async () => response.clone();
      expect((await rejection(provider(fetchImpl as unknown as typeof fetch).generate(TEXT, { locale: "tr" }))).code).toBe("BAD_OUTPUT");
    }
  });
});

describe("failures never leak the key", () => {
  test("HTTP error: status and a masked excerpt only", async () => {
    const fetchImpl = async () =>
      new Response(JSON.stringify({ error: { message: `Incorrect API key provided: ${KEY}. See https://platform.openai.com/account/api-keys` } }), { status: 401 });
    const error = await rejection(provider(fetchImpl as unknown as typeof fetch).generate(TEXT, { locale: "tr" }));
    expect(error).toMatchObject({ code: "PROVIDER_ERROR" });
    expect(error.message).toContain("HTTP 401");
    expect(error.message).not.toContain(KEY);
    expect(error.message).not.toContain("platform.openai.com");
  });

  test("network error and timeout get their own messages", async () => {
    const network = async () => {
      throw new TypeError(`fetch failed for ${KEY}`);
    };
    const e1 = await rejection(provider(network as unknown as typeof fetch).generate(TEXT, { locale: "tr" }));
    expect(e1).toMatchObject({ code: "PROVIDER_ERROR", message: "Ses sağlayıcısına ulaşılamadı." });

    const timeout = async () => {
      throw new DOMException("timed out", "TimeoutError");
    };
    const e2 = await rejection(provider(timeout as unknown as typeof fetch).generate(TEXT, { locale: "tr" }));
    expect(e2.message).toContain("zaman aşımı");
    for (const e of [e1, e2]) expect(e.message).not.toContain(KEY);
  });
});

describe("transcriptMatches", () => {
  test("ignores case, punctuation and small spoken differences, but not a different text", () => {
    expect(transcriptMatches("Bu bir deneme metnidir. 12 örnek var.", "bu bir deneme metnidir on iki örnek var")).toBe(true);
    expect(transcriptMatches("Bu bir deneme metnidir.", "Elbette! Size yardımcı olabilirim.")).toBe(false);
    expect(transcriptMatches("Bu bir deneme metnidir.", "Bu bir deneme metnidir. " + "ek ".repeat(30))).toBe(false);
    expect(transcriptMatches("...", "x")).toBe(false);
  });

  test("Turkish dotted/dotless I is lower-cased the Turkish way", () => {
    expect(transcriptMatches("IŞIK İLE", "ışık ile")).toBe(true);
  });
});

describe("chunkText", () => {
  test("keeps short text whole and packs paragraphs while they fit", () => {
    expect(chunkText("Bir.\n\nİki.", 100)).toEqual(["Bir.\n\nİki."]);
    expect(chunkText("Bir.\n\nİki.", 5)).toEqual(["Bir.", "İki."]);
  });

  test("cuts a long paragraph at sentence ends, then at words, never above the limit", () => {
    const sentences = chunkText("Birinci cümle burada. İkinci cümle burada. Üçüncü cümle.", 25);
    expect(sentences).toEqual(["Birinci cümle burada.", "İkinci cümle burada.", "Üçüncü cümle."]);
    const long = chunkText("kelime ".repeat(20).trim(), 30);
    expect(long.every((piece) => piece.length <= 30)).toBe(true);
    expect(long.join(" ")).toBe("kelime ".repeat(20).trim());
    expect(chunkText("a".repeat(70), 30).every((piece) => piece.length <= 30)).toBe(true);
  });

  test("empty input gives no chunks", () => {
    expect(chunkText(" \n\n ")).toEqual([]);
  });
});

describe("mp3 joining", () => {
  test("stripId3 removes an ID3v2 tag and an ID3v1 block, concatMp3 keeps the first tag", () => {
    const withTag = mp3WithId3(5);
    const frames = createSilentMp3(0.1).bytes;
    expect(stripId3(withTag).length).toBe(frames.length);
    const v1 = new Uint8Array(frames.length + 128);
    v1.set(frames);
    v1.set([0x54, 0x41, 0x47], frames.length);
    expect(stripId3(v1).length).toBe(frames.length);
    expect(concatMp3([withTag, withTag]).length).toBe(withTag.length + frames.length);
    expect(concatMp3([frames])).toBe(frames);
  });
});
