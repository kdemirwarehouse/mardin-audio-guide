"use client";

// The keyless Street View link (T33b, T33c), with the offline check and client-only Android intent selection.
// Server render and initial hydration always use `href` (the regular Maps URL) so cached HTML is identical across devices;
// after hydration on Android, `useSyncExternalStore` switches to `androidHref` so Chrome/Brave open the Google Maps app.
import { useSyncExternalStore } from "react";
import { useOnline } from "@/features/offline/useOffline";
import type { Locale } from "@/lib/i18n/config";
import { resolveStreetViewMapsLink } from "@/lib/street-view";
import { getStreetViewCopy } from "./copy";
import { StreetViewMapsLinkView } from "./StreetViewMapsLinkView";

const never = (): (() => void) => () => undefined;
const getUserAgent = (): string => (typeof navigator !== "undefined" ? navigator.userAgent : "");

export function StreetViewMapsLink({
  href,
  androidHref = null,
  locale,
}: {
  href: string;
  androidHref?: string | null;
  locale: Locale;
}) {
  const online = useOnline();
  const userAgent = useSyncExternalStore(never, getUserAgent, () => "");
  const resolved = resolveStreetViewMapsLink({ mapsUrl: href, androidIntentUrl: androidHref, userAgent });
  return (
    <StreetViewMapsLinkView
      copy={getStreetViewCopy(locale)}
      href={resolved.href}
      online={online}
      opensInAndroidApp={resolved.opensInAndroidApp}
    />
  );
}
