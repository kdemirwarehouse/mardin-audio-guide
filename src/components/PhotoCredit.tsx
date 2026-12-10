import { safeCreditHref } from "./cover";

export interface PhotoCreditProps {
  /** The credit line, e.g. "Foto: X, CC BY-SA 4.0". Nothing is rendered without it. */
  credit?: string | null;
  /** Optional https link to the photo's source or licence page; it turns the credit text into a link. */
  sourceUrl?: string | null;
  /** Plain text only (inside a card that is already a link, a nested link is not allowed). */
  plain?: boolean;
  className?: string;
}

/** The small credit line under a photo. */
export function PhotoCredit({ credit, sourceUrl, plain = false, className = "" }: PhotoCreditProps) {
  const text = credit?.trim();
  if (!text) return null;
  const href = plain ? null : safeCreditHref(sourceUrl);
  return (
    <p className={["text-[11px] leading-4 text-ink-muted", className].filter(Boolean).join(" ")}>
      {href ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="underline underline-offset-2 hover:text-ink">
          {text}
        </a>
      ) : (
        text
      )}
    </p>
  );
}
