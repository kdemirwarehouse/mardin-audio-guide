import Image from "next/image";
import Link from "next/link";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceCategory } from "@/server/places/types";
import { Badge } from "./Badge";
import { CategoryTag } from "./CategoryTag";
import { PhotoCredit } from "./PhotoCredit";
import { PhotoGallery, type GalleryImage } from "./PhotoGallery";
import { resolveCoverAlt } from "./cover";
import { getCategoryLabel } from "./categories";

export interface PlaceCardProps {
  title: string;
  category: PlaceCategory;
  locale: Locale;
  period?: string | null;
  summary?: string | null;
  /** Optional photo URL. When omitted, a calm neutral limestone arch placeholder is rendered. */
  coverImageUrl?: string | null;
  /** Alt text of the photo; the title is used when it is empty. */
  coverImageAlt?: string | null;
  /** Photo credit line (ADR-026), shown in small text under the photo. */
  coverImageCredit?: string | null;
  /**
   * All photos of the place (ADR-027). With two or more the card shows a swipeable gallery; with one or none it behaves like
   * before and uses `coverImageUrl` and friends. Small cards (the map list) pass only the cover fields and show one photo.
   */
  images?: GalleryImage[];
  /** Marks the cover image as high-priority LCP media (disables lazy-loading). */
  priority?: boolean;
  /** Link destination (e.g. `/${locale}/places/${slug}`). When omitted, renders as a static `<article>`. */
  href?: string;
  /** Audio metadata label, e.g. "6 dk sesli anlatım · TR / EN" or "Sesli anlatım mevcut". */
  audioLabel?: string;
  hasAudio?: boolean;
  /** Shows the required "AI ile çevrildi / Machine-translated" disclosure (AGENTS.md §8). */
  isMachineTranslated?: boolean;
  /**
   * `default` matches `02-home.png` (overlay category tag + audio status row).
   * `editorial` matches `01-style-sheet.png` (olive uppercase overline + duration meta).
   */
  variant?: "default" | "editorial";
  /** Optional region label for `editorial` variant overline (default: "MARDİN"). */
  regionLabel?: string;
  className?: string;
}

function HeadphonesIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-primary"
    >
      <path
        d="M3.5 11.5V10a6.5 6.5 0 0 1 13 0v1.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <rect x="2.75" y="11" width="3" height="5.25" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
      <rect x="14.25" y="11" width="3" height="5.25" rx="1.25" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  );
}

