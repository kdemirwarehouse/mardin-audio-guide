import { describe, expect, it } from "vitest";
import {
  buildAudioStorageKey,
  clearSavedAudioPosition,
  loadSavedAudioPosition,
  saveAudioPosition,
  type StorageLike,
} from "./storage";

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => {
      map.set(key, value);
    },
    removeItem: (key) => {
      map.delete(key);
    },
  };
}

function createThrowingStorage(): StorageLike {
  return {
    getItem: () => {
      throw new Error("SecurityError: storage blocked");
    },
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
    removeItem: () => {
      throw new Error("SecurityError: storage blocked");
    },
  };
}

describe("audio position storage", () => {
  it("scopes keys per place slug and locale", () => {
    expect(buildAudioStorageKey({ placeSlug: "kasimiye-medresesi", locale: "tr" })).toBe(
      "mag:audio-pos:v1:kasimiye-medresesi:tr",
    );
    expect(buildAudioStorageKey({ placeSlug: "kasimiye-medresesi", locale: "en" })).toBe(
      "mag:audio-pos:v1:kasimiye-medresesi:en",
    );
  });

  it("saves and restores independent positions per place and locale", () => {
    const storage = createMemoryStorage();

    saveAudioPosition({ placeSlug: "ornek-yapi", locale: "tr" }, 42.34, 180, storage);
    saveAudioPosition({ placeSlug: "ornek-yapi", locale: "en" }, 19.8, 180, storage);

    expect(loadSavedAudioPosition({ placeSlug: "ornek-yapi", locale: "tr" }, storage)).toBe(42.3);
    expect(loadSavedAudioPosition({ placeSlug: "ornek-yapi", locale: "en" }, storage)).toBe(19.8);
  });

  it("clears stored position when at 0 or near the end", () => {
    const storage = createMemoryStorage();
    const parts = { placeSlug: "ornek-yapi", locale: "tr" as const };

    saveAudioPosition(parts, 55, 120, storage);
    expect(loadSavedAudioPosition(parts, storage)).toBe(55);

    saveAudioPosition(parts, 119.2, 120, storage);
    expect(loadSavedAudioPosition(parts, storage)).toBeNull();
  });

  it("returns null or false gracefully when storage throws or is unavailable", () => {
    const broken = createThrowingStorage();
    const parts = { placeSlug: "ornek-yapi", locale: "en" as const };

    expect(saveAudioPosition(parts, 30, 120, broken)).toBe(false);
    expect(loadSavedAudioPosition(parts, broken)).toBeNull();
    expect(clearSavedAudioPosition(parts, broken)).toBe(false);
    expect(loadSavedAudioPosition(parts, null)).toBeNull();
  });

  it("ignores corrupt or non-positive stored JSON payloads", () => {
    const storage = createMemoryStorage();
    const parts = { placeSlug: "ornek-yapi", locale: "tr" as const };
    const key = buildAudioStorageKey(parts);

    storage.setItem(key, "{invalid-json");
    expect(loadSavedAudioPosition(parts, storage)).toBeNull();

    storage.setItem(key, JSON.stringify({ time: -5 }));
    expect(loadSavedAudioPosition(parts, storage)).toBeNull();
  });
});
