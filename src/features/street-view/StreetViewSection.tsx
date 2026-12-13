// The Street View block of a place page (T33, ADR-029): a server component that decides WHETHER there is one.
// No key, no point (or a point that cannot show anything) -> renders nothing at all: no button, no error, no Google address.
import type { Locale } from "@/lib/i18n/config";
import { buildStreetViewEmbedUrl, getStreetViewEmbedKey, type StreetViewPoint } from "@/lib/street-view";
import { StreetViewButton } from "./StreetViewButton";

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
  if (!embedUrl) return null;
  return <StreetViewButton embedUrl={embedUrl} placeTitle={placeTitle} locale={locale} />;
}
