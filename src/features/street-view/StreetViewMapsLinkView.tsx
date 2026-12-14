// The keyless Street View link (T33b, ADR-029): a real link to Google Maps in a new tab, or, offline, the same message the
// iframe version shows. No state and no browser APIs here, so the tests render it directly.
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import type { StreetViewCopy } from "./copy";

export interface StreetViewMapsLinkViewProps {
  copy: StreetViewCopy;
  /** `buildStreetViewMapsUrl(point)`: an https://www.google.com/maps/ address, no key in it. */
  href: string;
  online: boolean;
}

export function StreetViewMapsLinkView({ copy, href, online }: StreetViewMapsLinkViewProps): ReactNode {
  if (!online) {
    return (
      <p role="status" className="rounded-[6px] border border-border bg-surface px-4 py-3 text-[15px] leading-6 text-ink">
        {copy.needsConnection}
      </p>
    );
  }
  // The "mapLink" button has the arrow icon that says "this leaves the site"; the screen-reader text says "new tab".
  return (
    <Button variant="mapLink" fullWidth href={href} target="_blank" rel="noopener noreferrer">
      {copy.mapsLink} <span className="sr-only">{copy.newTab}</span>
    </Button>
  );
}
