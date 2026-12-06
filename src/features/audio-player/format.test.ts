import { describe, expect, it } from "vitest";
import { durationMsToSeconds, formatAudioTime, formatPlaybackRate } from "./format";

describe("formatAudioTime", () => {
  it("formats zero and invalid values as 00:00", () => {
    expect(formatAudioTime(0)).toBe("00:00");
    expect(formatAudioTime(-12)).toBe("00:00");
    expect(formatAudioTime(Number.NaN)).toBe("00:00");
    expect(formatAudioTime(Number.POSITIVE_INFINITY)).toBe("00:00");
  });

  it("formats seconds and minutes with leading zeros", () => {
    expect(formatAudioTime(5)).toBe("00:05");
    expect(formatAudioTime(84)).toBe("01:24");
    expect(formatAudioTime(240.9)).toBe("04:00");
  });

  it("switches to H:MM:SS for durations of an hour or more", () => {
    expect(formatAudioTime(3600)).toBe("1:00:00");
    expect(formatAudioTime(3665)).toBe("1:01:05");
  });
});

describe("durationMsToSeconds", () => {
  it("converts positive millisecond values and rejects invalid input", () => {
    expect(durationMsToSeconds(240_000)).toBe(240);
    expect(durationMsToSeconds(1_500)).toBe(1.5);
    expect(durationMsToSeconds(0)).toBe(0);
    expect(durationMsToSeconds(-100)).toBe(0);
    expect(durationMsToSeconds(null)).toBe(0);
    expect(durationMsToSeconds(undefined)).toBe(0);
  });
});

describe("formatPlaybackRate", () => {
  it("formats valid playback rates and falls back to 1x", () => {
    expect(formatPlaybackRate(1)).toBe("1x");
    expect(formatPlaybackRate(1.25)).toBe("1.25x");
    expect(formatPlaybackRate(1.5)).toBe("1.5x");
    expect(formatPlaybackRate(0.75)).toBe("0.75x");
    expect(formatPlaybackRate(0)).toBe("1x");
    expect(formatPlaybackRate(Number.NaN)).toBe("1x");
  });
});
