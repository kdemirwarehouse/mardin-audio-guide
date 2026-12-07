"use client";

// "Offline route" card on the home page (T18): pick several places, download them together, see what is saved, remove
// places, and see how much space this uses. Collapsed by default; the list is fetched when it is opened.
import { useEffect, useId, useState } from "react";
import type { Locale } from "@/lib/i18n/config";
import type { ManifestEntry } from "@/lib/offline/config";
import { formatBytes, freeBytes, overallFraction, toPercent } from "@/lib/offline/format";
import { placeKey } from "@/lib/offline/freshness";
import {
  fetchManifest,
  isPersisted,
  prefersSavedData,
  removePlace,
  storageSummary,
  type StorageSummary,
} from "@/lib/offline/store";
import { Button } from "@/components";
import { durationMsToSeconds, formatAudioTime } from "@/features/audio-player";
import { getOfflineCopy } from "./copy";
import { DownloadProgress } from "./DownloadProgress";
import { CheckIcon, DownloadIcon } from "./OfflineIcons";
import { useOfflineSupported, useOnline, useSaveJobs, useSavedPlaces } from "./useOffline";

export interface SaveOfflinePanelProps {
  locale: Locale;
}

type ListState = { status: "idle" } | { status: "loading" } | { status: "error" } | { status: "ready"; places: ManifestEntry[] };

