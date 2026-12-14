// The Street View block of a place page (T33, T33b, T33c, ADR-029): a server component that decides WHAT there is.
//   - a usable point and an Embed key  -> the button that opens Google's Street View inside the page (T33)
//   - a usable point, no key           -> a link that opens Street View in Google Maps (new tab on desktop/iOS, Maps app intent after hydration on Android)
//   - no usable point                  -> nothing at all: no button, no link, no error, no Google address
import type { Locale } from "@/lib/i18n/config";
import {
  buildStreetViewAndroidIntentUrl,
  buildStreetViewEmbedUrl,
  buildStreetViewMapsUrl,
  getStreetViewEmbedKey,
  type StreetViewPoint,
} from "@/lib/street-view";
import { StreetViewButton } from "./StreetViewButton";
import { StreetViewMapsLink } from "./StreetViewMapsLink";

export function StreetViewSection({
  streetView,
  placeTitle,
  locale,
  embedKey = getStreetViewEmbedKey(),
}: {
  streetView: StreetViewPoint | null | undefined;
  placeTitle: string;
  locale: Locale;
  /** Only for tests; the page uses the public key from the environment. */
  embedKey?: string | null;
}) {
  const embedUrl = buildStreetViewEmbedUrl(streetView, embedKey);
  if (embedUrl) return <StreetViewButton embedUrl={embedUrl} placeTitle={placeTitle} locale={locale} />;

  const mapsUrl = buildStreetViewMapsUrl(streetView);
  if (mapsUrl) {
    return <StreetViewMapsLink href={mapsUrl} androidHref={buildStreetViewAndroidIntentUrl(streetView)} locale={locale} />;
  }

  return null;
}
