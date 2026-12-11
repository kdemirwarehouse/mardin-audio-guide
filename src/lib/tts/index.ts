// Public API of the text-to-speech providers (T15a/T15b, ADR-019, ADR-020). Import from "@/lib/tts" only.
import { createMockTtsProvider } from "./mock";
import { createOpenAiTtsProvider, DEFAULT_OPENAI_TTS_MODEL, DEFAULT_OPENAI_TTS_VOICE } from "./openai";
import { createUnconfiguredTtsProvider } from "./unconfigured";
import { TtsError, type GeneratingTtsProvider, type TtsProviderKind } from "./types";

type Env = Record<string, string | undefined>;

/**
 * Chooses the generating provider from the environment (ADR-019, ADR-020):
 *  - TTS_PROVIDER empty or "mock", outside production -> mock (silent MP3), so dev and previews work without a key
 *  - production (VERCEL_ENV=production) with an empty or "mock" provider -> "unconfigured": generating fails visibly
 *  - TTS_PROVIDER="openai" -> OpenAI (TTS_API_KEY, TTS_MODEL, TTS_VOICE); without TTS_API_KEY, or with a deprecated
 *    TTS_MODEL, "unconfigured" with the reason. There is deliberately NO fallback to TRANSLATION_API_KEY (ADR-020 §4).
 *  - any other TTS_PROVIDER value -> "unconfigured" ("not supported")
 * Uploading an MP3 by hand does not depend on this: it works everywhere.
 */
export function getTtsProvider(env: Env = process.env): GeneratingTtsProvider {
  const name = env.TTS_PROVIDER?.trim().toLowerCase() ?? "";
  if (name === "openai") {
    const apiKey = env.TTS_API_KEY?.trim();
    if (!apiKey) return createUnconfiguredTtsProvider('TTS_PROVIDER="openai" seçili ama TTS_API_KEY tanımlı değil.');
    const { model, voice } = openAiSettings(env);
    try {
      return createOpenAiTtsProvider({ apiKey, model, voice });
    } catch (error) {
      if (error instanceof TtsError) return createUnconfiguredTtsProvider(error.message);
      throw error;
    }
  }
  if (name !== "" && name !== "mock") {
    return createUnconfiguredTtsProvider(`TTS_PROVIDER="${name}" desteklenmiyor; yalnızca mock, openai ve elle MP3 yükleme var.`);
  }
  if (env.VERCEL_ENV === "production") {
    return createUnconfiguredTtsProvider("Canlı ortamda otomatik ses üretimi kapalı (TTS_PROVIDER boş); MP3'ü elle yükleyin.");
  }
  return createMockTtsProvider();
}

function openAiSettings(env: Env): { model: string; voice: string } {
  return {
    model: env.TTS_MODEL?.trim() || DEFAULT_OPENAI_TTS_MODEL,
    voice: env.TTS_VOICE?.trim() || DEFAULT_OPENAI_TTS_VOICE,
  };
}

/** What the admin may be told about the provider. Deliberately has no key field. */
export interface TtsProviderInfo {
  kind: TtsProviderKind;
  canGenerate: boolean;
  /** Short name for the screen, e.g. "OpenAI gpt-audio-1.5 · marin"; null when there is nothing to generate with. */
  label: string | null;
  /** Why generating is impossible (only when `kind` is "unconfigured"). */
  problem: string | null;
  /** TTS_PROVIDER was set on purpose, so "unconfigured" is a mistake to fix and not just "automatic audio is off". */
  requested: boolean;
}

export function ttsProviderInfo(env: Env = process.env): TtsProviderInfo {
  const provider = getTtsProvider(env);
  const { kind } = provider;
  const { model, voice } = openAiSettings(env);
  const label = kind === "openai" ? `OpenAI ${model} · ${voice}` : kind === "mock" ? "Mock (sessiz deneme)" : null;
  const requested = (env.TTS_PROVIDER?.trim().toLowerCase() ?? "") !== "";
  return { kind, canGenerate: kind !== "unconfigured", label, problem: provider.problem ?? null, requested };
}

export { BULK_UNREACHABLE, runBulk, type BulkRunCallbacks, type BulkRunItem, type BulkRunResult, type BulkRunStatus } from "./bulk-run";
export { estimateTtsCostUsd, ttsPricing, type TtsPricing } from "./pricing";
export { looksLikeMp3 } from "./mp3";
export { createMockTtsProvider } from "./mock";
export { createOpenAiTtsProvider, DEFAULT_OPENAI_TTS_MODEL, DEFAULT_OPENAI_TTS_VOICE } from "./openai";
export { describeError, redactSecrets } from "./redact";
export { assertUsableTtsModel, DEPRECATED_TTS_MODELS, isDeprecatedTtsModel } from "./models";
export { buildSpeechScript, hashSpeechText, stripMarkdown, type SpeechSource } from "./script";
export {
  TtsError,
  type GenerateOptions,
  type GeneratingTtsProvider,
  type ManualTtsProvider,
  type TtsAudio,
  type TtsErrorCode,
  type TtsProvider,
  type TtsProviderKind,
  type UploadedFile,
} from "./types";
export { cleanVoiceNote, createManualUploadProvider, MAX_AUDIO_BYTES, validateMp3Upload } from "./upload";
export {
  audioStorageKind,
  createBlobAudioStorage,
  createLocalAudioStorage,
  createUnconfiguredAudioStorage,
  getAudioStorage,
  LOCAL_AUDIO_URL_PREFIX,
  type AudioStorage,
  type AudioStorageKind,
} from "./storage";
