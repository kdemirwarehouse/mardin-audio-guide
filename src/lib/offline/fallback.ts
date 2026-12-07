// When the network is gone: which cached page answers a navigation (T18, ADR-022 §3).
// Returns paths in the order the worker should look them up; the last one is always the offline page, which is
// stored when the worker installs, so a visitor never sees the browser's own error page.
import { defaultLocale, locales, type Locale } from "@/lib/i18n/config";
import { pickLocale } from "@/lib/i18n/negotiate";
import { offlinePath } from "./config";
import { pageCachePath, type RequestPlan } from "./routing";

export interface LocalePreference {
  /** Value of the NEXT_LOCALE cookie, when the worker can read it (`cookieStore`); otherwise omitted. */
  cookie?: string | null;
  /** `navigator.languages`, most preferred first. */
  languages?: readonly string[];
}

/** The visitor's locales, best first: the one `pickLocale` chooses (ADR-006), then the others in config order. */
export function localeOrder({ cookie, languages }: LocalePreference): Locale[] {
  const first = pickLocale({ cookie, acceptLanguage: languages?.join(",") }) ?? defaultLocale;
  return [first, ...locales.filter((locale) => locale !== first)];
}

function unique(paths: string[]): string[] {
  return [...new Set(paths)];
}

/**
 * Cache paths to try for a navigation that failed. `null` for a plan that is not a page (nothing to fall back to).
 *  - page:  the same page, then that locale's offline page. No silent switch to another language (ADR-003 spirit).
 *  - qr:    the language-neutral link opens the place in the visitor's language, else in another language it is saved in.
 *  - shell: the visitor's saved home, then the offline page.
 */
export function fallbackPaths(plan: RequestPlan, url: string, preference: LocalePreference): string[] | null {
  const order = localeOrder(preference);
  const best = order[0] ?? defaultLocale;

  if (plan.kind === "page") {
    const own = pageCachePath(url);
    return unique([...(own ? [own] : []), offlinePath(plan.locale)]);
  }
  if (plan.kind === "qr") {
    return unique([...order.map((locale) => `/${locale}/places/${plan.slug}`), offlinePath(best)]);
  }
  if (plan.kind === "shell") {
    return unique([`/${best}`, offlinePath(best)]);
  }
  return null;
}
