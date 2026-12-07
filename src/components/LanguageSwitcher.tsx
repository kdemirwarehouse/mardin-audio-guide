"use client";

import { usePathname, useRouter } from "next/navigation";
import { LOCALE_COOKIE, locales, localeNames, type Locale } from "@/lib/i18n/config";

export interface LanguageSwitcherProps {
  locale: Locale;
  /**
   * Optional callback for controlled/preview usage (e.g. styleguide).
   * When omitted, updates the `NEXT_LOCALE` cookie and navigates to the equivalent locale route.
   */
  onSelect?: (nextLocale: Locale) => void;
  className?: string;
}

function swapLocaleInPath(pathname: string, nextLocale: Locale): string {
  const segments = pathname.split("/");
  if (segments.length > 1 && locales.includes(segments[1] as Locale)) {
    segments[1] = nextLocale;
    return segments.join("/") || `/${nextLocale}`;
  }
  return `/${nextLocale}${pathname.startsWith("/") ? pathname : `/${pathname}`}`;
}

function persistLocaleCookie(nextLocale: Locale): void {
  if (typeof document === "undefined") return;
  document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; samesite=lax`;
}

/**
 * Segmented TR / EN switcher.
 * A filled segment identifies the selected language; language choice stays independent of audio state.
 */
export function LanguageSwitcher({ locale, onSelect, className = "" }: LanguageSwitcherProps) {
  const pathname = usePathname();
  const router = useRouter();

  const handleSwitch = (nextLocale: Locale) => {
    if (nextLocale === locale) return;

    if (onSelect) {
      onSelect(nextLocale);
      return;
    }

    persistLocaleCookie(nextLocale);
    const nextPath = swapLocaleInPath(pathname || `/${locale}`, nextLocale);
    router.push(nextPath);
  };

  return (
    <div
      role="group"
      aria-label={locale === "tr" ? "Dil seçimi" : "Language selector"}
      className={[
        "inline-flex items-center rounded-[6px] bg-surface p-1 border border-border/60",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {locales.map((code) => {
        const isActive = code === locale;
        return (
          <button
            key={code}
            type="button"
            lang={code}
            aria-label={`${code.toUpperCase()} — ${localeNames[code]}`}
            aria-pressed={isActive}
            onClick={() => handleSwitch(code)}
            className={[
              "min-w-[44px] min-h-[44px] inline-flex items-center justify-center rounded-[4px] px-3.5 text-sm font-medium tracking-[0.04em] uppercase transition-colors cursor-pointer",
              isActive ? "bg-ink text-bg" : "bg-transparent text-ink hover:bg-bg/40",
            ].join(" ")}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
