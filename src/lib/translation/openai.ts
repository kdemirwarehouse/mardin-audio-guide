// OpenAI translator (T13, ADR-018 §6, §8). Plain `fetch` against the Chat Completions API with a strict JSON schema -
// no SDK, so no new dependency for one HTTP call.
//
// Key safety: the key is only ever placed in the Authorization header. Every error thrown from here is built from our
// own text (plus a short, key-masked excerpt of the provider's message), because errors end up in the database,
// the admin screen and the logs.
import { assertEnglishOutput } from "./language-guard";
import { buildSystemPrompt, buildUserPayload } from "./prompt";
import { TranslationError, type TranslatableText, type Translator } from "./types";

export const DEFAULT_OPENAI_MODEL = "gpt-5-mini";
const ENDPOINT = "https://api.openai.com/v1/chat/completions";
/** One provider call. The admin pages allow 300 s (ADR-021) and one action makes one call, so 120 s leaves a wide margin. */
export const DEFAULT_TIMEOUT_MS = 120_000;
const MAX_TIMEOUT_MS = 280_000;

/** TRANSLATION_TIMEOUT_MS: a positive integer, capped below the 300 s page limit; anything else falls back to the default. */
export function parseTimeoutMs(raw: string | undefined): number {
  const value = Number(raw?.trim());
  if (!raw?.trim() || !Number.isInteger(value) || value <= 0) return DEFAULT_TIMEOUT_MS;
  return Math.min(value, MAX_TIMEOUT_MS);
}

/**
 * Reasoning models (gpt-5 family and later, o-series) think before they answer; at the default effort a 300-word
 * translation can take minutes. "low" is accepted by every one of them ("minimal" is not accepted by gpt-5.1 and later).
 * Other models reject the parameter, so it is only sent where it is known to be understood.
 */
export function reasoningEffortFor(model: string): "low" | null {
  const name = model.toLowerCase();
  if (name.includes("-chat")) return null;
  return /^(gpt-[5-9]|o\d)/.test(name) ? "low" : null;
}

const OUTPUT_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    summary: { type: ["string", "null"] },
    body: { type: "string" },
    period: { type: ["string", "null"] },
    coverImageAlt: { type: ["string", "null"] },
    extraImageAlts: { type: "array", items: { type: "string" } },
  },
  required: ["title", "summary", "body", "period", "coverImageAlt", "extraImageAlts"],
  additionalProperties: false,
} as const;

export interface OpenAiOptions {
  apiKey: string;
  model?: string;
  timeoutMs?: number;
  /** Test seam; defaults to the global fetch. */
  fetchImpl?: typeof fetch;
}

