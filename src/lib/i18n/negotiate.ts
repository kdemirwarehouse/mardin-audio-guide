import { defaultLocale, isLocale, locales, type Locale } from "./config";

/**
 * Picks the best supported locale from an Accept-Language header.
 * Small dependency-free parser: "en-US,en;q=0.9,tr;q=0.8" -> "en".
 * `supported` narrows the choice (e.g. to the languages a place is published in); unmatched => `null`.
 */
export function findAcceptedLocale(
  acceptLanguage: string | null | undefined,
  supported: readonly Locale[] = locales,
): Locale | null {
  if (!acceptLanguage) return null;

  const ranked = acceptLanguage
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const quality = q ? Number.parseFloat(q.slice(2)) : 1;
      return {
        base: tag.toLowerCase().split("-")[0],
        quality: Number.isNaN(quality) ? 0 : quality,
        index,
      };
    })
    .filter((entry) => entry.base && entry.quality > 0)
    .sort((a, b) => b.quality - a.quality || a.index - b.index);

  for (const { base } of ranked) {
    if (isLocale(base) && supported.includes(base)) return base;
  }
  return null;
}

/** Accept-Language -> locale, falling back to the default (tr). Used by the locale redirect in proxy.ts. */
export function matchLocale(acceptLanguage: string | null | undefined): Locale {
  return findAcceptedLocale(acceptLanguage) ?? defaultLocale;
}

export interface PickLocaleInput {
  /** Value of the NEXT_LOCALE cookie (the visitor's explicit choice). */
  cookie?: string | null;
  acceptLanguage?: string | null;
  /** Locales the target actually exists in. Defaults to every supported locale. */
  available?: readonly Locale[];
}

/**
 * One rule for "which language does this visitor get" (ADR-006, ADR-008, ADR-015):
 * NEXT_LOCALE cookie -> Accept-Language -> tr -> first available locale.
 * Only locales in `available` can win; returns `null` when `available` is empty.
 */
export function pickLocale({ cookie, acceptLanguage, available = locales }: PickLocaleInput): Locale | null {
  if (available.length === 0) return null;
  if (isLocale(cookie) && available.includes(cookie)) return cookie;

  const accepted = findAcceptedLocale(acceptLanguage, available);
  if (accepted) return accepted;

  return available.includes(defaultLocale) ? defaultLocale : (available[0] ?? null);
}
