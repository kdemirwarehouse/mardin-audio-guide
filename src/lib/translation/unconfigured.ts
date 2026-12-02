// Used in production when TRANSLATION_API_KEY is missing (ADR-018 §7): translating with the mock there would publish
// "[EN] <Turkish text>" to real visitors. This provider fails every call with a clear message instead.
import { TranslationError, type Translator } from "./types";

export function createUnconfiguredTranslator(): Translator {
  return {
    kind: "unconfigured",
    id: "unconfigured",
    async translate() {
      throw new TranslationError("NOT_CONFIGURED", "TRANSLATION_API_KEY tanımlı değil; canlı ortamda çeviri yapılamaz.");
    },
  };
}
