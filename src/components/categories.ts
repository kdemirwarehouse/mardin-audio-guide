import type { Locale } from "@/lib/i18n/config";
import type { PlaceCategory } from "@/server/places/types";

/**
 * Canonical order of building categories matching `enum PlaceCategory` in `prisma/schema.prisma`.
 */
export const PLACE_CATEGORIES: readonly PlaceCategory[] = [
  "MOSQUE",
  "CHURCH",
  "MONASTERY",
  "MADRASA",
  "MANSION",
  "CARAVANSERAI",
  "BATH",
  "FORTIFICATION",
  "MUSEUM",
  "OTHER",
] as const;

export type CategoryFilterValue = PlaceCategory | "ALL";

const CATEGORY_LABELS: Record<Locale, Record<CategoryFilterValue, string>> = {
  tr: {
    ALL: "Tümü",
    MOSQUE: "Cami",
    CHURCH: "Kilise",
    MONASTERY: "Manastır",
    MADRASA: "Medrese",
    MANSION: "Konak",
    CARAVANSERAI: "Kervansaray",
    BATH: "Hamam",
    FORTIFICATION: "Kale ve Sur",
    MUSEUM: "Müze",
    OTHER: "Diğer",
  },
  en: {
    ALL: "All",
    MOSQUE: "Mosque",
    CHURCH: "Church",
    MONASTERY: "Monastery",
    MADRASA: "Madrasa",
    MANSION: "Mansion",
    CARAVANSERAI: "Caravanserai",
    BATH: "Bathhouse",
    FORTIFICATION: "Fortification",
    MUSEUM: "Museum",
    OTHER: "Other",
  },
};

export function getCategoryLabel(category: CategoryFilterValue, locale: Locale): string {
  return CATEGORY_LABELS[locale][category];
}
