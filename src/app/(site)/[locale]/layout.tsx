import type { Metadata } from "next";
import { Inter, Lora } from "next/font/google";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/i18n/config";
import { getDictionary } from "@/lib/i18n/get-dictionary";
import { getSiteUrl } from "@/lib/site-url";
import "../../globals.css";

// Shared file (AGENTS.md §4): the locale guard is owned by Claude Code; markup/styling by Antigravity.

const lora = Lora({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-lora",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "600"],
  variable: "--font-inter",
  display: "swap",
});

export function generateStaticParams() {
  return locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const dict = await getDictionary(locale);
  return {
    metadataBase: new URL(getSiteUrl()),
    title: { default: dict.site.name, template: `%s · ${dict.site.name}` },
    description: dict.site.tagline,
    alternates: {
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}`])),
    },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  // `dynamicParams = false` is unavailable with Cache Components, so unknown locales are rejected here.
  if (!isLocale(locale)) notFound();

  return (
    <html lang={locale} className={`${lora.variable} ${inter.variable}`}>
      <body className="min-h-dvh bg-bg text-ink font-sans antialiased">{children}</body>
    </html>
  );
}
