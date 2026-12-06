import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SiteShell } from "@/components";
import { isLocale, type Locale } from "@/lib/i18n/config";
import type { PlaceDetailDTO } from "@/server/places";
import { PlaceDetailView } from "../../places/[slug]/_components/PlaceDetailView";

export const metadata: Metadata = {
  title: "Audio Player · Styleguide",
  robots: { index: false, follow: false },
};

function buildSampleAudioPlace(locale: Locale): PlaceDetailDTO {
  const isTr = locale === "tr";

  return {
    slug: "styleguide-audio-demo",
    locale,
    title: isTr ? "Örnek Yapı" : "Sample Place",
    summary: isTr
      ? "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Bu sayfa T16 ses oynatıcı bileşenini statik örnek MP3 ile doğrulamak için yer tutucu metin içerir."
      : "Lorem ipsum dolor sit amet, consectetur adipiscing elit. This preview verifies the T16 audio player component with a static sample MP3 and placeholder copy.",
    period: isTr ? "Örnek dönem" : "Sample period",
    category: "MADRASA",
    coverImageUrl: null,
    location: { latitude: 37.3129, longitude: 40.7339 },
    isMachineTranslated: !isTr,
    body: [
      "Lorem ipsum dolor sit amet, consectetur adipiscing elit. Sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.",
      "Duis aute irure dolor in reprehenderit in voluptate velit esse cillum dolore eu fugiat nulla pariatur. Excepteur sint occaecat cupidatat non proident, sunt in culpa qui officia deserunt mollit anim id est laborum.",
      "## Lorem ipsum",
      "Curabitur pretium tincidunt lacus. Nulla gravida orci a odio. Nullam varius, turpis et commodo pharetra, est eros bibendum elit, nec luctus magna felis sollicitudin mauris. Integer in mauris eu nibh euismod gravida.",
      "Praesent dapibus, neque id cursus faucibus, tortor neque egestas augue, eu vulputate magna eros eu erat. Aliquam erat volutpat. Nam dui mi, tincidunt quis, accumsan porttitor, facilisis luctus, metus.",
      "Phasellus ultrices nulla quis nibh. Quisque a lectus. Donec consectetuer ligula vulputate sem tristique cursus. Nam nulla quam, gravida non, commodo a, sodales sit amet, nisi.",
    ].join("\n\n"),
    builtYearFrom: null,
    builtYearTo: null,
    audio: {
      url: "/audio/sample-guide.mp3",
      durationMs: 12_000,
    },
    sources: [
      {
        type: "BOOK",
        title: isTr ? "Örnek Mimarlık Tarihi Kitabı" : "Sample Architectural History Book",
        author: isTr ? "Örnek Yazar" : "Sample Author",
        publisher: isTr ? "Örnek Yayınevi" : "Sample Publisher",
        year: null,
        url: "https://example.com/sample-source",
        locator: "pp. 1–12",
        note: null,
      },
    ],
    publishedAt: "2026-01-01T00:00:00.000Z",
  };
}

export default async function StyleguideAudioPreviewPage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();

  return (
    <SiteShell
      locale={locale}
      activeTab="discover"
      containerSize="reading"
      hideHeader
      flushMain
    >
      <PlaceDetailView place={buildSampleAudioPlace(locale)} locale={locale} />
    </SiteShell>
  );
}
