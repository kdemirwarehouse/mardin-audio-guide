// The photo credit line is stored once, in Turkish ("Foto: Ad Soyad, CC BY-SA 4.0", see commons.ts and fields.ts). Pages in
// another language show the label in that language. Only the label at the very start is replaced, at display time: the stored
// text is never changed, and a name or licence inside the line is never touched (T28).
import type { Locale } from "@/lib/i18n/config";

const LABELS: Record<Locale, string> = { tr: "Foto", en: "Photo" };

// "Foto:", "Fotoğraf:" or "Photo:" at the start, any case, optional space before the colon.
const LEADING_LABEL = /^\s*(?:foto(?:ğraf)?|photo)\s*:\s*/iu;

/** The credit line with its leading label in the page's language. A line without a known label is returned as typed. */
export function localizeCredit(credit: string, locale: Locale): string {
  const text = credit.trim();
  const match = LEADING_LABEL.exec(text);
  if (!match) return text;
  return `${LABELS[locale]}: ${text.slice(match[0].length)}`;
}
