// The ear-test runner (T15b, ADR-020 §6): reads the same placeholder paragraphs, in Turkish and in English, with every
// provider that is configured and writes the MP3 files to a folder that git ignores. It decides nothing; the owner listens and fills
// docs/tts/comparison.md. Relative imports on purpose: `tsx` runs this outside Next (no "@/" alias).
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { createMockTtsProvider } from "../mock";
import { createOpenAiTtsProvider, DEFAULT_OPENAI_TTS_MODEL, DEFAULT_OPENAI_TTS_VOICE } from "../openai";
import { describeError, knownSecrets } from "../redact";
import type { GeneratingTtsProvider } from "../types";
import { SAMPLE_LOCALES, SAMPLE_PARAGRAPHS, type SampleLocale, type SampleParagraph } from "./paragraphs";

type Env = Record<string, string | undefined>;

export const SAMPLES_DIR = "tts-samples";

export interface SampleProvider {
  /** Folder name, e.g. "mock" or "openai-gpt-audio-1.5-marin". */
  name: string;
  provider: GeneratingTtsProvider;
}

export interface SkippedProvider {
  name: string;
  reason: string;
}

/** Providers that can run with this environment, and the ones that were left out with the reason. Never throws. */
export function sampleProviders(env: Env): { providers: SampleProvider[]; skipped: SkippedProvider[] } {
  const providers: SampleProvider[] = [{ name: "mock", provider: createMockTtsProvider() }];
  const skipped: SkippedProvider[] = [];

  const apiKey = env.TTS_API_KEY?.trim();
  if (!apiKey) {
    skipped.push({ name: "openai", reason: "yapılandırılmamış: TTS_API_KEY yok" });
  } else {
    const model = env.TTS_MODEL?.trim() || DEFAULT_OPENAI_TTS_MODEL;
    const voice = env.TTS_VOICE?.trim() || DEFAULT_OPENAI_TTS_VOICE;
    try {
      providers.push({ name: `openai-${model}-${voice}`, provider: createOpenAiTtsProvider({ apiKey, model, voice }) });
    } catch (error) {
      skipped.push({ name: "openai", reason: describeError(error, knownSecrets(env)) });
    }
  }
  return { providers, skipped };
}

export interface SampleResult {
  provider: string;
  locale: SampleLocale;
  paragraph: string;
  file: string | null;
  bytes: number | null;
  /** Wall-clock time of the provider call: part of the comparison (the "süre" row). */
  generationMs: number | null;
  voice: string | null;
  error: string | null;
}

export interface SampleManifest {
  createdAt: string;
  /** Characters per paragraph and language: cost depends on length, so it is recorded next to the file. */
  paragraphs: { id: string; characters: Record<SampleLocale, number>; tests: string }[];
  skipped: SkippedProvider[];
  results: SampleResult[];
}

export interface RunOptions {
  env: Env;
  /** Parent folder; defaults to "tts-samples" under the current directory. */
  outDir?: string;
  paragraphs?: readonly SampleParagraph[];
  /** Languages to read; defaults to both. */
  locales?: readonly SampleLocale[];
  /** Test seam: replaces the provider list. */
  providers?: { providers: SampleProvider[]; skipped: SkippedProvider[] };
  now?: () => Date;
  log?: (line: string) => void;
}

export async function runSamples(options: RunOptions): Promise<{ dir: string; manifest: SampleManifest }> {
  const { env, outDir = SAMPLES_DIR, paragraphs = SAMPLE_PARAGRAPHS, locales = SAMPLE_LOCALES, now = () => new Date(), log = () => {} } = options;
  const { providers, skipped } = options.providers ?? sampleProviders(env);
  const secrets = knownSecrets(env);
  const started = now();
  const dir = path.join(outDir, started.toISOString().replace(/[:.]/g, "-"));

  const results: SampleResult[] = [];
  for (const { name, provider } of providers) {
    await mkdir(path.join(dir, name), { recursive: true });
    for (const locale of locales) {
      for (const paragraph of paragraphs) {
        const label = `${name}/${locale}-${paragraph.id}`;
        const t0 = performance.now();
        try {
          const audio = await provider.generate(paragraph.text[locale], { locale });
          const file = path.join(name, `${locale}-${paragraph.id}.mp3`);
          await writeFile(path.join(dir, file), audio.bytes);
          const generationMs = Math.round(performance.now() - t0);
          results.push({ provider: name, locale, paragraph: paragraph.id, file, bytes: audio.bytes.length, generationMs, voice: audio.voice, error: null });
          log(`  ✓ ${label}  ${(audio.bytes.length / 1024).toFixed(0)} KB  ${generationMs} ms`);
        } catch (error) {
          const message = describeError(error, secrets);
          results.push({ provider: name, locale, paragraph: paragraph.id, file: null, bytes: null, generationMs: null, voice: null, error: message });
          log(`  ✗ ${label}  ${message}`);
        }
      }
    }
  }

  const manifest: SampleManifest = {
    createdAt: started.toISOString(),
    paragraphs: paragraphs.map(({ id, text, tests }) => ({
      id,
      characters: Object.fromEntries(locales.map((locale) => [locale, text[locale].length])) as Record<SampleLocale, number>,
      tests,
    })),
    skipped,
    results,
  };
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(dir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
  return { dir, manifest };
}
