// The text fields that travel with a cover photo (ADR-026): Turkish alt text, credit line, optional source link.
// Each cleaner returns the cleaned value or throws an ImageError with a Turkish message for the admin.
import { ImageError } from "./types";

export const ALT_MAX = 250;
export const CREDIT_MAX = 200;
export const SOURCE_URL_MAX = 500;

function oneLine(value: string | null | undefined): string {
  return (value ?? "").replace(/\s+/g, " ").trim();
}

export function cleanAltText(value: string | null | undefined): string {
  const alt = oneLine(value);
  if (!alt) throw new ImageError("INVALID_FIELD", "Alt metin zorunlu: fotoğrafta ne göründüğünü bir iki cümleyle yazın.");
  if (alt.length > ALT_MAX) throw new ImageError("INVALID_FIELD", `Alt metin en fazla ${ALT_MAX} karakter olabilir.`);
  return alt;
}

export function cleanCredit(value: string | null | undefined): string {
  const credit = oneLine(value);
  if (!credit) throw new ImageError("INVALID_FIELD", 'Künye zorunlu, örn. "Foto: Ad Soyad, CC BY-SA 4.0" veya "Foto: Ad Soyad".');
  if (credit.length > CREDIT_MAX) throw new ImageError("INVALID_FIELD", `Künye en fazla ${CREDIT_MAX} karakter olabilir.`);
  return credit;
}

/** Empty -> null. Otherwise an absolute https URL without credentials (it becomes a public link on the page). */
export function cleanSourceUrl(value: string | null | undefined): string | null {
  const raw = oneLine(value);
  if (!raw) return null;
  const invalid = new ImageError("INVALID_FIELD", "Kaynak bağlantısı geçerli bir https:// adresi olmalı.");
  if (raw.length > SOURCE_URL_MAX) throw invalid;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw invalid;
  }
  if (url.protocol !== "https:" || url.username !== "" || url.password !== "") throw invalid;
  return url.href;
}
