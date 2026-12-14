// The keyless Street View link (T33b, T33c, ADR-029): a real link to Google Maps (in a new tab on non-Android, or via a Chrome
// `intent:` URI into the Google Maps app on Android), or, offline, the same message the iframe version shows. No state and no
// browser APIs here, so the tests render it directly.
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import type { StreetViewCopy } from "./copy";

export interface StreetViewMapsLinkViewProps {
  copy: StreetViewCopy;
  /** `buildStreetViewMapsUrl(point)` on non-Android, or `buildStreetViewAndroidIntentUrl(point)` after hydration on Android. */
  href: string;
  online: boolean;
  /** True after client hydration on Android when `href` opens the Google Maps app via `intent:`. */
  opensInAndroidApp?: boolean;
}

export function StreetViewMapsLinkView({
  copy,
  href,
  online,
  opensInAndroidApp = false,
}: StreetViewMapsLinkViewProps): ReactNode {
  if (!online) {
    return (
      <p role="status" className="rounded-[6px] border border-border bg-surface px-4 py-3 text-[15px] leading-6 text-ink">
        {copy.needsConnection}
      </p>
    );
  }
  if (opensInAndroidApp) {
    // Real <a> with Chrome's intent: URI: omit target="_blank" so Android hands off directly to Google Maps without a blank tab.
    return (
      <Button variant="mapLink" fullWidth href={href}>
        {copy.mapsLink} <span className="sr-only">{copy.mapsApp}</span>
      </Button>
    );
  }
  // The "mapLink" button has the arrow icon that says "this leaves the site"; the screen-reader text says "new tab".
  return (
    <Button variant="mapLink" fullWidth href={href} target="_blank" rel="noopener noreferrer">
      {copy.mapsLink} <span className="sr-only">{copy.newTab}</span>
    </Button>
  );
}
