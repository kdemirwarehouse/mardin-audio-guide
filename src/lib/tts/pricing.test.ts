import { describe, expect, test } from "vitest";
import { estimateTtsCostUsd, ttsPricing } from "./pricing";

describe("ttsPricing", () => {
  test("reads the price from the setting; a comma decimal works", () => {
    expect(ttsPricing({ TTS_PRICE_PER_1K_CHARS_USD: "0.05" }).usdPer1000Chars).toBe(0.05);
    expect(ttsPricing({ TTS_PRICE_PER_1K_CHARS_USD: " 0,2 " }).usdPer1000Chars).toBe(0.2);
  });
  test.each(["", "abc", "0", "-1", "Infinity"])("%j means no price", (value) => {
    expect(ttsPricing({ TTS_PRICE_PER_1K_CHARS_USD: value }).usdPer1000Chars).toBeNull();
  });
  test("no setting, no price (nothing is hard-coded)", () => {
    expect(ttsPricing({}).usdPer1000Chars).toBeNull();
  });
});

describe("estimateTtsCostUsd", () => {
  test("characters / 1000 x the unit price", () => {
    expect(estimateTtsCostUsd(12_500, { usdPer1000Chars: 0.04 })).toBeCloseTo(0.5);
    expect(estimateTtsCostUsd(0, { usdPer1000Chars: 0.04 })).toBe(0);
  });
  test("null without a price, zero for the free mock", () => {
    expect(estimateTtsCostUsd(5000, { usdPer1000Chars: null })).toBeNull();
    expect(estimateTtsCostUsd(5000, { usdPer1000Chars: null }, true)).toBe(0);
  });
});
