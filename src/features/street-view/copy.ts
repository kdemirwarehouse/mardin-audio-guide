// TR / EN texts of the Street View button on the place page (T33, ADR-029). Same layout as `features/offline/copy.ts`.
import type { Locale } from "@/lib/i18n/config";

export interface StreetViewCopy {
  /** The button while the view is closed. */
  open: string;
  /** The button while the view is open. */
  close: string;
  /** Under the closed button: where the image comes from, and that nothing is loaded yet. */
  loadNote: string;
  /** Shown instead of the frame (or of the Google Maps link) when the device is offline. */
  needsConnection: string;
  /** Without an Embed key: the link that opens Street View in Google Maps (T33b). */
  mapsLink: string;
  /** Read out after the link text: it leaves the site, in a new tab. */
  newTab: string;
  /** Read out after the link text on Android: it opens in the Google Maps app (T33c). */
  mapsApp: string;
  /** `title` of the iframe, read out by screen readers. */
  frameTitle: (placeTitle: string) => string;
}

const COPY: Record<Locale, StreetViewCopy> = {
  tr: {
    open: "Sokak görünümü",
    close: "Sokak görünümünü kapat",
    loadNote: "Görüntü Google Street View'dan yüklenecek.",
    needsConnection: "Sokak görünümü için internet gerekiyor.",
    mapsLink: "Google Haritalar'da sokak görünümü",
    newTab: "(yeni sekmede açılır)",
    mapsApp: "(Google Haritalar uygulamasında açılır)",
    frameTitle: (placeTitle) => `${placeTitle} için sokak görünümü (Google Street View)`,
  },
  en: {
    open: "Street view",
    close: "Close street view",
    loadNote: "The image will load from Google Street View.",
    needsConnection: "Street view needs an internet connection.",
    mapsLink: "Street view in Google Maps",
    newTab: "(opens in a new tab)",
    mapsApp: "(opens in the Google Maps app)",
    frameTitle: (placeTitle) => `Street view of ${placeTitle} (Google Street View)`,
  },
};

export function getStreetViewCopy(locale: Locale): StreetViewCopy {
  return COPY[locale];
}
