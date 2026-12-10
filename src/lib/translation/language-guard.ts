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
/**
 * Turkish type words of buildings in their title forms ("Kasımiye Medresesi", "Ulu Camii"). They must be English in a title
 * (ADR-025, T29). Only these exact forms: the bare architectural terms of the prompt's rule 4 (medrese, han, kümbet) are legal English text.
 */
const TURKISH_TYPE_WORDS = new Set([
  "medresesi", "camii", "cami", "camisi", "mescidi", "kilisesi", "manastırı", "müzesi", "konağı", "hamamı", "kervansarayı",
  "kalesi", "sarayı", "köşkü", "türbesi", "kümbeti", "külliyesi", "çeşmesi", "hanı", "evi", "şehitliği",
]);
/** Turkish words of a period phrase ("15. yüzyılın ikinci yarısında", "Artuklu ve Akkoyunlu dönemi"). Names and numbers are not in here. */
const TURKISH_PERIOD_WORDS = new Set([
  "ve", "ile", "bir", "olarak", "yüzyıl", "yüzyılın", "yüzyılda", "yüzyılı", "yy", "dönem", "dönemi", "döneminde", "dönemine", "yıl", "yılı", "yılında", "yılları", "yıllarında",
  "yarısı", "yarısında", "ikinci", "birinci", "ilk", "başı", "başında", "sonu", "sonunda", "ortası", "ortasında", "çeyreği",
  "tamamlandı", "yapıldı", "inşa", "arası", "arasında", "öncesi", "sonrası", "sonrasında", "itibaren", "kadar", "civarı", "civarında",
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

/** Letters and words of `text` without anything in brackets: a name kept in brackets ("Great Mosque (Ulu Camii)") is allowed. */
function outsideBrackets(text: string): string[] {
  return words(text.replace(/\([^)]*\)/g, " "));
}

/** A title still carrying a Turkish building type word outside brackets ("Kasımiye Medresesi"). Short text: a word list, no ratios. */
function titleStillTurkish(title: string): boolean {
  return outsideBrackets(title).some((word) => TURKISH_TYPE_WORDS.has(word.toLocaleLowerCase("tr")));
}

/** A period phrase with a Turkish word left in it. Numbers, dynasty names and English words pass. */
function periodStillTurkish(period: string): boolean {
  return outsideBrackets(period).some((word) => {
    const lower = word.toLocaleLowerCase("tr");
    return TURKISH_PERIOD_WORDS.has(lower) || TURKISH_WORDS.has(lower);
  });
}

/** Throws BAD_OUTPUT when the "English" title, period, body, summary or photo alt text is the source text or still reads as Turkish. */
export function assertEnglishOutput(source: TranslatableText, result: TranslatableText): void {
  const bad =
    unchanged(source.body, result.body) ||
    unchanged(source.summary, result.summary) ||
    unchanged(source.coverImageAlt ?? null, result.coverImageAlt ?? null) ||
    (source.extraImageAlts ?? []).some((alt, index) => unchanged(alt, result.extraImageAlts?.[index] ?? null)) ||
    (result.extraImageAlts ?? []).some((alt) => looksTurkish(alt)) ||
    titleStillTurkish(result.title) ||
    (result.period !== null && periodStillTurkish(result.period)) ||
    looksTurkish(result.body) ||
    (result.summary !== null && looksTurkish(result.summary)) ||
    (!!result.coverImageAlt && looksTurkish(result.coverImageAlt));
  if (bad) throw new TranslationError("BAD_OUTPUT", NOT_ENGLISH_MESSAGE);
}
