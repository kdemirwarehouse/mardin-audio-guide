import type { MetadataRoute } from "next";
import { locales } from "@/lib/i18n/config";
import { getSiteUrl } from "@/lib/site-url";
import { getPublishedPlaceIndex } from "@/server/places";

// Only published content is listed (AGENTS.md §8). Without a database it contains just the home pages,
// so `npm run build` passes in CI (ADR-013).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = getSiteUrl();
  const abs = (path: string) => `${base}${path}`;

  const homes: MetadataRoute.Sitemap = locales.map((locale) => ({
    url: abs(`/${locale}`),
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, abs(`/${l}`)])) },
  }));

  const explores: MetadataRoute.Sitemap = locales.map((locale) => ({
    url: abs(`/${locale}/explore`),
    alternates: { languages: Object.fromEntries(locales.map((l) => [l, abs(`/${l}/explore`)])) },
  }));

  const places = await getPublishedPlaceIndex();
  const placeEntries: MetadataRoute.Sitemap = places.flatMap((place) => {
    const languages = Object.fromEntries(place.locales.map((l) => [l, abs(`/${l}/places/${place.slug}`)]));
    return place.locales.map((locale) => ({
      url: abs(`/${locale}/places/${place.slug}`),
      lastModified: place.lastModified,
      alternates: { languages },
    }));
  });

  return [...homes, ...explores, ...placeEntries];
}
