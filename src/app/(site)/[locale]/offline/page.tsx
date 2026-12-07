import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { isLocale, locales } from "@/lib/i18n/config";
import { SiteShell } from "@/components";
import { SavedPlacesList } from "@/features/offline/SavedPlacesList";
import { getSiteCopy } from "../_lib/copy";
import { OfflineActions } from "./_components/OfflineActions";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/offline">): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const { offline } = getSiteCopy(locale);

  return {
    title: offline.metaTitle,
    description: offline.metaDescription,
    robots: { index: false, follow: false },
    alternates: {
      languages: Object.fromEntries(locales.map((l) => [l, `/${l}/offline`])),
    },
  };
}

function OfflineStoneArchEmblem() {
  return (
    <div
      aria-hidden="true"
      className="mx-auto flex h-16 w-16 items-center justify-center rounded-[8px] border border-border bg-bg"
    >
      <svg width="38" height="38" viewBox="0 0 40 40" fill="none" className="text-secondary">
        <path
          d="M8 33V20.5C8 13.4 13.4 8.5 20 6.5C26.6 8.5 32 13.4 32 20.5V33"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M13.5 33V21.5C13.5 17 16.4 13.8 20 12.5C23.6 13.8 26.5 17 26.5 21.5V33"
          stroke="currentColor"
          strokeWidth="1.4"
          strokeOpacity="0.65"
          strokeLinejoin="round"
        />
        <line
          x1="5.5"
          y1="33"
          x2="34.5"
          y2="33"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <line
          x1="15.5"
          y1="24"
          x2="24.5"
          y2="24"
          stroke="var(--primary)"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeDasharray="2.5 3"
        />
      </svg>
    </div>
  );
}

export default async function OfflinePage({ params }: PageProps<"/[locale]/offline">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  const { offline } = getSiteCopy(locale);

  return (
    <SiteShell
      locale={locale}
      activeTab={null}
      containerSize="narrow"
      showInstallPrompt={false}
    >
      <section
        aria-labelledby="offline-heading"
        className="py-6 sm:py-12"
      >
        <div className="rounded-[8px] border border-border bg-surface px-6 py-8 text-center sm:px-8 sm:py-10">
          <OfflineStoneArchEmblem />

          <p className="mt-5 text-caption font-medium uppercase tracking-[0.08em] text-secondary">
            {offline.overline}
          </p>

          <h1 id="offline-heading" className="text-display-h1 mt-2 text-ink">
            {offline.heading}
          </h1>

          <p className="text-body mx-auto mt-3 max-w-md text-ink-muted">
            {offline.body}
          </p>

          <div className="mx-auto mt-6 max-w-md rounded-[6px] border border-border bg-bg/75 px-4 py-3.5 text-left text-sm leading-6 text-ink-muted">
            {offline.streetNote}
          </div>

          <div className="mx-auto max-w-sm">
            <OfflineActions locale={locale} />
          </div>
        </div>
        <SavedPlacesList locale={locale} />
      </section>
    </SiteShell>
  );
}
