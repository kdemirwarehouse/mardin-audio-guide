/** Ordered playback speed cycle: 1x -> 1.25x -> 1.5x -> 0.75x -> 1x. */
export const DEFAULT_PLAYBACK_SPEEDS = [1, 1.25, 1.5, 0.75] as const;

export const DEFAULT_PLAYBACK_SPEED = 1;

/** Standard keyboard ArrowLeft / ArrowRight seek step in seconds. */
export const SEEK_STEP_SECONDS = 5;

/** Larger keyboard seek step (PageUp / PageDown or Shift+Arrow) in seconds. */
export const LARGE_SEEK_STEP_SECONDS = 15;

/** Prefix for per-place, per-locale playback position keys in localStorage. */
export const AUDIO_STORAGE_PREFIX = "mag:audio-pos:v1";

/** Minimum interval between throttled position writes during active playback (ms). */
export const POSITION_SAVE_INTERVAL_MS = 2000;

/**
 * Remaining seconds threshold under which a track is considered finished
 * so the next playback starts cleanly from 00:00.
 */
export const END_COMPLETION_THRESHOLD_SECONDS = 1.5;
