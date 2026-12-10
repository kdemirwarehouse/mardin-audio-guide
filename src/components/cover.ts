// Small rules shared by PlaceCard and PlaceHero for the cover photo (ADR-026).

/** The photo's own alt text; the building's title when there is none yet (e.g. English before the translation ran). */
export function resolveCoverAlt(alt: string | null | undefined, title: string): string {
  const trimmed = alt?.trim();
  return trimmed ? trimmed : title;
}

/** Only an absolute https link is ever rendered as a link; anything else is shown as plain credit text. */
export function safeCreditHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).protocol === "https:" ? url : null;
  } catch {
    return null;
  }
}
