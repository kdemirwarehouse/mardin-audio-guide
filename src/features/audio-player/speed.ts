import { DEFAULT_PLAYBACK_SPEED, DEFAULT_PLAYBACK_SPEEDS } from "./constants";

/**
 * Returns a sanitized non-empty list of valid playback speeds.
 */
export function normalizeSpeeds(speeds?: readonly number[]): readonly number[] {
  if (!speeds || speeds.length === 0) {
    return DEFAULT_PLAYBACK_SPEEDS;
  }
  const valid = speeds.filter((speed) => Number.isFinite(speed) && speed > 0);
  return valid.length > 0 ? valid : DEFAULT_PLAYBACK_SPEEDS;
}

/**
 * Cycles to the next playback speed in the ordered list (default: 1 -> 1.25 -> 1.5 -> 0.75 -> 1).
 */
export function getNextPlaybackSpeed(
  currentSpeed: number,
  speeds: readonly number[] = DEFAULT_PLAYBACK_SPEEDS,
): number {
  const list = normalizeSpeeds(speeds);
  const currentIndex = list.findIndex((speed) => Math.abs(speed - currentSpeed) < 0.001);
  if (currentIndex === -1) {
    return list[0] ?? DEFAULT_PLAYBACK_SPEED;
  }
  return list[(currentIndex + 1) % list.length] ?? DEFAULT_PLAYBACK_SPEED;
}

/**
 * Resolves a starting playback speed that belongs to the allowed list.
 */
export function resolveInitialSpeed(
  preferredSpeed: number | undefined,
  speeds: readonly number[] = DEFAULT_PLAYBACK_SPEEDS,
): number {
  const list = normalizeSpeeds(speeds);
  if (typeof preferredSpeed === "number" && Number.isFinite(preferredSpeed)) {
    const match = list.find((speed) => Math.abs(speed - preferredSpeed) < 0.001);
    if (match !== undefined) {
      return match;
    }
  }
  return list.includes(DEFAULT_PLAYBACK_SPEED) ? DEFAULT_PLAYBACK_SPEED : list[0];
}
