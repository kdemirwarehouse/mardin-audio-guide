import { AUDIO_STORAGE_PREFIX, END_COMPLETION_THRESHOLD_SECONDS } from "./constants";
import { isNearEnd } from "./seek";
import type { AudioStorageKeyParts, SavedAudioPosition } from "./types";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Builds a deterministic localStorage key scoped per place slug and locale.
 */
export function buildAudioStorageKey({ placeSlug, locale }: AudioStorageKeyParts): string {
  const normalizedSlug = placeSlug.trim().toLowerCase();
  return `${AUDIO_STORAGE_PREFIX}:${normalizedSlug}:${locale}`;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window === "undefined") {
      return null;
    }
    return window.localStorage ?? null;
  } catch {
    return null;
  }
}

/**
 * Safely reads the saved playback position (seconds) for a place + locale.
 * Returns `null` when storage is disabled, throws, or contains invalid data.
 */
export function loadSavedAudioPosition(
  parts: AudioStorageKeyParts,
  storage?: StorageLike | null,
): number | null {
  if (!parts.placeSlug.trim()) {
    return null;
  }

  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return null;
  }

  try {
    const raw = target.getItem(buildAudioStorageKey(parts));
    if (!raw) {
      return null;
    }

    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "number" && Number.isFinite(parsed) && parsed > 0) {
      return parsed;
    }

    if (parsed && typeof parsed === "object" && "time" in parsed) {
      const candidate = (parsed as Partial<SavedAudioPosition>).time;
      if (typeof candidate === "number" && Number.isFinite(candidate) && candidate > 0) {
        return candidate;
      }
    }

    return null;
  } catch {
    return null;
  }
}

/**
 * Safely saves playback position for a place + locale.
 * Clears the stored position when at 0 or within completion threshold of the end.
 */
export function saveAudioPosition(
  parts: AudioStorageKeyParts,
  timeSeconds: number,
  durationSeconds = 0,
  storage?: StorageLike | null,
): boolean {
  if (!parts.placeSlug.trim()) {
    return false;
  }

  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return false;
  }

  const key = buildAudioStorageKey(parts);

  try {
    if (
      !Number.isFinite(timeSeconds) ||
      timeSeconds <= 0 ||
      isNearEnd(timeSeconds, durationSeconds, END_COMPLETION_THRESHOLD_SECONDS)
    ) {
      target.removeItem(key);
      return true;
    }

    const payload: SavedAudioPosition = {
      time: Math.round(timeSeconds * 10) / 10,
      updatedAt: Date.now(),
    };
    target.setItem(key, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

/**
 * Safely removes any stored playback position for a place + locale.
 */
export function clearSavedAudioPosition(
  parts: AudioStorageKeyParts,
  storage?: StorageLike | null,
): boolean {
  if (!parts.placeSlug.trim()) {
    return false;
  }

  const target = storage === undefined ? getDefaultStorage() : storage;
  if (!target) {
    return false;
  }

  try {
    target.removeItem(buildAudioStorageKey(parts));
    return true;
  } catch {
    return false;
  }
}
