// Models that must never be used for narration (T15a, ADR-019). They are deprecated; a T15b provider that is
// configured with one of them must fail loudly instead of quietly depending on something that will be switched off.
import { TtsError } from "./types";

export const DEPRECATED_TTS_MODELS = ["tts-1", "tts-1-hd", "gpt-4o-mini-tts"] as const;

export function isDeprecatedTtsModel(model: string): boolean {
  const name = model.trim().toLowerCase();
  // Dated snapshots ("tts-1-hd-1106", "gpt-4o-mini-tts-2025-12-15") are the same deprecated family.
  return DEPRECATED_TTS_MODELS.some((deprecated) => name === deprecated || name.startsWith(`${deprecated}-`));
}

export function assertUsableTtsModel(model: string): void {
  if (isDeprecatedTtsModel(model)) {
    throw new TtsError("DEPRECATED_MODEL", `"${model}" kullanımdan kalkmış bir ses modeli; kullanılamaz.`);
  }
}
