import type { Locale } from "@/lib/i18n/config";

export interface SiteCopy {
  home: {
    heroTitle: string;
    heroSubtitle: string;
    heroVisualLabel: string;
    explore3dAction: string;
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
  offline: {
    metaTitle: string;
    metaDescription: string;
    overline: string;
    heading: string;
    body: string;
    streetNote: string;
    reconnectedNotice: string;
    retryAction: string;
    retryingAction: string;
    backHomeAction: string;
  };
}

const COPY: Record<Locale, SiteCopy> = {
  tr: {
    home: {
      heroTitle: "Mardin'in taşları konuşuyor",
      heroSubtitle: "Şehri dinle, taşın izini sür.",
      heroVisualLabel: "Mardin taş mimarisi yer tutucusu",
      explore3dAction: "Keşfet · 3D",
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
    offline: {
      metaTitle: "Çevrimdışı",
      metaDescription: "İnternet bağlantısı şu anda kurulamıyor.",
      overline: "BAĞLANTI YOK",
      heading: "Şu an çevrimdışısınız",
      body: "İnternet bağlantısı şu anda kurulamıyor. Bağlantınız geri geldiğinde sayfayı yeniden deneyebilir veya ana sayfaya dönebilirsiniz.",
      streetNote:
        "Mardin'in dar taş sokaklarında mobil sinyal zaman zaman zayıflayabilir. Birkaç adım sonra bağlantınız yenilenebilir.",
      reconnectedNotice: "Bağlantı yeniden kuruldu. Sayfayı yenileyebilirsiniz.",
      retryAction: "Tekrar dene",
      retryingAction: "Yenileniyor…",
      backHomeAction: "Ana sayfaya dön",
    },
  },
  en: {
    home: {
      heroTitle: "The stones of Mardin speak",
      heroSubtitle: "Listen to the city, follow the stone.",
      heroVisualLabel: "Mardin stone architecture placeholder",
      explore3dAction: "Explore 3D",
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
    offline: {
      metaTitle: "Offline",
      metaDescription: "You appear to be offline right now.",
      overline: "NO CONNECTION",
      heading: "You're currently offline",
      body: "It looks like you're not connected to the internet right now. Try again once you're back online, or return to the home page.",
      streetNote:
        "Mobile signal can briefly dip along Mardin's narrow stone streets. Moving a few steps may restore your connection.",
      reconnectedNotice: "Connection restored. You can reload this page now.",
      retryAction: "Try again",
      retryingAction: "Reloading…",
      backHomeAction: "Back to home",
    },
  },
};

export function getSiteCopy(locale: Locale): SiteCopy {
  return COPY[locale];
}
