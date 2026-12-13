import type { Locale } from "@/lib/i18n/config";

export interface MapCopy {
  metaTitle: string;
  metaDescription: string;
  heading: string;
  subtitle: string;
  explore3dLinkLabel: string;
  viewToggleLabel: string;
  mapViewLabel: string;
  listViewLabel: string;
  switchToListHint: string;
  mapRegionLabel: string;
  mapLoadingLabel: string;
  myLocationButton: string;
  locatingLabel: string;
  locationFoundMessage: string;
  locationDeniedMessage: string;
  locationUnavailableMessage: string;
  locationTimeoutMessage: string;
  locationUnsupportedMessage: string;
  dismissNoticeLabel: string;
  userLocationMarkerTitle: string;
  popupOpenPlace: string;
  machineTranslatedLabel: string;
  noCoordinatesNote: string;
  noPinnedPlacesBanner: string;
  formatPinnedCount: (mapped: number, total: number) => string;
  formatListCount: (count: number) => string;
  zoomInLabel: string;
  zoomOutLabel: string;
}

const MAP_COPY: Record<Locale, MapCopy> = {
  tr: {
    metaTitle: "Harita",
    metaDescription:
      "Mardin'in yayınlanmış tarihi yapılarını harita veya liste görünümünde keşfedin.",
    heading: "Mardin Haritası",
    subtitle: "Yayınlanmış yapıları haritada görün veya erişilebilir liste görünümüne geçin.",
    explore3dLinkLabel: "Keşfet · 3D",
    viewToggleLabel: "Görünüm seçimi",
    mapViewLabel: "Harita",
    listViewLabel: "Liste",
    switchToListHint: "Harita yerine yapıları liste olarak görüntüle",
    mapRegionLabel: "Mardin tarihi yapıları etkileşimli haritası",
    mapLoadingLabel: "Harita yükleniyor…",
    myLocationButton: "Konumum",
    locatingLabel: "Konum alınıyor…",
    locationFoundMessage: "Konumunuz haritada gösteriliyor.",
    locationDeniedMessage:
      "Konum izni verilmedi. Tarayıcı ayarlarından izin vererek tekrar deneyebilirsiniz.",
    locationUnavailableMessage: "Konum bilgisi şu anda alınamıyor.",
    locationTimeoutMessage: "Konum isteği zaman aşımına uğradı. Lütfen tekrar deneyin.",
    locationUnsupportedMessage: "Tarayıcınız konum paylaşımını desteklemiyor.",
    dismissNoticeLabel: "Bildirimi kapat",
    userLocationMarkerTitle: "Konumunuz",
    popupOpenPlace: "Yapıyı incele",
    machineTranslatedLabel: "AI ile çevrildi",
    noCoordinatesNote: "Harita konumu henüz eklenmedi",
    noPinnedPlacesBanner: "Haritada gösterilecek konumlu yapı henüz yayınlanmadı.",
    formatPinnedCount: (mapped, total) =>
      mapped === total
        ? `${mapped} yapı haritada`
        : `${mapped} / ${total} yapı haritada`,
    formatListCount: (count) => `${count} yapı`,
    zoomInLabel: "Yakınlaştır",
    zoomOutLabel: "Uzaklaştır",
  },
  en: {
    metaTitle: "Map",
    metaDescription:
      "Explore Mardin's published historic places on an interactive map or in a list view.",
    heading: "Mardin Map",
    subtitle: "Browse published places on the map or switch to an accessible list view.",
    explore3dLinkLabel: "Explore 3D",
    viewToggleLabel: "View mode",
    mapViewLabel: "Map",
    listViewLabel: "List",
    switchToListHint: "View places as a list instead of a map",
    mapRegionLabel: "Interactive map of historic places in Mardin",
    mapLoadingLabel: "Loading map…",
    myLocationButton: "My location",
    locatingLabel: "Locating…",
    locationFoundMessage: "Showing your current location on the map.",
    locationDeniedMessage:
      "Location permission was denied. You can enable it in your browser settings and try again.",
    locationUnavailableMessage: "Your location is currently unavailable.",
    locationTimeoutMessage: "Location request timed out. Please try again.",
    locationUnsupportedMessage: "Your browser does not support geolocation.",
    dismissNoticeLabel: "Dismiss notice",
    userLocationMarkerTitle: "Your location",
    popupOpenPlace: "View place",
    machineTranslatedLabel: "Machine-translated",
    noCoordinatesNote: "Map coordinates not yet added",
    noPinnedPlacesBanner: "No published places with map coordinates yet.",
    formatPinnedCount: (mapped, total) =>
      mapped === total
        ? `${mapped} ${mapped === 1 ? "place" : "places"} on map`
        : `${mapped} of ${total} on map`,
    formatListCount: (count) => `${count} ${count === 1 ? "place" : "places"}`,
    zoomInLabel: "Zoom in",
    zoomOutLabel: "Zoom out",
  },
};

export function getMapCopy(locale: Locale): MapCopy {
  return MAP_COPY[locale];
}
