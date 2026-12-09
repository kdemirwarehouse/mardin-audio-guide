import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components";
import { isLocale, locales } from "@/lib/i18n/config";
import { AboutContent } from "./_components/AboutContent";
import { getAboutCopy } from "./_lib/copy";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/about">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const copy = getAboutCopy(locale);

  return {
    title: copy.metaTitle,
    description: copy.metaDescription,
    alternates: {
      canonical: `/${locale}/about`,
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}/about`])),
    },
    openGraph: {
      title: copy.metaTitle,
      description: copy.metaDescription,
      locale: locale === "tr" ? "tr_TR" : "en_US",
      type: "website",
    },
  };
}

export default async function AboutPage({
  params,
}: PageProps<"/[locale]/about">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const copy = getAboutCopy(locale);

  return (
    <SiteShell locale={locale} activeTab="about" containerSize="reading">
      <AboutContent copy={copy} />
    </SiteShell>
  );
}
