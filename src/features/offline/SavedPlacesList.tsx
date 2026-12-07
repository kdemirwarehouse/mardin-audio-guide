"use client";

// On the offline page (T18): the places saved on this device, as links. Offline this is the way forward for the visitor.
// Renders nothing until it knows the list, and nothing at all where the browser cannot save places.
import { useId } from "react";
import type { Locale } from "@/lib/i18n/config";
import { getOfflineCopy } from "./copy";
import { CheckIcon } from "./OfflineIcons";
import { useOfflineSupported, useSavedPlaces } from "./useOffline";

export interface SavedPlacesListProps {
  locale: Locale;
}

export function SavedPlacesList({ locale }: SavedPlacesListProps) {
  const copy = getOfflineCopy(locale);
  const supported = useOfflineSupported();
  const saved = useSavedPlaces();
  const headingId = useId();

  if (!supported || saved === null) return null;

  const inThisLanguage = saved.filter((record) => record.locale === locale);

  return (
    <section aria-labelledby={headingId} className="mt-6 rounded-[8px] border border-border bg-surface px-6 py-6">
      <h2 id={headingId} className="text-display-h3 text-ink">
        {copy.savedListHeading}
      </h2>

      {inThisLanguage.length === 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-body text-ink">{copy.savedListEmpty}</p>
          <p className="text-sm leading-6 text-ink-muted">{copy.savedListHint}</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-3">
          {inThisLanguage.map((record) => (
            <li key={`${record.locale}/${record.slug}`}>
              <a
                href={record.path}
                className="flex min-h-[48px] items-center gap-3 rounded-[6px] border border-border-strong bg-bg px-4 py-2 text-base font-medium text-ink hover:bg-surface/60"
              >
                <CheckIcon className="shrink-0 text-secondary" />
                <span className="min-w-0">{record.title}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
