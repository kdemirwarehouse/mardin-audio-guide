// Public API of the translation providers (T13, ADR-018). Import from "@/lib/translation" only.
import { createMockTranslator } from "./mock";
import { createOpenAiTranslator, DEFAULT_OPENAI_MODEL, parseTimeoutMs } from "./openai";
import { createUnconfiguredTranslator } from "./unconfigured";
import type { Translator, TranslatorKind } from "./types";

type Env = Record<string, string | undefined>;

/**
 * Chooses the provider from the environment:
 *  - TRANSLATION_API_KEY set                      -> OpenAI (model: TRANSLATION_MODEL, default gpt-5-mini)
 *  - no key, production (VERCEL_ENV=production)  -> "unconfigured": every translation fails visibly, nothing is published
 *  - no key, anywhere else                        -> mock ("[EN] ..."), so dev and previews work without a key
 */
export function getTranslator(env: Env = process.env): Translator {
  const apiKey = env.TRANSLATION_API_KEY?.trim();
  if (apiKey) {
    return createOpenAiTranslator({
      apiKey,
      model: env.TRANSLATION_MODEL?.trim() || undefined,
      timeoutMs: parseTimeoutMs(env.TRANSLATION_TIMEOUT_MS),
    });
  }
  if (env.VERCEL_ENV === "production") return createUnconfiguredTranslator();
  return createMockTranslator();
}

/** What the admin may be told about the provider. Deliberately has no key field. */
export interface TranslationProviderInfo {
  kind: TranslatorKind;
  model: string | null;
}

export function translationProviderInfo(env: Env = process.env): TranslationProviderInfo {
  const { kind } = getTranslator(env);
  return { kind, model: kind === "openai" ? env.TRANSLATION_MODEL?.trim() || DEFAULT_OPENAI_MODEL : null };
}

export { hashCanonicalText } from "./hash";
export { createMockTranslator } from "./mock";
export {
  TranslationError,
  type TranslatableText,
  type TranslationErrorCode,
  type Translator,
  type TranslatorKind,
} from "./types";
