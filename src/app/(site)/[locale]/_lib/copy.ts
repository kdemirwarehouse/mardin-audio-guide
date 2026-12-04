import type { Locale } from "@/lib/i18n/config";

export interface SiteCopy {
  home: {
    heroTitle: string;
    heroSubtitle: string;
    heroVisualLabel: string;
    sectionHeading: string;
    formatCount: (count: number) => string;
  };
  place: {
    backToPlaces: string;
    periodPrefix: string;
    audioMeta: string;
    sourcesHeading: string;
    getDirections: string;
    loadingLabel: string;
  };
}

const COPY: Record<Locale, SiteCopy> = {
  tr: {
    home: {
      heroTitle: "Mardin'in taşları konuşuyor",
      heroSubtitle: "Şehri dinle, taşın izini sür.",
      heroVisualLabel: "Mardin taş mimarisi yer tutucusu",
      sectionHeading: "Yapıları keşfet",
      formatCount: (count) => `${count} yapı`,
    },
    place: {
      backToPlaces: "Yapı listesine dön",
      periodPrefix: "Dönem:",
      audioMeta: "Sesli anlatım",
      sourcesHeading: "Kaynaklar",
      getDirections: "Google Haritalar'da yol tarifi al",
      loadingLabel: "Yapı bilgileri yükleniyor",
    },
  },
  en: {
    home: {
      heroTitle: "The stones of Mardin speak",
      heroSubtitle: "Listen to the city, follow the stone.",
      heroVisualLabel: "Mardin stone architecture placeholder",
      sectionHeading: "Explore places",
      formatCount: (count) => `${count} ${count === 1 ? "place" : "places"}`,
    },
    place: {
      backToPlaces: "Back to places",
      periodPrefix: "Period:",
      audioMeta: "Audio guide",
      sourcesHeading: "Sources",
      getDirections: "Get directions in Google Maps",
      loadingLabel: "Loading place details",
    },
  },
};

export function getSiteCopy(locale: Locale): SiteCopy {
  return COPY[locale];
}
