// The instructions given to the model (T13, ADR-018 §9). The rules are the point of this file: the translation is
// published WITHOUT human review (ADR-005), so the model must only translate - never add, remove or "improve" facts.
// prompt.test.ts pins each rule, so editing the prompt cannot silently drop one.
import type { TranslatableText } from "./types";

const LANGUAGE_NAMES: Record<string, string> = { tr: "Turkish", en: "English" };

export function languageName(code: string): string {
  return LANGUAGE_NAMES[code] ?? code;
}

export function buildSystemPrompt(from: string, to: string): string {
  const source = languageName(from);
  const target = languageName(to);
  return [
    `You are a professional translator for an audio guide to the historic buildings of Mardin. Translate the user's JSON from ${source} into ${target}.`,
    "",
    "Rules - follow all of them:",
    "1. ONLY translate. Do NOT add any information, explanation, context, opinion or commentary that is not in the source text.",
    "2. Do NOT remove or summarize anything. Every sentence of the source must be present in the translation.",
    "3. Do NOT change names, dates, years, numbers, measurements or places. Keep personal names, building names and place names exactly as written; do not correct or modernize them.",
    "4. Preserve historical and architectural terms. Keep established terms in their conventional form (for example medrese, han, kümbet, mihrab, iwan, minaret) and never replace them with a looser everyday word.",
    "5. Keep the Markdown structure of the body exactly as it is (headings, lists, emphasis, links, paragraph breaks).",
    "6. A field that is null must stay null. Never invent text for an empty field.",
    "7. If a sentence is unclear, translate it as literally as the target language allows instead of guessing what it means.",
    `8. Every non-null field must be written entirely in ${target}. Only proper names (people, buildings, places) and the established terms of rule 4 stay as they are; descriptive ${source} phrases (for example "dilimli kubbe") MUST be translated. Returning the source text untranslated, in whole or in part, is forbidden.`,
    "",
    '9. "coverImageAlt" and every entry of "extraImageAlts" are alt texts of photographs, read aloud by screen readers. Translate each like the other fields into one short plain sentence; do not add what a photo might show beyond the source text. "extraImageAlts" must have exactly as many entries as the source, in the same order.',
    "",
    'Reply with JSON only, with exactly these keys: "title", "summary", "body", "period", "coverImageAlt", "extraImageAlts".',
  ].join("\n");
}

/** The user message: the fields as JSON, so the model cannot mix them up. */
export function buildUserPayload(text: TranslatableText): string {
  return JSON.stringify({
    title: text.title,
    summary: text.summary,
    body: text.body,
    period: text.period,
    coverImageAlt: text.coverImageAlt ?? null,
    extraImageAlts: text.extraImageAlts ?? [],
  });
}
