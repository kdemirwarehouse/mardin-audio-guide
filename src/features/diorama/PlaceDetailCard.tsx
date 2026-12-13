"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect } from "react";
import { Badge } from "@/components/Badge";
import { CategoryTag } from "@/components/CategoryTag";
import { PhotoCredit } from "@/components/PhotoCredit";
import { resolveCoverAlt } from "@/components/cover";
import { buildPlaceHref } from "@/features/map/geometry";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceSummaryDTO } from "@/server/places/types";
import { getDioramaCopy } from "./copy";

export interface PlaceDetailCardProps {
  place: PlaceSummaryDTO;
  locale: Locale;
  onClose: () => void;
}

/**
 * Floating detail card opened when a visitor selects a marker on the 3D diorama.
 * Displays strictly verified DTO fields (AGENTS.md §8) and links to `/[locale]/places/[slug]`.
 */
export function PlaceDetailCard({ place, locale, onClose }: PlaceDetailCardProps) {
  const copy = getDioramaCopy(locale);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const coverUrl = place.coverImageUrl ?? place.images?.[0]?.url ?? null;
  const coverAlt = place.coverImageAlt ?? place.images?.[0]?.alt ?? null;
  const coverCredit = place.coverImageCredit ?? place.images?.[0]?.credit ?? null;

  return (
    <aside
      aria-label={place.title}
      className="pointer-events-auto w-full max-w-sm overflow-hidden rounded-[8px] border border-border-strong bg-surface/96 text-ink backdrop-blur-md"
    >
      {coverUrl && (
        <div className="border-b border-border/70">
          <div className="relative aspect-[16/9] w-full overflow-hidden">
            <Image
              src={coverUrl}
              alt={resolveCoverAlt(coverAlt, place.title)}
              fill
              sizes="(max-width: 640px) 92vw, 384px"
              unoptimized
              className="object-cover"
            />
          </div>
          {coverCredit && (
            <PhotoCredit
              credit={coverCredit}
              locale={locale}
              plain
              className="px-4 py-1.5"
            />
          )}
        </div>
      )}

      <div className="space-y-3 p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1.5">
            <CategoryTag category={place.category} locale={locale} />
            <h2 className="text-display-h3 text-ink">{place.title}</h2>
            {place.period && (
              <p className="text-sm leading-5 text-ink-muted">
                {copy.periodPrefix} {place.period}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={copy.closeCardLabel}
            className="inline-flex min-h-[44px] min-w-[44px] shrink-0 cursor-pointer items-center justify-center rounded-[6px] border border-border bg-bg/70 text-lg leading-none text-ink hover:bg-bg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
          >
            ×
          </button>
        </div>

        {place.summary && (
          <p className="text-sm leading-6 text-ink-muted line-clamp-3">
            {place.summary}
          </p>
        )}

        {place.isMachineTranslated && (
          <div>
            <Badge variant="machine-translated" />
          </div>
        )}

        <Link
          href={buildPlaceHref(locale, place.slug)}
          className="inline-flex min-h-[52px] w-full items-center justify-center gap-2 rounded-[6px] bg-primary px-5 text-base font-medium text-on-primary transition-colors hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 20 20"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <path
              d="M3.5 11.5V10a6.5 6.5 0 0 1 13 0v1.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <rect
              x="2.75"
              y="11"
              width="3"
              height="5.25"
              rx="1.25"
              stroke="currentColor"
              strokeWidth="1.6"
            />
            <rect
              x="14.25"
              y="11"
              width="3"
              height="5.25"
              rx="1.25"
              stroke="currentColor"
              strokeWidth="1.6"
            />
          </svg>
          <span>{copy.listenAction}</span>
        </Link>
      </div>
    </aside>
  );
}
