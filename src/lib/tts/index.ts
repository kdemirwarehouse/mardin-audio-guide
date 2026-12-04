// Public API of the text-to-speech providers (T15a, ADR-019). Import from "@/lib/tts" only.
import { createMockTtsProvider } from "./mock";
import { createUnconfiguredTtsProvider } from "./unconfigured";
import type { GeneratingTtsProvider, TtsProviderKind } from "./types";

type Env = Record<string, string | undefined>;

/**
 * Chooses the generating provider from the environment:
 *  - TTS_PROVIDER empty or "mock", outside production -> mock (silent MP3), so dev and previews work without a key
 *  - production (VERCEL_ENV=production) without a real provider -> "unconfigured": generating fails visibly
 *  - any other TTS_PROVIDER value -> "unconfigured" ("not supported yet"); real API providers arrive in T15b
 * Uploading an MP3 by hand does not depend on this: it works everywhere.
 */
export function getTtsProvider(env: Env = process.env): GeneratingTtsProvider {
  const name = env.TTS_PROVIDER?.trim().toLowerCase() ?? "";
  if (name !== "" && name !== "mock") {
    return createUnconfiguredTtsProvider(`TTS_PROVIDER="${name}" henüz desteklenmiyor; bu sürümde yalnızca mock ve elle MP3 yükleme var.`);
  }
  if (env.VERCEL_ENV === "production") {
    return createUnconfiguredTtsProvider("Canlı ortamda otomatik ses üretimi kapalı; MP3'ü elle yükleyin.");
  }
  return createMockTtsProvider();
}

/** What the admin may be told about the provider. Deliberately has no key field. */
export interface TtsProviderInfo {
  kind: TtsProviderKind;
  canGenerate: boolean;
}

export function ttsProviderInfo(env: Env = process.env): TtsProviderInfo {
  const { kind } = getTtsProvider(env);
  return { kind, canGenerate: kind !== "unconfigured" };
}

export { looksLikeMp3 } from "./mp3";
export { createMockTtsProvider } from "./mock";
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
