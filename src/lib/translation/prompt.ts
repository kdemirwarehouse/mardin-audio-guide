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
    "3. Do NOT change names, dates, years, numbers, measurements or places. Keep personal names, building names and place names exactly as written; do not correct or modernize them. Exactly two things are translated even though they contain names and numbers: the type word of the building in \"title\" (rule 10) and the wording of \"period\" (rule 11). The names and the numbers themselves still stay.",
    "4. Preserve historical and architectural terms. Keep established terms in their conventional form (for example medrese, han, kümbet, mihrab, iwan, minaret) and never replace them with a looser everyday word.",
    "5. Keep the Markdown structure of the body exactly as it is (headings, lists, emphasis, links, paragraph breaks).",
    "6. A field that is null must stay null. Never invent text for an empty field.",
    "7. If a sentence is unclear, translate it as literally as the target language allows instead of guessing what it means.",
    `8. Every non-null field must be written entirely in ${target}. Only proper names (people, buildings, places) and the established terms of rule 4 stay as they are; descriptive ${source} phrases (for example "dilimli kubbe") MUST be translated. Returning the source text untranslated, in whole or in part, is forbidden.`,
    "",
    '9. "coverImageAlt" and every entry of "extraImageAlts" are alt texts of photographs, read aloud by screen readers. Translate each like the other fields into one short plain sentence; do not add what a photo might show beyond the source text. "extraImageAlts" must have exactly as many entries as the source, in the same order.',
    "",
    '10. "title": keep the proper name of the building, but translate the Turkish type word into English: Medresesi -> Madrasa, Camii -> Mosque, Kilisesi -> Church, Müzesi -> Museum, Konağı -> Mansion, Hamamı -> Bath, Kervansarayı -> Caravanserai, Kalesi -> Castle, Manastırı -> Monastery (so "Kasımiye Medresesi" becomes "Kasımiye Madrasa"). If the building has an established English name you may use it and keep the original name in brackets, for example "Great Mosque of Mardin (Ulu Camii)". Names inside brackets stay exactly as written. Never leave a Turkish type word outside the brackets.',
    '11. "period": numbers, years and the names of dynasties or states stay the same, but the whole phrase must be translated into natural English, for example "15. yüzyılın ikinci yarısı" becomes "second half of the 15th century" and "Artuklu ve Akkoyunlu dönemi" becomes "Artuqid and Akkoyunlu period". No Turkish word may remain in it except a proper name.',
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
