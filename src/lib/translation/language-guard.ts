// Output guard for TR -> EN (ADR-025). The English text is published without human review (ADR-005), and a model can
// answer with the Turkish text unchanged. This check refuses such an answer; the caller turns it into a failed job.
// It is a cheap heuristic, not language detection: it must reject text that is still Turkish and accept English that
// merely contains Turkish names (Kutbeddin İlgazi, Şar Mahallesi) and terms (medrese, mihrab).
import { TranslationError, type TranslatableText } from "./types";

export const NOT_ENGLISH_MESSAGE = "Çeviri İngilizce değil; yayınlanmadı.";

/** Frequent Turkish function words that are not English words. Names and architectural terms are not in here. */
const TURKISH_WORDS = new Set([
  "ve", "bir", "bu", "şu", "ile", "olarak", "için", "da", "de", "ise", "ancak", "daha", "gibi", "kadar", "sonra",
  "tarafından", "olan", "çok", "veya", "ama", "fakat", "her", "ki", "mi", "değil", "yapılmıştır", "edilmiştir",
]);
const TURKISH_LETTERS = /[çğışöüÇĞİŞÖÜ]/g;

/** Share of Turkish function words among the words (0.08 = 8 %). Turkish prose is around 15 %+, English with names ~0 %. */
const WORD_RATIO_LIMIT = 0.08;
const MIN_WORDS = 4;
/** Share of ç ğ ı ş ö ü among the letters. Turkish prose is around 10 %; English with many Turkish names stays under 2 %. */
const LETTER_RATIO_LIMIT = 0.04;
const MIN_LETTERS = 60;
/** Below this many words, "identical to the source" can be legitimate (a bare name), so it is not checked. */
const MIN_WORDS_FOR_IDENTITY = 3;

function normalize(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function words(text: string): string[] {
  return text
    .replace(/\]\([^)]*\)/g, "]") // Markdown link targets are not prose
    .split(/[^\p{L}]+/u)
    .filter(Boolean);
}

function looksTurkish(text: string): boolean {
  const list = words(text);
  if (list.length >= MIN_WORDS) {
    const hits = list.filter((word) => TURKISH_WORDS.has(word.toLowerCase())).length;
    if (hits / list.length >= WORD_RATIO_LIMIT) return true;
  }
  const letters = (text.match(/\p{L}/gu) ?? []).length;
  if (letters >= MIN_LETTERS) {
    const turkish = (text.match(TURKISH_LETTERS) ?? []).length;
    if (turkish / letters >= LETTER_RATIO_LIMIT) return true;
  }
  return false;
}

function unchanged(source: string | null, result: string | null): boolean {
  if (!source || !result) return false;
  const a = normalize(source);
  return words(a).length >= MIN_WORDS_FOR_IDENTITY && a === normalize(result);
}

/** Throws BAD_OUTPUT when the "English" body, summary or photo alt text is the source text or still reads as Turkish. */
export function assertEnglishOutput(source: TranslatableText, result: TranslatableText): void {
  const bad =
    unchanged(source.body, result.body) ||
    unchanged(source.summary, result.summary) ||
    unchanged(source.coverImageAlt ?? null, result.coverImageAlt ?? null) ||
    (source.extraImageAlts ?? []).some((alt, index) => unchanged(alt, result.extraImageAlts?.[index] ?? null)) ||
    (result.extraImageAlts ?? []).some((alt) => looksTurkish(alt)) ||
    looksTurkish(result.body) ||
    (result.summary !== null && looksTurkish(result.summary)) ||
    (!!result.coverImageAlt && looksTurkish(result.coverImageAlt));
  if (bad) throw new TranslationError("BAD_OUTPUT", NOT_ENGLISH_MESSAGE);
}
