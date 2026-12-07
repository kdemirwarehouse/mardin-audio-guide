import { describe, expect, it } from "vitest";
import { announcedPercent, formatBytes, freeBytes, overallFraction, toPercent } from "./format";

describe("formatBytes", () => {
  it("uses whole bytes and kilobytes", () => {
    expect(formatBytes(0, "en")).toBe("0 B");
    expect(formatBytes(512, "en")).toBe("512 B");
    expect(formatBytes(2048, "en")).toBe("2 KB");
    expect(formatBytes(1536, "en")).toBe("2 KB");
  });

  it("keeps one decimal for small megabyte values and follows the locale's separator", () => {
    expect(formatBytes(1.5 * 1024 * 1024, "en")).toBe("1.5 MB");
    expect(formatBytes(1.5 * 1024 * 1024, "tr")).toBe("1,5 MB");
    expect(formatBytes(12.4 * 1024 * 1024, "en")).toBe("12 MB");
  });

  it("goes up to gigabytes and no further", () => {
    expect(formatBytes(3 * 1024 ** 3, "en")).toBe("3 GB");
    expect(formatBytes(2048 * 1024 ** 3, "en")).toBe("2,048 GB");
  });

  it("treats bad input as zero", () => {
    expect(formatBytes(-5, "en")).toBe("0 B");
    expect(formatBytes(Number.NaN, "en")).toBe("0 B");
    expect(formatBytes(Number.POSITIVE_INFINITY, "en")).toBe("0 B");
  });
});

describe("toPercent", () => {
  it("rounds and clamps", () => {
    expect(toPercent(0)).toBe(0);
    expect(toPercent(0.456)).toBe(46);
    expect(toPercent(1)).toBe(100);
    expect(toPercent(1.7)).toBe(100);
    expect(toPercent(-1)).toBe(0);
    expect(toPercent(Number.NaN)).toBe(0);
  });
});

describe("announcedPercent", () => {
  it("only changes every quarter", () => {
    expect([0, 10, 24, 25, 49, 50, 74, 75, 99, 100].map(announcedPercent)).toEqual([0, 0, 0, 25, 25, 50, 50, 75, 75, 100]);
  });
});

describe("overallFraction", () => {
  it("adds the running place's progress to the finished ones", () => {
    expect(overallFraction(0, 4, 0.5)).toBeCloseTo(0.125);
    expect(overallFraction(2, 4, 0)).toBeCloseTo(0.5);
    expect(overallFraction(3, 4, 1)).toBe(1);
  });

  it("is 0 for nothing to do and never above 1", () => {
    expect(overallFraction(0, 0, 0.5)).toBe(0);
    expect(overallFraction(5, 4, 1)).toBe(1);
  });
});

describe("freeBytes", () => {
  it("is quota minus usage, never negative", () => {
    expect(freeBytes(100, 1000)).toBe(900);
    expect(freeBytes(2000, 1000)).toBe(0);
  });

  it("is null when the browser does not report it", () => {
    expect(freeBytes(null, 1000)).toBeNull();
    expect(freeBytes(100, null)).toBeNull();
  });
});
