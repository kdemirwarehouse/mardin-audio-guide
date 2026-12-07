"use client";

// "Save for offline" on a place page (T18): downloads this place's text and audio to the device. States: idle, saving
// (with progress), saved (with remove), error (with retry). Renders nothing where the browser cannot do it.
import { useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { ManifestEntry } from "@/lib/offline/config";
import { announcedPercent, toPercent } from "@/lib/offline/format";
import { placeKey } from "@/lib/offline/freshness";
import { removePlace } from "@/lib/offline/store";
import { Button } from "@/components";
import { getOfflineCopy } from "./copy";
import { DownloadProgress } from "./DownloadProgress";
import { CheckIcon, DownloadIcon } from "./OfflineIcons";
import { useOfflineSupported, useOnline, useSaveJobs, useSavedPlaces } from "./useOffline";

export interface SaveOfflineButtonProps {
  entry: ManifestEntry;
  locale: Locale;
}

export function SaveOfflineButton({ entry, locale }: SaveOfflineButtonProps) {
  const copy = getOfflineCopy(locale);
  const supported = useOfflineSupported();
  const online = useOnline();
  const saved = useSavedPlaces();
  const { jobs, run, cancel, dismiss } = useSaveJobs();
  const [removed, setRemoved] = useState(false);

  if (!supported) return null;

  const key = placeKey(entry.locale, entry.slug);
  const job = jobs[key];
  const isSaved = saved?.some((record) => record.locale === entry.locale && record.slug === entry.slug) ?? false;
  const percent = job?.status === "saving" ? toPercent(job.fraction) : 0;

  // What a screen reader is told. It changes only at meaningful moments, never on every percent.
  const liveText = job?.status === "saving"
    ? copy.savingAnnouncement(announcedPercent(percent))
    : job?.status === "error"
      ? copy.errors[job.code]
      : isSaved
        ? copy.savedAnnouncement
        : removed
          ? copy.removedAnnouncement
          : "";

  const startSave = (): void => {
    setRemoved(false);
    dismiss(key);
    void run([entry]);
  };

  return (
    <section aria-label={copy.save} className="rounded-[8px] border border-border bg-surface p-4">
      <div className="space-y-3">
        {job?.status === "saving" ? (
          <>
            <p className="text-sm font-medium text-ink tabular-nums" aria-hidden="true">
              {copy.saving(percent)}
            </p>
            <DownloadProgress fraction={job.fraction} label={copy.progressLabel} />
            <Button variant="secondary" onClick={cancel} className="min-h-[44px]">
              {copy.cancel}
            </Button>
          </>
        ) : job?.status === "error" ? (
          <>
            <p className="text-sm leading-5 text-ink">{copy.errors[job.code]}</p>
            <Button variant="secondary" onClick={startSave} className="min-h-[44px]">
              {copy.retry}
            </Button>
          </>
        ) : isSaved ? (
          <>
            <p className="flex items-center gap-2 text-base font-medium text-ink">
              <CheckIcon className="shrink-0 text-secondary" />
              <span>{copy.saved}</span>
            </p>
            <p className="text-sm leading-5 text-ink-muted">{copy.savedHint}</p>
            <Button
              variant="secondary"
              className="min-h-[44px]"
              onClick={() => {
                setRemoved(true);
                void removePlace(entry.locale, entry.slug);
              }}
            >
              {copy.remove}
            </Button>
          </>
        ) : (
          <>
            <Button variant="secondary" fullWidth disabled={!online || saved === null} onClick={startSave}>
              <DownloadIcon className="shrink-0" />
              <span>{copy.save}</span>
            </Button>
            <p className="text-sm leading-5 text-ink-muted">{online ? copy.saveHint : copy.needsConnection}</p>
          </>
        )}
      </div>
      <p role="status" aria-live="polite" className="sr-only">
        {liveText}
      </p>
    </section>
  );
}
