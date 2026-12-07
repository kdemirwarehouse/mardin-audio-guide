"use client";

import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceCategory } from "@/server/places/types";
import { PLACE_CATEGORIES, getCategoryLabel, type CategoryFilterValue } from "./categories";

export interface CategoryFilterBarProps {
  locale: Locale;
  /** Defaults to all `PlaceCategory` values from `prisma/schema.prisma`. */
  categories?: readonly PlaceCategory[];
  selected?: CategoryFilterValue;
  defaultSelected?: CategoryFilterValue;
  onSelect?: (value: CategoryFilterValue) => void;
  ariaLabel?: string;
  /** Keep single-row horizontal scroll on mobile, allow wrapping on desktop viewports. */
  wrapOnDesktop?: boolean;
  className?: string;
}

/**
 * Single-row horizontally scrollable category filter strip on mobile (`flex-nowrap overflow-x-auto`).
 */
export function CategoryFilterBar({
  locale,
  categories = PLACE_CATEGORIES,
  selected,
  defaultSelected = "ALL",
  onSelect,
  ariaLabel,
  wrapOnDesktop = false,
  className = "",
}: CategoryFilterBarProps) {
  const [internalSelected, setInternalSelected] = useState<CategoryFilterValue>(defaultSelected);
  const current = selected ?? internalSelected;

  const items: CategoryFilterValue[] = ["ALL", ...categories];

  const handleSelect = (value: CategoryFilterValue) => {
    if (selected === undefined) {
      setInternalSelected(value);
    }
    onSelect?.(value);
  };

  return (
    <div
      role="group"
      aria-label={ariaLabel ?? (locale === "tr" ? "Yapı kategorileri" : "Building categories")}
      className={[
        "flex w-full max-w-full min-w-0 flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar pb-1",
        wrapOnDesktop ? "md:flex-wrap md:overflow-visible" : "",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {items.map((item) => {
        const isSelected = current === item;
        return (
          <button
            key={item}
            type="button"
            aria-pressed={isSelected}
            onClick={() => handleSelect(item)}
            className={[
              "min-h-[44px] shrink-0 whitespace-nowrap rounded-[6px] px-4 text-[15px] font-medium transition-colors cursor-pointer",
              isSelected
                ? "bg-primary text-on-primary border border-primary"
                : "bg-bg text-ink border border-border-strong hover:bg-surface/60",
            ].join(" ")}
          >
            {getCategoryLabel(item, locale)}
          </button>
        );
      })}
    </div>
  );
}
