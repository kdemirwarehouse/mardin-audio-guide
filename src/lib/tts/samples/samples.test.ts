// No real API call: the OpenAI provider is only built (never run) here, and fake providers do the generating.
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { createMockTtsProvider } from "../mock";
import { looksLikeMp3 } from "../mp3";
import { TtsError, type GeneratingTtsProvider } from "../types";
import { SAMPLE_LOCALES, SAMPLE_PARAGRAPHS, SAMPLE_TEXT } from "./paragraphs";
import { runSamples, sampleProviders } from "./run";

let out: string;
beforeEach(async () => {
  out = await mkdtemp(path.join(tmpdir(), "tts-samples-test-"));
});
afterEach(async () => {
  await rm(out, { recursive: true, force: true });
});

const fixedNow = () => new Date("2026-12-05T10:20:30.456Z");

describe("sample paragraphs", () => {
  test("are placeholders: 2-3 paragraphs, Turkish letters, no invented history", () => {
    expect(SAMPLE_PARAGRAPHS.length).toBeGreaterThanOrEqual(2);
    expect(SAMPLE_PARAGRAPHS.length).toBeLessThanOrEqual(3);
    expect(SAMPLE_TEXT.tr).toMatch(/Örnek Yapı/);
    expect(SAMPLE_TEXT.tr).toMatch(/[çğıöşü]/);
    expect(SAMPLE_TEXT.en).toMatch(/Example Building/);
    for (const locale of SAMPLE_LOCALES) {
      // AGENTS.md §8: no century or year (a 3-4 digit number or "yüzyıl"/"century"), whatever else the text says.
      expect(SAMPLE_TEXT[locale]).not.toMatch(/\b\d{3,4}\b|yüzyıl|century|\bMS\b|\bMÖ\b|\bBC\b|\bAD\b/i);
      for (const paragraph of SAMPLE_PARAGRAPHS) expect(paragraph.text[locale].length).toBeLessThan(700);
    }
  });

  test("every Turkish paragraph has an English twin with the same id, the same numbers and the same markers", () => {
    expect(SAMPLE_LOCALES).toEqual(["tr", "en"]);
    expect(new Set(SAMPLE_PARAGRAPHS.map((p) => p.id)).size).toBe(SAMPLE_PARAGRAPHS.length);
    const count = (text: string, mark: string) => text.split(mark).length - 1;
    for (const { id, text } of SAMPLE_PARAGRAPHS) {
      expect(text.tr.trim(), id).not.toBe("");
      expect(text.en.trim(), id).not.toBe("");
      expect(text.en, id).not.toBe(text.tr);
      // Numbers, the question, the exclamation and the kept markers survive the translation.
      expect(text.en.match(/\d+/g) ?? [], id).toEqual(text.tr.match(/\d+/g) ?? []);
      expect(count(text.en, "?"), id).toBe(count(text.tr, "?"));
      expect(count(text.en, "!"), id).toBe(count(text.tr, "!"));
      for (const marker of ["TODO", "Lorem ipsum"]) expect(text.en.includes(marker), id).toBe(text.tr.includes(marker));
    }
    expect(SAMPLE_TEXT.en.split("\n\n")).toHaveLength(SAMPLE_TEXT.tr.split("\n\n").length);
  });
});

describe("sampleProviders", () => {
  test("without TTS_API_KEY only the mock runs and openai is reported as not configured", () => {
    const { providers, skipped } = sampleProviders({});
    expect(providers.map((p) => p.name)).toEqual(["mock"]);
    expect(skipped).toEqual([{ name: "openai", reason: expect.stringContaining("TTS_API_KEY") }]);
  });

  test("with a key openai joins, named after model and voice; TRANSLATION_API_KEY alone does not enable it", () => {
    const withKey = sampleProviders({ TTS_API_KEY: "sk-test-123456", TTS_VOICE: "cedar" });
    expect(withKey.providers.map((p) => p.name)).toEqual(["mock", "openai-gpt-audio-1.5-cedar"]);
    expect(withKey.skipped).toEqual([]);
    expect(sampleProviders({ TRANSLATION_API_KEY: "sk-translation-123456" }).providers.map((p) => p.name)).toEqual(["mock"]);
  });

  test("a deprecated model is reported as skipped, not thrown", () => {
    const { providers, skipped } = sampleProviders({ TTS_API_KEY: "sk-test-123456", TTS_MODEL: "tts-1-hd" });
    expect(providers.map((p) => p.name)).toEqual(["mock"]);
    expect(skipped[0]?.reason).toContain("tts-1-hd");
  });
});

