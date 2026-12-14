"use client";

// The keyless Street View link (T33b), with the offline check. The page never talks to Google by itself: this is a plain link the
// visitor follows, in a new tab (on a phone, usually straight into the Google Maps app).
import { useOnline } from "@/features/offline/useOffline";
import type { Locale } from "@/lib/i18n/config";
import { getStreetViewCopy } from "./copy";
import { StreetViewMapsLinkView } from "./StreetViewMapsLinkView";

export function StreetViewMapsLink({ href, locale }: { href: string; locale: Locale }) {
  const online = useOnline();
  return <StreetViewMapsLinkView copy={getStreetViewCopy(locale)} href={href} online={online} />;
}