/** Neutral warm-limestone architectural placeholder (no real photographs). */
export function PlaceImagePlaceholder({
  label,
  className = "",
}: {
  label?: string;
  className?: string;
}) {
  return (
    <div
      role="img"
      aria-label={label ?? "Placeholder architectural stone frame"}
      style={{
        backgroundImage:
          "linear-gradient(155deg, var(--placeholder-from) 0%, var(--placeholder-to) 100%)",
      }}
      className={[
        "relative flex h-full w-full items-center justify-center overflow-hidden",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <svg
        width="88"
        height="72"
        viewBox="0 0 88 72"
        fill="none"
        aria-hidden="true"
        className="text-ink/20"
      >
        <path
          d="M12 64V34C12 16.3269 26.3269 6 44 6C61.6731 6 76 16.3269 76 34V64"
          stroke="currentColor"
          strokeWidth="1.5"
        />
        <path
          d="M24 64V38C24 25.8497 32.9543 18 44 18C55.0457 18 64 25.8497 64 38V64"
          stroke="currentColor"
          strokeWidth="1.25"
        />
        <line x1="6" y1="64" x2="82" y2="64" stroke="currentColor" strokeWidth="1.5" />
      </svg>
    </div>
  );
}

export function PlaceCard({
  title,
  category,
  locale,
  period,
  summary,
  coverImageUrl,
  coverImageAlt,
  coverImageCredit,
  images,
  priority = false,
  href,
  audioLabel,
  hasAudio = true,
  isMachineTranslated = false,
  variant = "default",
  regionLabel = "MARDİN",
  className = "",
}: PlaceCardProps) {
  const categoryText = getCategoryLabel(category, locale);
  const defaultAudioText =
    locale === "tr" ? "Sesli anlatım mevcut" : "Audio guide available";
  const periodPrefix = locale === "tr" ? "Dönem:" : "Period:";

  const gallery = images && images.length >= 2 ? images : null;
  // With exactly one photo in `images` (and no cover fields) that photo is the cover.
  const only = images?.length === 1 ? images[0] : undefined;
  coverImageUrl = coverImageUrl ?? only?.url ?? null;
  coverImageAlt = coverImageAlt ?? only?.alt ?? null;
  coverImageCredit = coverImageCredit ?? only?.credit ?? null;

  const categoryOverlay =
    variant === "default" ? (
      <div className="pointer-events-none absolute top-3 left-3 z-10">
        <CategoryTag category={category} locale={locale} tone="overlay" />
      </div>
    ) : null;

  const body = (
    <div className="flex flex-1 flex-col p-6">
      {variant === "editorial" && (
        <p className="text-caption uppercase tracking-[0.08em] text-secondary font-medium">
          {categoryText.toLocaleUpperCase(locale)} / {regionLabel}
        </p>
      )}

      <h3
        className={[
          "text-display-h3 text-ink transition-colors",
          href ? "group-hover:text-primary" : "",
          variant === "editorial" ? "mt-2" : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        {gallery && href ? (
          // With a gallery the card cannot be one big link (the gallery has buttons): the title link is stretched over the card
          // and the gallery sits above it.
          <Link
            href={href}
            prefetch={true}
            className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
          >
            {title}
          </Link>
        ) : (
          title
        )}
      </h3>

      {period && (
        <p className="mt-1.5 text-sm leading-5 text-ink-muted">
          {variant === "default" ? `${periodPrefix} ${period}` : period}
        </p>
      )}

      {summary && <p className="mt-3 text-sm leading-6 text-ink-muted line-clamp-2">{summary}</p>}

      {isMachineTranslated && (
        <div className="mt-3">
          <Badge variant="machine-translated" />
        </div>
      )}

      {hasAudio && (
        <div className="mt-5 flex items-center justify-between gap-3">
          <span className="text-[13px] leading-[18px] font-medium text-ink">{audioLabel ?? defaultAudioText}</span>
          <HeadphonesIcon />
        </div>
      )}
    </div>
  );

  const articleClass = [
    "flex flex-col overflow-hidden rounded-[8px] bg-surface border border-border/70 transition-colors",
    href ? "group-hover:border-border-strong" : "",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  if (gallery) {
    return (
      <article className={`group relative ${articleClass} ${href ? "hover:border-border-strong" : ""}`}>
        <div className="relative z-10">
          <PhotoGallery
            images={gallery}
            title={title}
            locale={locale}
            sizes="(max-width: 767px) 100vw, 432px"
            frameClassName="aspect-[16/10] w-full shrink-0 border-b border-border/60"
            href={href}
            priority={priority}
            overlay={categoryOverlay}
            plainCredit
            creditClassName="border-b border-border/60 px-4 py-1.5"
          />
        </div>
        {body}
      </article>
    );
  }

  const inner = (
    <article className={articleClass}>
      <div className="relative aspect-[16/10] w-full shrink-0 overflow-hidden border-b border-border/60">
        {coverImageUrl ? (
          <Image
            src={coverImageUrl}
            alt={resolveCoverAlt(coverImageAlt, title)}
            fill
            sizes="(max-width: 767px) 100vw, 432px"
            priority={priority}
            loading={priority ? undefined : "lazy"}
            // Covers are already resized to 1600 px WebP at upload (ADR-026); the exact URL is also what "save offline" caches.
            unoptimized
            className="object-cover"
          />
        ) : (
          <PlaceImagePlaceholder label={title} />
        )}

        {variant === "default" && (
          <div className="absolute top-3 left-3">
            <CategoryTag category={category} locale={locale} tone="overlay" />
          </div>
        )}
      </div>

      {coverImageUrl && coverImageCredit && (
        <PhotoCredit credit={coverImageCredit} locale={locale} plain className="border-b border-border/60 px-4 py-1.5" />
      )}

      {body}
    </article>
  );

  if (href) {
    return (
      <Link
        href={href}
        prefetch={true}
        className="group block h-full rounded-[8px] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
      >
        {inner}
      </Link>
    );
  }

  return inner;
}
