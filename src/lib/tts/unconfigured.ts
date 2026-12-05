// Used where generating audio must not silently fall back to the mock (production without a provider, or a TTS_PROVIDER
// value we do not support yet): every call fails with a clear message instead (same idea as ADR-018 §7).
import { TtsError, type GeneratingTtsProvider } from "./types";

export function createUnconfiguredTtsProvider(reason: string): GeneratingTtsProvider {
  return {
    mode: "generate",
    kind: "unconfigured",
    id: "unconfigured",
    problem: reason,
    async generate() {
      throw new TtsError("NOT_CONFIGURED", reason);
    },
  };
}
