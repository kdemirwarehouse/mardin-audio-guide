import type { Locale } from "@/lib/i18n/config";
import type { SourceDTO } from "@/server/places/types";

export interface SourcesListProps {
  sources: readonly SourceDTO[];
  locale: Locale;
  heading?: string;
  className?: string;
}

function isSafeExternalUrl(raw: string | null): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function ExternalLinkIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className="shrink-0 text-ink-muted transition-colors group-hover:text-ink"
    >
      <path
        d="M11 4.5H15.5V9M15.5 4.5L9.5 10.5M14.5 12V14.5C14.5 15.0523 14.0523 15.5 13.5 15.5H5.5C4.94772 15.5 4.5 15.0523 4.5 14.5V6.5C4.5 5.94772 4.94772 5.5 5.5 5.5H8"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function formatSourceMeta(source: SourceDTO): string | null {
  const parts: string[] = [];
  if (source.author) parts.push(source.author);
  if (source.publisher) parts.push(source.publisher);
  if (source.year !== null) parts.push(String(source.year));
  if (source.locator) parts.push(source.locator);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * Numbered, linked citations list backing a place's verified content (AGENTS.md §8).
 */
export function SourcesList({ sources, locale, heading, className = "" }: SourcesListProps) {
  if (sources.length === 0) return null;

  const resolvedHeading = heading ?? (locale === "tr" ? "Kaynaklar" : "Sources");
  const openExternalLabel = locale === "tr" ? "yeni sekmede açılır" : "opens in a new tab";

  return (
    <section
      aria-labelledby="place-sources-heading"
      className={["border-t border-border pt-6", className].filter(Boolean).join(" ")}
    >
      <h2
        id="place-sources-heading"
        className="font-serif text-[22px] leading-[30px] font-normal text-ink"
      >
        {resolvedHeading}
      </h2>

      <ol className="mt-4 space-y-2">
        {sources.map((source, index) => {
          const number = index + 1;
          const meta = formatSourceMeta(source);
          const safeUrl = isSafeExternalUrl(source.url) ? source.url.trim() : null;

          const body = (
            <>
              <span
                aria-hidden="true"
                className="mt-0.5 inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[4px] bg-surface text-caption font-medium text-ink-muted tabular-nums"
              >
                {number}
              </span>

              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-[22px] font-medium text-ink group-hover:text-primary transition-colors">
                  {source.title}
                </span>
                {meta && (
                  <span className="mt-0.5 block text-[13px] leading-[18px] text-ink-muted">
                    {meta}
                  </span>
                )}
                {source.note && (
                  <span className="mt-1 block text-[13px] leading-[18px] text-ink-muted/90">
                    {source.note}
                  </span>
                )}
              </span>

              {safeUrl && (
                <span className="mt-0.5 inline-flex h-7 w-7 shrink-0 items-center justify-center">
                  <ExternalLinkIcon />
                </span>
              )}
            </>
          );

          return (
            <li key={`${source.title}-${index}`}>
              {safeUrl ? (
                <a
                  href={safeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`${number}. ${source.title} (${openExternalLabel})`}
                  className="group flex min-h-[44px] items-start gap-3 rounded-[6px] px-2 py-2.5 -mx-2 transition-colors hover:bg-surface/60"
                >
                  {body}
                </a>
              ) : (
                <div className="flex min-h-[44px] items-start gap-3 px-2 py-2.5 -mx-2">
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
