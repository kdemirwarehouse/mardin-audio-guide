// Keeping saved places honest (T18, ADR-022 §7): which saved places to re-download, which to delete from the device,
// which cache entries to evict. Pure functions; the worker and the page do the actual cache work.
import type { ManifestEntry, SavedRecord } from "./config";

export interface RefreshPlan {
  /** Saved, still published, but the server's version differs: download again (new audio first, then delete the old). */
  update: ManifestEntry[];
  /** Saved, but no longer published: remove from the device (AGENTS.md §8, text that was withdrawn must not linger). */
  remove: SavedRecord[];
  /** Saved and still current. */
  keep: SavedRecord[];
}

export function placeKey(locale: string, slug: string): string {
  return `${locale}/${slug}`;
}

/**
 * Compares what the device saved with what the server publishes now.
 *
 * Safety net: an EMPTY manifest never removes anything. `getPublishedPlaces` returns `[]` when the database is missing
 * or down, and a visitor must not lose a saved route (their offline guide, maybe in the middle of a trip) because of a
 * server hiccup. A genuine "everything was unpublished" is rare and is cleaned up as soon as one place is published.
 */
export function planRefresh(saved: readonly SavedRecord[], manifest: readonly ManifestEntry[]): RefreshPlan {
  const current = new Map(manifest.map((entry) => [placeKey(entry.locale, entry.slug), entry]));
  const plan: RefreshPlan = { update: [], remove: [], keep: [] };

  for (const record of saved) {
    const entry = current.get(placeKey(record.locale, record.slug));
    if (!entry) {
      if (manifest.length === 0) plan.keep.push(record);
      else plan.remove.push(record);
    } else if (entry.version !== record.version) {
      plan.update.push(entry);
    } else {
      plan.keep.push(record);
    }
  }
  return plan;
}

export interface StampedEntry {
  key: string;
  /** When it was stored or last used (ms since epoch). */
  at: number;
}

/** Keys to delete so that at most `max` remain: the oldest first. Ties keep a stable order (by key). */
export function entriesToEvict(entries: readonly StampedEntry[], max: number): string[] {
  const excess = entries.length - Math.max(0, max);
  if (excess <= 0) return [];
  return [...entries]
    .sort((a, b) => a.at - b.at || a.key.localeCompare(b.key))
    .slice(0, excess)
    .map((entry) => entry.key);
}

/** True when a refresh has never run, or the last one is at least `interval` old. A clock that went backwards counts as due. */
export function isRefreshDue(lastRun: number | null | undefined, now: number, interval: number): boolean {
  if (lastRun === null || lastRun === undefined || !Number.isFinite(lastRun)) return true;
  if (lastRun > now) return true;
  return now - lastRun >= interval;
}
