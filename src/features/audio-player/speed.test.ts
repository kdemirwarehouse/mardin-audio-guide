import { describe, expect, it } from "vitest";
import { DEFAULT_PLAYBACK_SPEEDS } from "./constants";
import { getNextPlaybackSpeed, normalizeSpeeds, resolveInitialSpeed } from "./speed";

describe("normalizeSpeeds", () => {
  it("falls back to default speeds when empty or invalid", () => {
    expect(normalizeSpeeds()).toEqual(DEFAULT_PLAYBACK_SPEEDS);
    expect(normalizeSpeeds([])).toEqual(DEFAULT_PLAYBACK_SPEEDS);
    expect(normalizeSpeeds([0, -1, Number.NaN])).toEqual(DEFAULT_PLAYBACK_SPEEDS);
  });

  it("filters out invalid speed entries", () => {
    expect(normalizeSpeeds([1, 0, 1.5, -0.5])).toEqual([1, 1.5]);
  });
});

describe("getNextPlaybackSpeed", () => {
  it("cycles through 1 -> 1.25 -> 1.5 -> 0.75 -> 1", () => {
    expect(getNextPlaybackSpeed(1)).toBe(1.25);
    expect(getNextPlaybackSpeed(1.25)).toBe(1.5);
    expect(getNextPlaybackSpeed(1.5)).toBe(0.75);
    expect(getNextPlaybackSpeed(0.75)).toBe(1);
  });

  it("recovers to first speed when current value is unknown", () => {
    expect(getNextPlaybackSpeed(2)).toBe(1);
    expect(getNextPlaybackSpeed(Number.NaN)).toBe(1);
  });
});

describe("resolveInitialSpeed", () => {
  it("prefers matching valid speed or defaults to 1", () => {
    expect(resolveInitialSpeed(1.25)).toBe(1.25);
    expect(resolveInitialSpeed(2)).toBe(1);
    expect(resolveInitialSpeed(undefined)).toBe(1);
    expect(resolveInitialSpeed(undefined, [1.25, 1.5])).toBe(1.25);
  });
});
