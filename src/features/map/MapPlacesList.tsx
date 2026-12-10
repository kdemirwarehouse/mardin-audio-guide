"use client";

import { EmptyState } from "@/components/EmptyState";
import { PlaceCard } from "@/components/PlaceCard";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceSummaryDTO } from "@/server/places/types";
import { getMapCopy } from "./copy";
import { buildPlaceHref, isValidCoordinate } from "./geometry";

export interface MapPlacesListProps {
  allPlacesCount: number;
  places: readonly PlaceSummaryDTO[];
  locale: Locale;
  onResetCategory: () => void;
}

/**
 * Accessible list alternative to the interactive map, showing the exact same filtered places.
 */
export function MapPlacesList({
  allPlacesCount,
  places,
  locale,
  onResetCategory,
}: MapPlacesListProps) {
  const copy = getMapCopy(locale);

  if (allPlacesCount === 0) {
    return <EmptyState variant="no-places" locale={locale} />;
  }

  if (places.length === 0) {
    return (
      <EmptyState
        variant="empty-category"
        locale={locale}
        onAction={onResetCategory}
      />
    );
  }

  return (
    <ul role="list" className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
      {places.map((place) => {
        const hasCoords =
          place.location !== null &&
          isValidCoordinate(place.location.latitude, place.location.longitude);

        return (
          <li key={place.slug} className="flex flex-col gap-1.5">
            <PlaceCard
              title={place.title}
              category={place.category}
              locale={locale}
              period={place.period}
              summary={place.summary}
              coverImageUrl={place.coverImageUrl}
              coverImageAlt={place.coverImageAlt}
              coverImageCredit={place.coverImageCredit}
              href={buildPlaceHref(locale, place.slug)}
              isMachineTranslated={place.isMachineTranslated}
              hasAudio={false}
              className="h-full"
            />
            {!hasCoords && (
              <p className="px-1 text-caption text-ink-muted">{copy.noCoordinatesNote}</p>
            )}
          </li>
        );
      })}
    </ul>
  );
}