/** Keeps provider error text short and makes sure the key cannot leak through it. */
function safeExcerpt(raw: string, apiKey: string): string {
  const masked = apiKey ? raw.split(apiKey).join("[key]") : raw;
  return masked
    .replace(/sk-[A-Za-z0-9_-]{8,}/g, "[key]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 200);
}

/** A required field must come back non-empty; an optional one must stay empty exactly when the source was empty. */
function readField(record: Record<string, unknown>, key: string, source: string | null, required: boolean): string | null {
  const value = record[key];
  const missing = value === null || value === undefined || (typeof value === "string" && value.trim() === "");
  if (!missing && typeof value !== "string") {
    throw new TranslationError("BAD_OUTPUT", `Sağlayıcı "${key}" alanını beklenmeyen biçimde döndürdü.`);
  }
  if (!missing) {
    // Rule 6 (prompt): never invent text for an empty field.
    if (!required && (source === null || source.trim() === "")) return source;
    return value as string;
  }
  if (required) throw new TranslationError("BAD_OUTPUT", `Sağlayıcı "${key}" alanını boş döndürdü.`);
  if (source === null || source.trim() === "") return source;
  throw new TranslationError("BAD_OUTPUT", `Sağlayıcı dolu "${key}" alanını boş döndürdü.`);
}

/** The list of further alt texts: as long as the source's, every entry a non-empty string. An empty source list stays empty. */
function readAltList(record: Record<string, unknown>, source: string[]): string[] {
  const value = record.extraImageAlts;
  if (source.length === 0) return [];
  if (!Array.isArray(value) || value.length !== source.length || value.some((item) => typeof item !== "string" || item.trim() === "")) {
    throw new TranslationError("BAD_OUTPUT", 'Sağlayıcı "extraImageAlts" alanını beklenen sayıda dolu metinle döndürmedi.');
  }
  return value as string[];
}

function parseOutput(content: unknown, source: TranslatableText): TranslatableText {
  if (typeof content !== "string") throw new TranslationError("BAD_OUTPUT", "Sağlayıcı boş yanıt döndürdü.");
  let data: unknown;
  try {
    data = JSON.parse(content);
  } catch {
    throw new TranslationError("BAD_OUTPUT", "Sağlayıcının yanıtı geçerli JSON değil.");
  }
  const record = (typeof data === "object" && data !== null ? data : {}) as Record<string, unknown>;
  return {
    title: readField(record, "title", source.title, true) as string,
    summary: readField(record, "summary", source.summary, false),
    body: readField(record, "body", source.body, true) as string,
    period: readField(record, "period", source.period, false),
    coverImageAlt: readField(record, "coverImageAlt", source.coverImageAlt ?? null, false),
    extraImageAlts: readAltList(record, source.extraImageAlts ?? []),
  };
}

export function createOpenAiTranslator(options: OpenAiOptions): Translator {
  const { apiKey, model = DEFAULT_OPENAI_MODEL, timeoutMs = DEFAULT_TIMEOUT_MS, fetchImpl = fetch } = options;
  const effort = reasoningEffortFor(model);

  return {
    kind: "openai",
    id: `openai:${model}`,
    async translate(text, { from, to, signal }) {
      const deadline = AbortSignal.timeout(timeoutMs);
      const combined = signal ? AbortSignal.any([signal, deadline]) : deadline;

      let response: Response;
      try {
        response = await fetchImpl(ENDPOINT, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: buildSystemPrompt(from, to) },
              { role: "user", content: buildUserPayload(text) },
            ],
            response_format: {
              type: "json_schema",
              json_schema: { name: "translation", strict: true, schema: OUTPUT_SCHEMA },
            },
            ...(effort ? { reasoning_effort: effort } : {}),
          }),
          signal: combined,
        });
      } catch (error) {
        const name = error instanceof Error ? error.name : "";
        if (name === "TimeoutError" || name === "AbortError") {
          throw new TranslationError("TIMEOUT", "Çeviri sağlayıcısı zamanında yanıt vermedi (zaman aşımı).");
        }
        throw new TranslationError("NETWORK", "Çeviri sağlayıcısına ulaşılamadı.");
      }

      if (!response.ok) {
        let detail = "";
        try {
          const payload: unknown = await response.json();
          const message = (payload as { error?: { message?: unknown } } | null)?.error?.message;
          if (typeof message === "string") detail = safeExcerpt(message, apiKey);
        } catch {
          // The status code alone is enough.
        }
        throw new TranslationError(
          "HTTP",
          `Çeviri sağlayıcısı hata döndürdü (HTTP ${response.status})${detail ? `: ${detail}` : "."}`,
        );
      }

      let payload: unknown;
      try {
        payload = await response.json();
      } catch {
        throw new TranslationError("BAD_OUTPUT", "Sağlayıcının yanıtı okunamadı.");
      }
      const message = (
        payload as { choices?: { message?: { content?: unknown; refusal?: unknown } }[] } | null
      )?.choices?.[0]?.message;
      if (message?.refusal) throw new TranslationError("BAD_OUTPUT", "Sağlayıcı çeviriyi reddetti.");
      const result = parseOutput(message?.content, text);
      if (to === "en") assertEnglishOutput(text, result);
      return result;
    },
  };
}
