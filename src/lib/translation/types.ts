// The translation provider contract (T13, ADR-018). The rest of the app only knows these types, so swapping OpenAI for
// another provider means writing one new file and changing `getTranslator` - nothing else.

/** The texts of a place that get translated. Sources and everything language-neutral are NOT translated. */
export interface TranslatableText {
  title: string;
  summary: string | null;
  /** Markdown. */
  body: string;
  period: string | null;
  /**
   * Alt text of the cover photo (ADR-026). Null (or absent) when the place has no photo. Optional so that code written
   * before the photo existed (tests/e2e/seed.ts) keeps compiling; the translators always return it.
   */
  coverImageAlt?: string | null;
  /**
   * Alt texts of the 2nd to 5th photo, in photo order (ADR-027). Absent or empty when the place has at most one photo.
   * Optional for the same reason as `coverImageAlt`.
   */
  extraImageAlts?: string[];
}

export interface TranslateOptions {
  from: string;
  to: string;
  /** Aborts the request (caller-side deadline). Providers add their own timeout on top. */
  signal?: AbortSignal;
}

export type TranslatorKind = "openai" | "mock" | "unconfigured";

export interface Translator {
  readonly kind: TranslatorKind;
  /**
   * Stable id stored on the TranslationJob, e.g. "openai:gpt-5-mini" or "mock". Switching provider changes the id,
   * which is what makes already-translated text get translated again. Never contains a key.
   */
  readonly id: string;
  translate(text: TranslatableText, options: TranslateOptions): Promise<TranslatableText>;
}

export type TranslationErrorCode =
  | "NOT_CONFIGURED" // no API key where a real provider is required
  | "TIMEOUT"
  | "NETWORK" // fetch failed before any response
  | "HTTP" // provider answered with an error status
  | "BAD_OUTPUT"; // answer was not the JSON we asked for

/**
 * The only error a Translator throws. Its message is written by us and is safe to store in the database and show in
 * the admin: it never contains the API key or the provider's raw response body.
 */
export class TranslationError extends Error {
  readonly code: TranslationErrorCode;
  constructor(code: TranslationErrorCode, message: string) {
    super(message);
    this.name = "TranslationError";
    this.code = code;
  }
}
