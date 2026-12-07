import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { PlaceImagePlaceholder } from "./PlaceCard";

export interface PlaceHeroProps {
  title: string;
  locale: Locale;
  backHref: string;
  backLabel?: string;
  coverImageUrl?: string | null;
  className?: string;
}

function BackArrowIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path
        d="M12.5 5L7.5 10L12.5 15M8 10H15.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Hero visual frame for place detail pages (matching `docs/design/03-place.png`).
 * Uses the neutral warm-limestone placeholder when no verified cover photograph exists.
 */
export function PlaceHero({
  title,
  locale,
  backHref,
  backLabel,
  coverImageUrl,
  className = "",
}: PlaceHeroProps) {
  const resolvedBackLabel =
    backLabel ?? (locale === "tr" ? "Yapı listesine dön" : "Back to places");

  return (
    <div
      className={[
        "relative aspect-[16/10] w-full overflow-hidden border-b border-border/70 sm:mt-6 sm:aspect-[16/8.5] sm:max-h-[300px] sm:rounded-[8px] sm:border",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {coverImageUrl ? (
        <Image
          src={coverImageUrl}
          alt={title}
          fill
          priority
          fetchPriority="high"
          sizes="(max-width: 672px) 100vw, 672px"
          unoptimized={!coverImageUrl.startsWith("/")}
          className="object-cover"
        />
      ) : (
        <PlaceImagePlaceholder label={title} />
      )}

      <nav
        aria-label={locale === "tr" ? "Yapı sayfası üst gezinme" : "Place page navigation"}
        className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between gap-3 p-4"
      >
        <Link
          href={backHref}
          aria-label={resolvedBackLabel}
          className="pointer-events-auto inline-flex h-11 w-11 items-center justify-center rounded-full border border-border/80 bg-bg/92 text-ink backdrop-blur-[4px] transition-colors hover:bg-bg"
        >
          <BackArrowIcon />
        </Link>

        <div className="pointer-events-auto">
          <LanguageSwitcher
            locale={locale}
            className="bg-surface/92 backdrop-blur-[4px]"
          />
        </div>
      </nav>
    </div>
  );
}
