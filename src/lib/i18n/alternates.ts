import type { Locale } from "./config";

/**
 * hreflang data for one place (ADR-015). Only locales the place is published in are listed, so search engines
 * never see a link to a 404. `x-default` is the language-neutral QR route, which picks the visitor's language.
 * T7's place page should pass this to `generateMetadata` -> `alternates`.
 */
export function placeAlternates(slug: string, publishedLocales: readonly Locale[]) {
  const languages: Record<string, string> = Object.fromEntries(
    publishedLocales.map((locale) => [locale, `/${locale}/places/${slug}`]),
  );
  languages["x-default"] = `/p/${slug}`;
  return { languages };
}
