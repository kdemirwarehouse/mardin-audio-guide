import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n/config";
import { BottomNav, type NavTab } from "./BottomNav";
import { LanguageSwitcher } from "./LanguageSwitcher";

export interface SiteShellProps {
  locale: Locale;
  activeTab?: NavTab;
  children: ReactNode;
  /**
   * When true, renders with static header/bottom nav inside a framed container (used in `_styleguide`).
   */
  previewMode?: boolean;
  onPreviewLocaleChange?: (nextLocale: Locale) => void;
  onPreviewTabSelect?: (tab: NavTab) => void;
  className?: string;
}

export function SiteShell({
  locale,
  activeTab = "discover",
  children,
  previewMode = false,
  onPreviewLocaleChange,
  onPreviewTabSelect,
  className = "",
}: SiteShellProps) {
  const subtitle = locale === "tr" ? "Sesli Rehber" : "Audio Guide";

  const brandContent = (
    <span className="flex flex-col">
      <span className="font-serif text-[22px] leading-[26px] font-normal text-ink">
        Mardin
      </span>
      <span className="text-caption text-ink-muted">{subtitle}</span>
    </span>
  );

  return (
    <div
      className={[
        "flex flex-col bg-bg text-ink",
        previewMode ? "rounded-[8px] border border-border overflow-hidden" : "min-h-dvh",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <header className="w-full bg-bg">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          {previewMode ? (
            <div className="min-h-[44px] flex items-center">{brandContent}</div>
          ) : (
            <Link
              href={`/${locale}`}
              className="min-h-[44px] inline-flex items-center rounded-[4px] py-0.5"
            >
              {brandContent}
            </Link>
          )}

          <LanguageSwitcher
            locale={locale}
            onSelect={previewMode ? onPreviewLocaleChange : undefined}
          />
        </div>
      </header>

      <main
        className={[
          "mx-auto w-full max-w-xl flex-1 px-4 sm:px-6",
          previewMode ? "pb-6" : "pb-24",
        ].join(" ")}
      >
        {children}
      </main>

      <BottomNav
        locale={locale}
        activeTab={activeTab}
        position={previewMode ? "static" : "fixed"}
        onTabSelect={previewMode ? onPreviewTabSelect : undefined}
      />
    </div>
  );
}
