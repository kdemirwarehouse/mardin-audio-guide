import Link from "next/link";
import type { ReactNode } from "react";
import type { Locale } from "@/lib/i18n/config";
import { BottomNav, type NavTab } from "./BottomNav";
import { InstallPromptLoader } from "./InstallPromptLoader";
import { LanguageSwitcher } from "./LanguageSwitcher";

export type SiteShellContainerSize = "narrow" | "reading" | "wide";

const CONTAINER_CLASSES: Record<SiteShellContainerSize, string> = {
  narrow: "max-w-xl",
  reading: "max-w-2xl",
  wide: "max-w-4xl",
};

export interface SiteShellProps {
  locale: Locale;
  activeTab?: NavTab | null;
  children: ReactNode;
  /** Controls the max content width (`narrow` = 576px, `reading` = 672px, `wide` = 896px). */
  containerSize?: SiteShellContainerSize;
  /** Hides the top brand header (used on place detail pages where hero carries back + language switcher). */
  hideHeader?: boolean;
  /** Removes horizontal padding on `<main>` so a full-bleed hero can sit edge-to-edge on mobile. */
  flushMain?: boolean;
  /** Controls whether the unobtrusive PWA install prompt can appear on installable browsers. */
  showInstallPrompt?: boolean;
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
  containerSize = "narrow",
  hideHeader = false,
  flushMain = false,
  showInstallPrompt = true,
  previewMode = false,
  onPreviewLocaleChange,
  onPreviewTabSelect,
  className = "",
}: SiteShellProps) {
  const subtitle = locale === "tr" ? "Sesli Rehber" : "Audio Guide";
  const maxWidthClass = CONTAINER_CLASSES[containerSize];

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
      {!hideHeader && (
        <header className="w-full bg-bg">
          <div
            className={[
              "mx-auto flex items-center justify-between gap-4 px-4 py-4 sm:px-6",
              maxWidthClass,
            ].join(" ")}
          >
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
      )}

      <main
        className={[
          "mx-auto w-full flex-1",
          maxWidthClass,
          flushMain ? "" : "px-4 sm:px-6",
          previewMode ? "pb-6" : "pb-28",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {children}

        {showInstallPrompt && !previewMode && (
          <div className={flushMain ? "mt-8 px-4 sm:px-6" : "mt-8"}>
            <InstallPromptLoader locale={locale} />
          </div>
        )}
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
