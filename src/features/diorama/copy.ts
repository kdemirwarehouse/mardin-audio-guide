import type { Locale } from "@/lib/i18n/config";

export interface DioramaCopy {
  metaTitle: string;
  metaDescription: string;
  heading: string;
  subtitle: string;
  illustrativeNote: string;
  lightingToggleLabel: string;
  sunsetLabel: string;
  nightLabel: string;
  viewToggleLabel: string;
  dioramaViewLabel: string;
  listViewLabel: string;
  resetCameraLabel: string;
  canvasAriaLabel: string;
  loadingLabel: string;
  orbitHint: string;
  listenAction: string;
  closeCardLabel: string;
  periodPrefix: string;
  listSectionHeading: string;
  listSectionHint: string;
  noCoordinatesNote: string;
  noMappedPlacesNotice: string;
  webglFallbackTitle: string;
  webglFallbackBody: string;
  offlineFallbackTitle: string;
  offlineFallbackBody: string;
  formatPinnedCount: (mapped: number, total: number) => string;
  formatListCount: (count: number) => string;
  formatMarkerAriaLabel: (title: string, category: string) => string;
}

const DIORAMA_COPY: Record<Locale, DioramaCopy> = {
  tr: {
    metaTitle: "3D Keşfet",
    metaDescription:
      "Mardin eski şehrinin stilize 3D dioraması üzerinde yayınlanmış tarihi yapıları gün batımı ve gece ışığında keşfedin.",
    heading: "Mardin'i 3D Keşfet",
    subtitle:
      "Eski şehrin teraslı siluetinde yayınlanmış yapılara dokunun, gün batımı ile gece arasında geçiş yapın.",
    illustrativeNote: "Temsili görselleştirmedir; yapılar ölçekli değildir.",
    lightingToggleLabel: "Sahne ışığı seçimi",
    sunsetLabel: "Gün batımı",
    nightLabel: "Gece",
    viewToggleLabel: "Görünüm seçimi",
    dioramaViewLabel: "3D Diorama",
    listViewLabel: "Liste görünümü",
    resetCameraLabel: "Görünümü sıfırla",
    canvasAriaLabel:
      "Mardin eski şehrinin etkileşimli 3D dioraması; döndürmek için sürükleyin, yakınlaştırmak için kaydırın veya aşağıdaki erişilebilir yapı listesini kullanın.",
    loadingLabel: "3D sahne hazırlanıyor…",
    orbitHint: "Döndürmek için sürükle · Yakınlaştırmak için iki parmak veya tekerlek",
    listenAction: "Hikâyeyi dinle",
    closeCardLabel: "Yapı kartını kapat",
    periodPrefix: "Dönem:",
    listSectionHeading: "Yayınlanmış yapılar",
    listSectionHint: "Klavye ve ekran okuyucu için tüm yapıların erişilebilir listesi.",
    noCoordinatesNote: "3D sahne konumu henüz eklenmedi",
    noMappedPlacesNotice:
      "3D sahnede işaretlenecek konumlu yapı henüz yayınlanmadı; yapıları aşağıdaki listeden inceleyebilirsiniz.",
    webglFallbackTitle: "3D sahne bu cihazda gösterilemiyor",
    webglFallbackBody:
      "Tarayıcınızda WebGL desteği kapalı veya bağlam kaybedildi. Aşağıdaki listeden tüm yapılara ulaşabilirsiniz.",
    offlineFallbackTitle: "Çevrimdışı modda liste görünümü",
    offlineFallbackBody:
      "3D sahne internet bağlantısı gerektirir. Çevrimdışıyken aşağıdaki listeden yapılara göz atabilirsiniz.",
    formatPinnedCount: (mapped, total) =>
      mapped === total
        ? `${mapped} yapı sahnede`
        : `${mapped} / ${total} yapı sahnede`,
    formatListCount: (count) => `${count} yapı`,
    formatMarkerAriaLabel: (title, category) => `${title}, ${category} — ayrıntıları aç`,
  },
  en: {
    metaTitle: "Explore 3D",
    metaDescription:
      "Explore Mardin's published historic places on a stylised 3D diorama of the old town in sunset and night light.",
    heading: "Explore Mardin in 3D",
    subtitle:
      "Tap published landmarks across the terraced hillside and switch between sunset and night.",
    illustrativeNote: "Illustrative visualisation; buildings are not to scale.",
    lightingToggleLabel: "Scene lighting mode",
    sunsetLabel: "Sunset",
    nightLabel: "Night",
    viewToggleLabel: "View mode",
    dioramaViewLabel: "3D Diorama",
    listViewLabel: "List view",
    resetCameraLabel: "Reset view",
    canvasAriaLabel:
      "Interactive 3D diorama of Mardin's old town; drag to orbit, scroll or pinch to zoom, or use the accessible places list below.",
    loadingLabel: "Preparing 3D scene…",
    orbitHint: "Drag to orbit · Pinch or scroll to zoom",
    listenAction: "Listen to the story",
    closeCardLabel: "Close place card",
    periodPrefix: "Period:",
    listSectionHeading: "Published places",
    listSectionHint: "Accessible list of all published places for keyboard and screen-reader navigation.",
    noCoordinatesNote: "3D scene coordinates not yet added",
    noMappedPlacesNotice:
      "No published places with coordinates yet; you can browse places in the list below.",
    webglFallbackTitle: "3D scene unavailable on this device",
    webglFallbackBody:
      "WebGL is unavailable or its context was lost. You can reach every published place in the list below.",
    offlineFallbackTitle: "List view while offline",
    offlineFallbackBody:
      "The 3D diorama requires a connection to load. While offline, you can browse places in the list below.",
    formatPinnedCount: (mapped, total) =>
      mapped === total
        ? `${mapped} ${mapped === 1 ? "place" : "places"} on scene`
        : `${mapped} of ${total} on scene`,
    formatListCount: (count) => `${count} ${count === 1 ? "place" : "places"}`,
    formatMarkerAriaLabel: (title, category) => `${title}, ${category} — open details`,
  },
};

export function getDioramaCopy(locale: Locale): DioramaCopy {
  return DIORAMA_COPY[locale];
}
