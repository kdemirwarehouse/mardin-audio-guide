import { notFound } from "next/navigation";
import { isLocale } from "@/lib/i18n/config";
import { getPublishedPlaces } from "@/server/places";
import { SiteShell } from "@/components";
import { SaveOfflinePanel } from "@/features/offline/SaveOfflinePanel";
import { HomeHero } from "./_components/HomeHero";
import { HomePlacesCatalog } from "./_components/HomePlacesCatalog";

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
