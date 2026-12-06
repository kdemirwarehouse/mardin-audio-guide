import { describe, expect, it } from "vitest";
import {
  calculateProgressPercent,
  calculateRelativeSeek,
  clampAudioTime,
  isNearEnd,
} from "./seek";

describe("clampAudioTime", () => {
  it("clamps negative and NaN values to 0", () => {
    expect(clampAudioTime(-5, 120)).toBe(0);
    expect(clampAudioTime(Number.NaN, 120)).toBe(0);
  });

  it("clamps values above duration to duration", () => {
    expect(clampAudioTime(150, 120)).toBe(120);
    expect(clampAudioTime(45, 120)).toBe(45);
  });

  it("keeps finite positive values when duration is unknown", () => {
    expect(clampAudioTime(32, 0)).toBe(32);
    expect(clampAudioTime(32, Number.NaN)).toBe(32);
  });
});

describe("calculateRelativeSeek", () => {
  it("seeks forward and backward within track bounds", () => {
    expect(calculateRelativeSeek(30, 5, 100)).toBe(35);
    expect(calculateRelativeSeek(30, -5, 100)).toBe(25);
    expect(calculateRelativeSeek(3, -5, 100)).toBe(0);
    expect(calculateRelativeSeek(98, 5, 100)).toBe(100);
  });
});

describe("calculateProgressPercent", () => {
  it("computes bounded percentage", () => {
    expect(calculateProgressPercent(0, 100)).toBe(0);
    expect(calculateProgressPercent(50, 100)).toBe(50);
    expect(calculateProgressPercent(120, 100)).toBe(100);
    expect(calculateProgressPercent(10, 0)).toBe(0);
  });
});

describe("isNearEnd", () => {
  it("detects positions within the completion threshold", () => {
    expect(isNearEnd(119, 120, 1.5)).toBe(true);
    expect(isNearEnd(120, 120, 1.5)).toBe(true);
    expect(isNearEnd(115, 120, 1.5)).toBe(false);
    expect(isNearEnd(10, 0, 1.5)).toBe(false);
  });
});
