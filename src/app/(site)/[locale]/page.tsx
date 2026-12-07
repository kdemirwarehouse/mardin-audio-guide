import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getPublishedPlaces } from "@/server/places";
import { SiteShell } from "@/components";
import { SaveOfflinePanel } from "@/features/offline/SaveOfflinePanel";
import { HomeHero } from "./_components/HomeHero";
import { HomePlacesCatalog } from "./_components/HomePlacesCatalog";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);

  return {
    title: dict.site.name,
    description: dict.site.tagline,
    alternates: {
      canonical: `/${locale}`,
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
    openGraph: {
      title: dict.site.name,
      description: dict.site.tagline,
      locale: locale === "tr" ? "tr_TR" : "en_US",
      type: "website",
    },
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const places = await getPublishedPlaces(locale);

  return (
    <SiteShell locale={locale} activeTab="discover" containerSize="wide">
      <HomeHero locale={locale} />
      <HomePlacesCatalog places={places} locale={locale} />
      <SaveOfflinePanel locale={locale} />
    </SiteShell>
  );
}
