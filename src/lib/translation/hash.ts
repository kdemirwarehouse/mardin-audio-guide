// Fingerprint of the canonical text a machine translation was made from (ADR-005: `sourceTextHash`).
// If the Turkish text changes, the hash changes, and the English text is stale.
import { createHash } from "node:crypto";
import type { TranslatableText } from "./types";

export function hashCanonicalText({ title, summary, body, period }: TranslatableText): string {
  // JSON of an array keeps field boundaries unambiguous ("ab"+"c" must not equal "a"+"bc") and null distinct from "".
  return createHash("sha256").update(JSON.stringify([title, summary, body, period])).digest("hex");
}
