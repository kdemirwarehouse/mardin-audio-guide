// Numbers shown by the "save offline" screens (T18). Pure, so the wording of sizes and percentages is tested once.

const UNITS = ["B", "KB", "MB", "GB"] as const;

/** `1_500_000` -> `"1,4 MB"` (tr) / `"1.4 MB"` (en). Binary steps (1 MB = 1024 KB), as the browser reports storage. */
export function formatBytes(bytes: number, locale: string): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return `0 ${UNITS[0]}`;
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < UNITS.length - 1) {
    value /= 1024;
    unit += 1;
  }
  // Bytes and kilobytes are whole numbers; megabytes and up keep one decimal when it matters.
  const digits = unit >= 2 && value < 10 ? 1 : 0;
  return `${new Intl.NumberFormat(locale, { maximumFractionDigits: digits, minimumFractionDigits: 0 }).format(value)} ${UNITS[unit]}`;
}

/** 0..1 -> a whole percent 0..100; NaN and out-of-range values are clamped. */
export function toPercent(fraction: number): number {
  if (!Number.isFinite(fraction)) return 0;
  return Math.round(Math.min(1, Math.max(0, fraction)) * 100);
}

/**
 * The percent a screen reader hears: only every 25 %. A live region that speaks on every single percent makes the
 * whole page unusable for the time of a download.
 */
export function announcedPercent(percent: number): number {
  return Math.min(100, Math.floor(Math.max(0, percent) / 25) * 25);
}

/** Overall progress of `done` finished places out of `total`, plus the running place's own fraction. */
export function overallFraction(done: number, total: number, currentFraction: number): number {
  if (total <= 0) return 0;
  return Math.min(1, (done + Math.min(1, Math.max(0, currentFraction))) / total);
}

/** Free space the browser still allows, never negative; null when it does not report both numbers. */
export function freeBytes(usage: number | null, quota: number | null): number | null {
  if (usage === null || quota === null) return null;
  return Math.max(0, quota - usage);
}