describe("runSamples", () => {
  test("writes one MP3 per provider, language and paragraph plus a manifest, in a timestamped folder", async () => {
    const lines: string[] = [];
    const { dir, manifest } = await runSamples({ env: {}, outDir: out, now: fixedNow, log: (l) => lines.push(l) });

    expect(path.basename(dir)).toBe("2026-12-05T10-20-30-456Z");
    const files = (await readdir(path.join(dir, "mock"))).sort();
    expect(files).toEqual(SAMPLE_LOCALES.flatMap((locale) => SAMPLE_PARAGRAPHS.map((p) => `${locale}-${p.id}.mp3`)).sort());
    expect(files).toContain("tr-paragraf-1.mp3");
    expect(files).toContain("en-paragraf-1.mp3");
    expect(looksLikeMp3(new Uint8Array(await readFile(path.join(dir, "mock", files[0]))))).toBe(true);

    expect(manifest.results).toHaveLength(SAMPLE_LOCALES.length * SAMPLE_PARAGRAPHS.length);
    expect(manifest.results.map((r) => r.locale)).toEqual(SAMPLE_LOCALES.flatMap((locale) => SAMPLE_PARAGRAPHS.map(() => locale)));
    expect(manifest.results.map((r) => r.file)).toEqual(SAMPLE_LOCALES.flatMap((locale) => SAMPLE_PARAGRAPHS.map((p) => path.join("mock", `${locale}-${p.id}.mp3`))));
    expect(manifest.results.every((r) => r.error === null && r.bytes !== null && r.generationMs !== null)).toBe(true);
    expect(manifest.skipped[0]?.name).toBe("openai");
    const onDisk = JSON.parse(await readFile(path.join(dir, "manifest.json"), "utf8"));
    expect(onDisk.paragraphs.map((p: { id: string }) => p.id)).toEqual(SAMPLE_PARAGRAPHS.map((p) => p.id));
    expect(onDisk.results.map((r: { locale: string }) => r.locale)).toContain("en");
    expect(onDisk.paragraphs[0].characters).toEqual({ tr: SAMPLE_PARAGRAPHS[0].text.tr.length, en: SAMPLE_PARAGRAPHS[0].text.en.length });
    expect(lines.length).toBe(SAMPLE_LOCALES.length * SAMPLE_PARAGRAPHS.length);
    expect(lines.some((line) => line.includes("mock/en-paragraf-1"))).toBe(true);
  });

  test("every provider reads exactly the same texts, each with the matching locale", async () => {
    const seen: Record<string, { text: string; locale: string }[]> = { a: [], b: [] };
    const fake = (name: string): GeneratingTtsProvider => ({
      ...createMockTtsProvider(),
      id: name,
      generate: async (text, options) => {
        seen[name].push({ text, locale: options.locale });
        return createMockTtsProvider().generate(text, options);
      },
    });
    await runSamples({
      env: {},
      outDir: out,
      providers: { providers: [{ name: "a", provider: fake("a") }, { name: "b", provider: fake("b") }], skipped: [] },
    });
    const expected = SAMPLE_LOCALES.flatMap((locale) => SAMPLE_PARAGRAPHS.map((p) => ({ text: p.text[locale], locale })));
    expect(seen.a).toEqual(expected);
    expect(seen.b).toEqual(seen.a);
    // Not just equal lists: an English text is never sent with the Turkish locale or the other way round.
    expect(seen.a.filter((call) => call.locale === "en").map((call) => call.text)).toEqual(SAMPLE_PARAGRAPHS.map((p) => p.text.en));
    expect(seen.a.filter((call) => call.locale === "tr").map((call) => call.text)).toEqual(SAMPLE_PARAGRAPHS.map((p) => p.text.tr));
  });

  test("a failing provider is recorded (redacted) and does not stop the others", async () => {
    const failing: GeneratingTtsProvider = {
      ...createMockTtsProvider(),
      id: "bad",
      generate: async () => {
        throw new TtsError("PROVIDER_ERROR", "HTTP 401 for key sk-test-123456 at https://api.example.com/x");
      },
    };
    const { manifest } = await runSamples({
      env: { TTS_API_KEY: "sk-test-123456" },
      outDir: out,
      providers: { providers: [{ name: "bad", provider: failing }, { name: "mock", provider: createMockTtsProvider() }], skipped: [] },
    });
    const bad = manifest.results.filter((r) => r.provider === "bad");
    expect(bad.every((r) => r.error !== null && r.file === null)).toBe(true);
    expect(JSON.stringify(manifest)).not.toContain("sk-test-123456");
    expect(JSON.stringify(manifest)).not.toContain("api.example.com");
    expect(manifest.results.filter((r) => r.provider === "mock").every((r) => r.error === null)).toBe(true);
  });
});
