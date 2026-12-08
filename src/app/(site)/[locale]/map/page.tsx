import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { preconnect } from "react-dom";
import { SiteShell } from "@/components";
import { getMapCopy, MapExplorer } from "@/features/map";
import { isLocale, locales } from "@/lib/i18n/config";
import { getPublishedPlaces } from "@/server/places";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/map">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getMapCopy(locale);

  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: `/${locale}/map`,
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}/map`])),
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDescription,
      locale: locale === "tr" ? "tr_TR" : "en_US",
      type: "website",
    },
  };
}

export default async function MapPage({ params }: PageProps<"/[locale]/map">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  preconnect("https://tile.openstreetmap.org");
  const places = await getPublishedPlaces(locale);

  return (
    <SiteShell locale={locale} activeTab="map" containerSize="wide">
      <MapExplorer places={places} locale={locale} />
    </SiteShell>
  );
}
