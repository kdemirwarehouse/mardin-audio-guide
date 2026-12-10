import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { PhotoCredit } from "./PhotoCredit";
import { PhotoGallery, type GalleryImage } from "./PhotoGallery";
import { PlaceImagePlaceholder } from "./PlaceCard";
import { resolveCoverAlt } from "./cover";

export interface PlaceHeroProps {
  title: string;
  locale: Locale;
  backHref: string;
  backLabel?: string;
  coverImageUrl?: string | null;
  /** Alt text of the photo; the title is used when it is empty (ADR-026). */
  coverImageAlt?: string | null;
  /** Photo credit line, shown in small text under the photo. */
  coverImageCredit?: string | null;
  /** Optional https link to the photo's source or licence page. */
  coverImageSourceUrl?: string | null;
  /** All photos (ADR-027). Two or more: a swipeable gallery in the same frame. One or none: the cover fields above are used. */
  images?: GalleryImage[];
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
  coverImageAlt,
  coverImageCredit,
  coverImageSourceUrl,
  images,
  className = "",
}: PlaceHeroProps) {
  const resolvedBackLabel =
    backLabel ?? (locale === "tr" ? "Yapı listesine dön" : "Back to places");

  const nav = (
    <nav
      aria-label={
        locale === "tr"
          ? "Yapı sayfası üst gezinme"
          : "Place page navigation"
      }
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
  );

  const frameClass = [
    "relative aspect-[16/10] w-full overflow-hidden border-b border-border/70 sm:mt-6 sm:aspect-[16/8.5] sm:max-h-[300px] sm:rounded-[8px] sm:border",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (images && images.length >= 2) {
    return (
      <PhotoGallery
        images={images}
        title={title}
        locale={locale}
        sizes="(max-width: 672px) 100vw, 672px"
        frameClassName={frameClass}
        priority
        overlay={nav}
        creditClassName="px-4 pt-2 sm:px-0"
      />
    );
  }

  // With exactly one photo in `images` (and no cover fields) that photo is the cover.
  const only = images?.length === 1 ? images[0] : undefined;
  coverImageUrl = coverImageUrl ?? only?.url ?? null;
  coverImageAlt = coverImageAlt ?? only?.alt ?? null;
  coverImageCredit = coverImageCredit ?? only?.credit ?? null;
  coverImageSourceUrl = coverImageSourceUrl ?? only?.sourceUrl ?? null;

  return (
    <>
      <div className={frameClass}>
        {coverImageUrl ? (
          <Image
            src={coverImageUrl}
            alt={resolveCoverAlt(coverImageAlt, title)}
            fill
            priority
            fetchPriority="high"
            sizes="(max-width: 672px) 100vw, 672px"
            // Covers are already resized to 1600 px WebP at upload (ADR-026); the exact URL is also what "save offline" caches.
            unoptimized
            className="object-cover"
          />
        ) : (
          <PlaceImagePlaceholder label={title} />
        )}
        {nav}
      </div>
      {coverImageUrl && coverImageCredit && (
        <PhotoCredit
          credit={coverImageCredit}
          locale={locale}
          sourceUrl={coverImageSourceUrl}
          className="px-4 pt-2 sm:px-0"
        />
      )}
    </>
  );
}
