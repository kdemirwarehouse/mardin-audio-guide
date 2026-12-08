import type { CategoryFilterValue } from "@/components/categories";
import type { Locale } from "@/lib/i18n/config";
import type { PlaceLocationDTO, PlaceSummaryDTO } from "@/server/places/types";

export interface MappedPlace extends PlaceSummaryDTO {
  location: PlaceLocationDTO;
}

export type LatLngBoundsTuple = readonly [
  readonly [number, number],
  readonly [number, number],
];

/** Returns true when latitude and longitude are finite numbers within WGS84 bounds. */
export function isValidCoordinate(latitude: number, longitude: number): boolean {
  return (
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

/** Splits places into those with valid map coordinates and those without. */
export function partitionPlacesByLocation(places: readonly PlaceSummaryDTO[]): {
  mapped: MappedPlace[];
  unmapped: PlaceSummaryDTO[];
} {
  const mapped: MappedPlace[] = [];
  const unmapped: PlaceSummaryDTO[] = [];

  for (const place of places) {
    if (
      place.location &&
      isValidCoordinate(place.location.latitude, place.location.longitude)
    ) {
      mapped.push({ ...place, location: place.location });
    } else {
      unmapped.push(place);
    }
  }

  return { mapped, unmapped };
}

/** Filters places by the active category chip (`ALL` returns all places). */
export function filterPlacesByCategory(
  places: readonly PlaceSummaryDTO[],
  category: CategoryFilterValue
): PlaceSummaryDTO[] {
  if (category === "ALL") return [...places];
  return places.filter((place) => place.category === category);
}

/** Computes a bounding box covering all mapped places, or `null` when empty. */
export function computePlacesBounds(
  places: readonly MappedPlace[]
): LatLngBoundsTuple | null {
  if (places.length === 0) return null;

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const place of places) {
    const { latitude, longitude } = place.location;
    if (latitude < minLat) minLat = latitude;
    if (latitude > maxLat) maxLat = latitude;
    if (longitude < minLng) minLng = longitude;
    if (longitude > maxLng) maxLng = longitude;
  }

  return [
    [minLat, minLng],
    [maxLat, maxLng],
  ];
}

/** Builds the localized detail route for a place slug. */
export function buildPlaceHref(locale: Locale, slug: string): string {
  return `/${locale}/places/${encodeURIComponent(slug)}`;
}