export function SaveOfflinePanel({ locale }: SaveOfflinePanelProps) {
  const copy = getOfflineCopy(locale);
  const supported = useOfflineSupported();
  const online = useOnline();
  const saved = useSavedPlaces();
  const { jobs, busy, run, cancel, dismiss } = useSaveJobs();
  const headingId = useId();
  const listId = useId();

  const [open, setOpen] = useState(false);
  const [list, setList] = useState<ListState>({ status: "idle" });
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [batch, setBatch] = useState<readonly string[]>([]);
  const [storage, setStorage] = useState<StorageSummary | null>(null);
  const [persisted, setPersisted] = useState<boolean | null>(null);

  // The device's storage numbers, refreshed whenever the open panel's saved places change.
  useEffect(() => {
    if (!open) return;
    let current = true;
    void Promise.all([storageSummary(), isPersisted()]).then(([summary, isKept]) => {
      if (!current) return;
      setStorage(summary);
      setPersisted(isKept);
    });
    return () => {
      current = false;
    };
  }, [open, saved]);

  if (!supported) return null;

  const loadList = (): void => {
    setList({ status: "loading" });
    void fetchManifest().then((places) =>
      setList(places ? { status: "ready", places: places.filter((entry) => entry.locale === locale) } : { status: "error" }),
    );
  };

  const toggle = (): void => {
    const next = !open;
    setOpen(next);
    if (next && list.status !== "ready") loadList();
  };

  const savedKeys = new Set((saved ?? []).map((record) => placeKey(record.locale, record.slug)));
  const places = list.status === "ready" ? list.places : [];
  const selectable = places.filter((entry) => !savedKeys.has(placeKey(entry.locale, entry.slug)));
  const chosen = selectable.filter((entry) => selected.has(placeKey(entry.locale, entry.slug)));
  const allChosen = selectable.length > 0 && chosen.length === selectable.length;

  const toggleOne = (key: string): void =>
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });

  const toggleAll = (): void =>
    setSelected(allChosen ? new Set() : new Set(selectable.map((entry) => placeKey(entry.locale, entry.slug))));

  const startSave = (): void => {
    setBatch(chosen.map((entry) => placeKey(entry.locale, entry.slug)));
    for (const entry of chosen) dismiss(placeKey(entry.locale, entry.slug));
    void run(chosen);
  };

  const doneInBatch = batch.filter((key) => savedKeys.has(key)).length;
  const runningKey = batch.find((key) => jobs[key]?.status === "saving");
  const runningJob = runningKey ? jobs[runningKey] : undefined;
  const runningFraction = runningJob?.status === "saving" ? runningJob.fraction : 0;
  const overall = overallFraction(doneInBatch, batch.length, runningFraction);

  const savedBytes = (saved ?? []).reduce((sum, record) => sum + record.bytes, 0);
  const free = storage ? freeBytes(storage.usage, storage.quota) : null;

  return (
    <section aria-labelledby={headingId} className="mt-8 rounded-[8px] border border-border bg-surface p-6">
      <h2 id={headingId} className="text-display-h3 text-ink">
        {copy.panelHeading}
      </h2>
      <p className="text-body mt-2 text-ink-muted">{copy.panelIntro}</p>

      <Button variant="secondary" className="mt-4" aria-expanded={open} aria-controls={listId} onClick={toggle}>
        {open ? copy.panelClose : copy.panelOpen}
      </Button>

      {open && (
        <div id={listId} className="mt-5 space-y-4">
          {prefersSavedData() && <p className="text-sm leading-5 text-ink-muted">{copy.dataSaverNote}</p>}

          {list.status === "loading" && (
            <p role="status" className="text-sm text-ink-muted">
              {copy.loadingList}
            </p>
          )}

          {list.status === "error" && (
            <div className="space-y-3">
              <p role="alert" className="text-sm leading-5 text-ink">
                {online ? copy.listFailed : copy.needsConnection}
              </p>
              <Button variant="secondary" className="min-h-[44px]" onClick={loadList} disabled={!online}>
                {copy.retry}
              </Button>
            </div>
          )}

          {list.status === "ready" && places.length === 0 && <p className="text-sm text-ink-muted">{copy.listEmpty}</p>}

          {list.status === "ready" && places.length > 0 && (
            <>
              {selectable.length > 0 && (
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="secondary" className="min-h-[44px]" onClick={toggleAll} disabled={busy}>
                    {allChosen ? copy.clearSelection : copy.selectAll}
                  </Button>
                  <Button variant="primary" onClick={startSave} disabled={chosen.length === 0 || busy || !online}>
                    <DownloadIcon className="shrink-0" />
                    <span>{copy.saveSelected(chosen.length)}</span>
                  </Button>
                </div>
              )}

              {busy && (
                <div className="space-y-2">
                  <p role="status" className="text-sm font-medium text-ink tabular-nums">
                    {copy.savingMany(doneInBatch, batch.length)}
                  </p>
                  <DownloadProgress fraction={overall} label={copy.progressLabel} />
                  <Button variant="secondary" className="min-h-[44px]" onClick={cancel}>
                    {copy.cancel}
                  </Button>
                </div>
              )}

              <ul aria-label={copy.listLabel} className="space-y-3">
                {places.map((entry) => {
                  const key = placeKey(entry.locale, entry.slug);
                  const isSaved = savedKeys.has(key);
                  const job = jobs[key];
                  const meta = entry.audio
                    ? copy.audioMeta(formatAudioTime(durationMsToSeconds(entry.audio.durationMs) ?? 0))
                    : copy.textOnly;
                  const text = (
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-medium leading-6 text-ink">{entry.title}</span>
                      <span className="block text-sm leading-5 text-ink-muted">{meta}</span>
                    </span>
                  );

                  return (
                    <li key={key} className="rounded-[6px] border border-border bg-bg px-3 py-2">
                      {isSaved ? (
                        <div className="space-y-2">
                          <div className="flex min-h-[44px] items-center gap-3">
                            <CheckIcon className="shrink-0 text-secondary" />
                            {text}
                          </div>
                          <div className="flex items-center justify-between gap-3 pb-1">
                            <span className="text-sm font-medium text-secondary">{copy.saved}</span>
                            <Button
                              variant="secondary"
                              className="min-h-[44px]"
                              aria-label={copy.removeLabel(entry.title)}
                              onClick={() => void removePlace(entry.locale, entry.slug)}
                            >
                              {copy.remove}
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <label className="flex min-h-[44px] cursor-pointer items-center gap-3">
                          <input
                            type="checkbox"
                            className="h-5 w-5 shrink-0 accent-primary"
                            checked={selected.has(key)}
                            disabled={busy}
                            onChange={() => toggleOne(key)}
                          />
                          {text}
                        </label>
                      )}

                      {job?.status === "saving" && (
                        <div className="space-y-1 pb-1 pt-2">
                          <p className="text-sm tabular-nums text-ink-muted" aria-hidden="true">
                            {copy.saving(toPercent(job.fraction))}
                          </p>
                          <DownloadProgress fraction={job.fraction} label={`${entry.title}: ${copy.progressLabel}`} />
                        </div>
                      )}
                      {job?.status === "error" && (
                        <p role="alert" className="pb-1 pt-2 text-sm leading-5 text-ink">
                          {copy.errors[job.code]}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {saved !== null && saved.length > 0 && (
            <p className="text-sm leading-5 text-ink-muted">{copy.savedCount(saved.length, formatBytes(savedBytes, locale))}</p>
          )}
          {storage && storage.usage !== null && (
            <p className="text-sm leading-5 text-ink-muted">
              {copy.storageLine(formatBytes(storage.usage, locale), free === null ? null : formatBytes(free, locale))}
              {persisted ? ` ${copy.persistedNote}` : ""}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
