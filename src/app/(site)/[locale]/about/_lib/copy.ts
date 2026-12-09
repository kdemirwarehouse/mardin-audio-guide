import type { Locale } from "@/lib/i18n/config";

export interface AttributionItem {
  name: string;
  license: string;
  role: string;
  url: string;
}

export interface AboutCopy {
  metaTitle: string;
  metaDescription: string;
  overline: string;
  heading: string;
  lead: string;
  project: {
    heading: string;
    paragraphs: readonly string[];
  };
  syntheticAudio: {
    badge: string;
    heading: string;
    highlight: string;
    body: string;
  };
  editorial: {
    heading: string;
    paragraphs: readonly string[];
    translationHeading: string;
    translationBody: string;
    translationBadgeNote: string;
  };
  privacy: {
    heading: string;
    points: readonly {
      title: string;
      body: string;
    }[];
  };
  attributions: {
    heading: string;
    intro: string;
    externalLinkNote: string;
    items: readonly AttributionItem[];
  };
  contact: {
    heading: string;
    body: string;
    addressLabel: string;
    addressValue: string;
  };
}

const ABOUT_COPY: Record<Locale, AboutCopy> = {
  tr: {
    metaTitle: "Hakkında",
    metaDescription:
      "Mardin Sesli Rehber projesi, içerik hazırlama ilkeleri, yapay zekâ ses ve çeviri bildirimleri, gizlilik ve açık kaynak atıfları.",
    overline: "HAKKINDA",
    heading: "Mardin Sesli Rehber",
    lead: "Tarihi yapıların önündeki QR kodları okutarak yapıların hikâyesini Türkçe veya İngilizce okuyabileceğiniz ve dinleyebileceğiniz bağımsız bir sesli rehber uygulamasıdır.",
    project: {
      heading: "Bu proje nedir?",
      paragraphs: [
        "Mardin Sesli Rehber, ziyaretçilerin bir yapının önündeki QR kodu telefonlarıyla okutarak o yapıya dair bilgiye hızlıca ulaşabilmesi için hazırlanmıştır.",
        "Uygulama yükleme gerektirmeden doğrudan tarayıcıda çalışır; yapıları liste veya harita üzerinden keşfedebilir, metinleri okuyabilir veya sesli anlatımı dinleyebilirsiniz.",
      ],
    },
    syntheticAudio: {
      badge: "Yapay zekâ ses bildirimi",
      heading: "Sesli anlatımlar sentetik sesle üretilir",
      highlight:
        "Bu uygulamadaki tüm sesli anlatımlar yapay zekâ ile üretilmiş sentetik seslerdir; gerçek bir insan sesi değildir.",
      body: "Metinler, yayımlandıktan sonra metinden sese (TTS) teknolojisiyle ses dosyasına dönüştürülür. Telaffuz veya vurgu farklılıkları yapay zekâ tabanlı ses üretiminden kaynaklanabilir.",
    },
    editorial: {
      heading: "İçerik nasıl hazırlanıyor?",
      paragraphs: [
        "Yayımlanan her yapı metni kaynaklara dayanır. Kaynağı belirtilmeyen bilgiler taslak olarak kalır ve yayımlanmaz.",
        "Her yapının kendi sayfasının altında, metnin dayandığı kaynakların listesi ve bağlantıları açık biçimde yer alır.",
      ],
      translationHeading: "İngilizce metinler ve makine çevirisi",
      translationBody:
        "Ana metinler Türkçe olarak hazırlanır. İngilizce metinler, yayımlanmış Türkçe metinlerden makine çevirisiyle üretilir ve ilgili sayfalarda görünür bir bildirim etiketiyle işaretlenir.",
      translationBadgeNote: "Makine çevirisi sayfalarında gösterilen etiket:",
    },
    privacy: {
      heading: "Gizlilik",
      points: [
        {
          title: "Ziyaretçi takibi yoktur",
          body: "Bu uygulama reklam, analitik veya üçüncü taraf izleme çerezleri kullanmaz. Hangi yapıları okuduğunuz veya dinlediğiniz takip edilmez.",
        },
        {
          title: "Çevrimdışı kaydetme yalnızca cihazınızda kalır",
          body: "Çevrimdışı kullanım için kaydettiğiniz sayfalar, ses dosyaları, dil tercihiniz ve dinleme konumunuz yalnızca kendi tarayıcınızda saklanır; herhangi bir sunucuya gönderilmez.",
        },
      ],
    },
    attributions: {
      heading: "Atıflar ve açık kaynak bileşenler",
      intro:
        "Mardin Sesli Rehber, aşağıdaki açık veri kaynakları, yazı tipleri ve açık kaynak yazılımların katkısıyla çalışır:",
      externalLinkNote: "yeni sekmede açılır",
      items: [
        {
          name: "OpenStreetMap katkıcıları",
          license: "ODbL",
          role: "Harita verileri ve harita karoları",
          url: "https://www.openstreetmap.org/copyright",
        },
        {
          name: "Leaflet",
          license: "BSD-2-Clause",
          role: "Etkileşimli harita kütüphanesi",
          url: "https://leafletjs.com",
        },
        {
          name: "Noto Sans",
          license: "SIL Open Font License 1.1 (OFL)",
          role: "Basılı QR materyallerinde kullanılan yazı tipi",
          url: "https://fonts.google.com/noto/specimen/Noto+Sans",
        },
        {
          name: "Lora & Inter",
          license: "SIL Open Font License 1.1 (OFL)",
          role: "Web arayüzü başlık ve okuma yazı tipleri",
          url: "https://fonts.google.com",
        },
        {
          name: "Next.js & React",
          license: "MIT",
          role: "Web uygulaması çatısı ve kullanıcı arayüzü kütüphanesi",
          url: "https://nextjs.org",
        },
        {
          name: "Tailwind CSS",
          license: "MIT",
          role: "Tasarım sistemi ve stil altyapısı",
          url: "https://tailwindcss.com",
        },
        {
          name: "Prisma",
          license: "Apache-2.0",
          role: "Veritabanı erişim katmanı",
          url: "https://www.prisma.io",
        },
      ],
    },
    contact: {
      heading: "İletişim",
      body: "İçerik düzeltmeleri, kaynak önerileri veya teknik geri bildirimler için aşağıdaki iletişim adresinden ulaşabilirsiniz.",
      addressLabel: "İletişim adresi",
      addressValue: "[TODO: iletişim adresi]",
    },
  },
  en: {
    metaTitle: "About",
    metaDescription:
      "About Mardin Audio Guide: how content is sourced, machine translation and synthetic AI audio disclosures, privacy, and open-source attributions.",
    overline: "ABOUT",
    heading: "Mardin Audio Guide",
    lead: "An independent web audio guide where visitors scan QR codes at historic buildings to read and listen to their stories in Turkish or English.",
    project: {
      heading: "What is this project?",
      paragraphs: [
        "Mardin Audio Guide is built so visitors can scan a QR code at a historic building with their phone and immediately read or listen to its story.",
        "It runs directly in the browser without requiring an app store download. You can browse places from the list or map, read at your own pace, or listen with the built-in audio player.",
      ],
    },
    syntheticAudio: {
      badge: "AI audio disclosure",
      heading: "Audio narrations are synthetic AI voices",
      highlight:
        "All audio narrations in this app are AI-generated synthetic voices, not a real human voice.",
      body: "Once a text is published, its audio track is generated automatically using text-to-speech (TTS). Occasional pronunciation or pacing quirks come from synthetic voice generation.",
    },
    editorial: {
      heading: "How content is prepared",
      paragraphs: [
        "Every published entry is backed by cited sources. Information without a cited source remains a draft and is not published.",
        "The full list of sources and links supporting each text is displayed directly on that building's page.",
      ],
      translationHeading: "English texts and machine translation",
      translationBody:
        "Canonical texts are written in Turkish. English texts are produced by machine translation from published Turkish texts and are always marked with a visible disclosure label.",
      translationBadgeNote: "Label shown on machine-translated pages:",
    },
    privacy: {
      heading: "Privacy",
      points: [
        {
          title: "No visitor tracking",
          body: "This app does not use advertising, analytics, or third-party tracking cookies. Which places you read or listen to is never tracked.",
        },
        {
          title: "Offline saving stays on your device",
          body: "Pages and audio saved for offline use, along with your language preference and playback position, are stored locally in your browser only and are never sent to a server.",
        },
      ],
    },
    attributions: {
      heading: "Attributions & open-source software",
      intro:
        "Mardin Audio Guide relies on the following open data, fonts, and open-source software:",
      externalLinkNote: "opens in a new tab",
      items: [
        {
          name: "OpenStreetMap contributors",
          license: "ODbL",
          role: "Map data and map tiles",
          url: "https://www.openstreetmap.org/copyright",
        },
        {
          name: "Leaflet",
          license: "BSD-2-Clause",
          role: "Interactive map library",
          url: "https://leafletjs.com",
        },
        {
          name: "Noto Sans",
          license: "SIL Open Font License 1.1 (OFL)",
          role: "Typeface used in printed QR materials",
          url: "https://fonts.google.com/noto/specimen/Noto+Sans",
        },
        {
          name: "Lora & Inter",
          license: "SIL Open Font License 1.1 (OFL)",
          role: "Web heading and reading typefaces",
          url: "https://fonts.google.com",
        },
        {
          name: "Next.js & React",
          license: "MIT",
          role: "Web application framework and UI library",
          url: "https://nextjs.org",
        },
        {
          name: "Tailwind CSS",
          license: "MIT",
          role: "Design tokens and styling system",
          url: "https://tailwindcss.com",
        },
        {
          name: "Prisma",
          license: "Apache-2.0",
          role: "Database access layer",
          url: "https://www.prisma.io",
        },
      ],
    },
    contact: {
      heading: "Contact",
      body: "For content corrections, source suggestions, or technical feedback, please reach out using the contact address below.",
      addressLabel: "Contact address",
      addressValue: "[TODO: iletişim adresi]",
    },
  },
};

export function getAboutCopy(locale: Locale): AboutCopy {
  return ABOUT_COPY[locale];
}
