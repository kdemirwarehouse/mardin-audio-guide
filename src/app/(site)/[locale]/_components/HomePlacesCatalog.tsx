"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceSummaryDTO } from "@/server/places";
import { CategoryFilterBar } from "@/components/CategoryFilterBar";
import { EmptyState } from "@/components/EmptyState";
import { PlaceCard } from "@/components/PlaceCard";
import type { CategoryFilterValue } from "@/components/categories";
import { getSiteCopy } from "../_lib/copy";

export interface HomePlacesCatalogProps {
  places: readonly PlaceSummaryDTO[];
  locale: Locale;
}

/**
 * Interactive category filter, live count, and published places grid for the home page.
 */
export function HomePlacesCatalog({ places, locale }: HomePlacesCatalogProps) {
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilterValue>("ALL");
  const { home } = getSiteCopy(locale);

  const filteredPlaces =
    selectedCategory === "ALL"
      ? places
      : places.filter((place) => place.category === selectedCategory);

  return (
    <section aria-labelledby="home-places-heading" className="mt-6 space-y-6">
      <CategoryFilterBar
        locale={locale}
        selected={selectedCategory}
        onSelect={setSelectedCategory}
        wrapOnDesktop
      />

      <div className="space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="home-places-heading" className="text-display-h3 text-ink">
            {home.sectionHeading}
          </h2>
          <span aria-live="polite" className="text-caption tabular-nums text-ink-muted">
            {home.formatCount(filteredPlaces.length)}
          </span>
        </div>

        {places.length === 0 ? (
          <EmptyState variant="no-places" locale={locale} />
        ) : filteredPlaces.length === 0 ? (
          <EmptyState
            variant="empty-category"
            locale={locale}
            onAction={() => setSelectedCategory("ALL")}
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
            {filteredPlaces.map((place, index) => (
              <PlaceCard
                key={place.slug}
                title={place.title}
                category={place.category}
                locale={locale}
                period={place.period}
                summary={place.summary}
                coverImageUrl={place.coverImageUrl}
                coverImageAlt={place.coverImageAlt}
                coverImageCredit={place.coverImageCredit}
                images={place.images}
                priority={index === 0}
                href={`/${locale}/places/${place.slug}`}
                isMachineTranslated={place.isMachineTranslated}
                hasAudio={false}
                className="h-full"
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
