import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { placeAlternates } from "@/lib/i18n/alternates";
import { isLocale } from "@/lib/i18n/config";
import { getPlaceBySlug, getPublishedLocales, getPublishedPlaces } from "@/server/places";
import { SiteShell } from "@/components";
import { PlaceDetailView } from "./_components/PlaceDetailView";

/**
 * Prerenders every published place per locale.
 * When no database is available at build time (CI, ADR-013 §3), returns one placeholder slug
 * so Cache Components accepts the route; the page calls `notFound()` for it.
 */
export async function generateStaticParams({
  params,
}: {
  params: { locale: string };
}) {
  const places = await getPublishedPlaces(params.locale);
  if (places.length === 0) {
    return [{ slug: "__placeholder__" }];
  }
  return places.map((place) => ({ slug: place.slug }));
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/places/[slug]">): Promise<Metadata> {
  const { locale, slug } = await params;
  if (!isLocale(locale)) return {};

  const [place, publishedLocales] = await Promise.all([
    getPlaceBySlug(slug, locale),
    getPublishedLocales(slug),
  ]);
  if (!place) return {};

  return {
    title: place.title,
    description: place.summary ?? undefined,
    alternates: placeAlternates(slug, publishedLocales),
  };
}

export default async function PlacePage({ params }: PageProps<"/[locale]/places/[slug]">) {
  const { locale, slug } = await params;
  if (!isLocale(locale)) notFound();

  const place = await getPlaceBySlug(slug, locale);
  if (!place) notFound();

  return (
    <SiteShell
      locale={locale}
      activeTab="discover"
      containerSize="reading"
      hideHeader
      flushMain
    >
      <PlaceDetailView place={place} locale={locale} />
    </SiteShell>
  );
}
