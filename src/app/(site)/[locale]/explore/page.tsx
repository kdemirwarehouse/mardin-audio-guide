import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components";
import { DioramaExplorer, getDioramaCopy } from "@/features/diorama";
import { isLocale, locales } from "@/lib/i18n/config";
import { getPublishedPlaces } from "@/server/places";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/explore">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getDioramaCopy(locale);

  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: `/${locale}/explore`,
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}/explore`])),
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDescription,
      locale: locale === "tr" ? "tr_TR" : "en_US",
      type: "website",
    },
  };
}

export default async function ExplorePage({
  params,
}: PageProps<"/[locale]/explore">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const places = await getPublishedPlaces(locale);

  return (
    <SiteShell locale={locale} activeTab={null} containerSize="wide">
      <DioramaExplorer places={places} locale={locale} />
    </SiteShell>
  );
}
