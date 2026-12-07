import type { Locale } from "@/lib/i18n/config";
import type { PlaceCategory } from "@/server/places/types";
import { getCategoryLabel } from "./categories";

export interface CategoryTagProps {
  category: PlaceCategory;
  locale: Locale;
  /**
   * `default` = olive text on sandstone (01-style-sheet.png);
   * `overlay` = floating chip over card image (02-home.png);
   * `solid` = olive surface with limestone text (03-place.png).
   */
  tone?: "default" | "overlay" | "solid";
  className?: string;
}

/**
 * Descriptive cultural category label (Server Component).
 * Olive is reserved for cultural categories; a tag describes and does not imply a selected filter.
 */
export function CategoryTag({ category, locale, tone = "default", className = "" }: CategoryTagProps) {
  const toneClasses =
    tone === "overlay"
      ? "bg-surface/95 text-secondary backdrop-blur-[2px] border border-border/70 px-3 py-1"
      : tone === "solid"
        ? "bg-secondary text-bg px-3 py-1"
        : "bg-surface text-secondary px-3 py-1.5";

  return (
    <span
      className={[
        "inline-flex items-center rounded-[4px] text-[13px] leading-[18px] font-medium",
        toneClasses,
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {getCategoryLabel(category, locale)}
    </span>
  );
}
