// Fingerprint of the canonical text a machine translation was made from (ADR-005: `sourceTextHash`).
// If the Turkish text changes, the hash changes, and the English text is stale.
import { createHash } from "node:crypto";
import type { TranslatableText } from "./types";

export function hashCanonicalText({ title, summary, body, period, coverImageAlt, extraImageAlts }: TranslatableText): string {
  // JSON of an array keeps field boundaries unambiguous ("ab"+"c" must not equal "a"+"bc") and null distinct from "".
  // The photo's alt text is part of the hash only when there is one: places without a photo keep the hash they had before
  // ADR-026, so adding the field does not make every existing translation stale.
  // The alt texts of further photos (ADR-027) are appended only when there are some, so a place with one photo keeps
  // the hash it had under ADR-026 as well.
  const fields = extraImageAlts?.length
    ? [title, summary, body, period, coverImageAlt ?? null, extraImageAlts]
    : coverImageAlt
      ? [title, summary, body, period, coverImageAlt]
      : [title, summary, body, period];
  return createHash("sha256").update(JSON.stringify(fields)).digest("hex");
}
