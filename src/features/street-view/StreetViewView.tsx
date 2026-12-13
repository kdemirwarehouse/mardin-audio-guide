// What the Street View block looks like for a given state (T33, ADR-029). No state and no browser APIs here: the same
// markup is rendered on the server (closed) and by the client component, and the tests render it directly.
import type { ReactNode } from "react";
import { Button } from "@/components/Button";
import type { StreetViewCopy } from "./copy";

export interface StreetViewViewProps {
  copy: StreetViewCopy;
  placeTitle: string;
  /** The Google embed address. It is only put into the page (as an iframe) while `open` and `online`. */
  embedUrl: string;
  open: boolean;
  online: boolean;
  triggerId: string;
  panelId: string;
  onToggle?: () => void;
}

export function StreetViewView({ copy, placeTitle, embedUrl, open, online, triggerId, panelId, onToggle }: StreetViewViewProps): ReactNode {
  return (
    <section className="space-y-3">
      <Button variant="secondary" fullWidth id={triggerId} aria-expanded={open} aria-controls={panelId} onClick={onToggle}>
        {open ? copy.close : copy.open}
      </Button>

      {!open && <p className="text-sm leading-5 text-ink-muted">{copy.loadNote}</p>}

      {/* Always in the page (the button points at it); its content exists only while open. */}
      <div id={panelId}>
        {open &&
          (online ? (
            <iframe
              title={copy.frameTitle(placeTitle)}
              src={embedUrl}
              allowFullScreen
              referrerPolicy="strict-origin-when-cross-origin"
              className="block aspect-[4/3] min-h-[280px] w-full rounded-[6px] border border-border bg-surface"
            />
          ) : (
            <p role="status" className="rounded-[6px] border border-border bg-surface px-4 py-3 text-[15px] leading-6 text-ink">
              {copy.needsConnection}
            </p>
          ))}
      </div>
    </section>
  );
}
