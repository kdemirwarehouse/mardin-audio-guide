/**
 * Formats seconds as `MM:SS` (or `H:MM:SS` when >= 1 hour) for tabular display.
 * Handles NaN, Infinity, and negative values safely by clamping to 00:00.
 */
export function formatAudioTime(totalSeconds: number): string {
  if (!Number.isFinite(totalSeconds) || totalSeconds <= 0) {
    return "00:00";
  }

  const whole = Math.floor(totalSeconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor((whole % 3600) / 60);
  const seconds = whole % 60;

  const paddedSeconds = String(seconds).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
  }

  return `${String(minutes).padStart(2, "0")}:${paddedSeconds}`;
}

/**
 * Converts an optional DTO duration in milliseconds to a non-negative seconds value.
 */
export function durationMsToSeconds(durationMs: number | null | undefined): number {
  if (typeof durationMs !== "number" || !Number.isFinite(durationMs) || durationMs <= 0) {
    return 0;
  }
  return durationMs / 1000;
}

/**
 * Formats playback rate labels consistently (e.g. `1x`, `1.25x`, `1.5x`, `0.75x`).
 */
export function formatPlaybackRate(rate: number): string {
  if (!Number.isFinite(rate) || rate <= 0) {
    return "1x";
  }
  const normalized = Number(rate.toFixed(2));
  return `${normalized}x`;
}
