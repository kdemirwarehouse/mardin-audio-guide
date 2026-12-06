/**
 * Clamps a target playback time in seconds within `[0, duration]`.
 * When duration is unknown or non-positive, clamps to `[0, Infinity)` (finite check).
 */
export function clampAudioTime(seconds: number, duration: number): number {
  if (!Number.isFinite(seconds) || seconds <= 0) {
    return 0;
  }
  if (!Number.isFinite(duration) || duration <= 0) {
    return seconds;
  }
  return Math.min(seconds, duration);
}

/**
 * Calculates clamped seek destination after applying a relative delta (e.g. -5s or +5s).
 */
export function calculateRelativeSeek(
  currentTime: number,
  deltaSeconds: number,
  duration: number,
): number {
  const base = Number.isFinite(currentTime) && currentTime > 0 ? currentTime : 0;
  const delta = Number.isFinite(deltaSeconds) ? deltaSeconds : 0;
  return clampAudioTime(base + delta, duration);
}

/**
 * Calculates clamped progress percentage in `[0, 100]` for scrubber visuals.
 */
export function calculateProgressPercent(currentTime: number, duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) {
    return 0;
  }
  if (!Number.isFinite(currentTime) || currentTime <= 0) {
    return 0;
  }
  return Math.min(100, Math.max(0, (currentTime / duration) * 100));
}

/**
 * Returns true when `currentTime` is close enough to the end to treat the track as finished.
 */
export function isNearEnd(
  currentTime: number,
  duration: number,
  thresholdSeconds: number,
): boolean {
  if (!Number.isFinite(duration) || duration <= 0) {
    return false;
  }
  if (!Number.isFinite(currentTime) || currentTime <= 0) {
    return false;
  }
  return duration - currentTime <= Math.max(0, thresholdSeconds);
}
