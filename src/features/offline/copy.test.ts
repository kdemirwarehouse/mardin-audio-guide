import { describe, expect, it } from "vitest";
import { locales } from "@/lib/i18n/config";
import { getOfflineCopy } from "./copy";

describe("offline copy", () => {
  it("has every text in every language, with the same shape", () => {
    const shape = (value: unknown): unknown =>
      typeof value === "object" && value !== null
        ? Object.fromEntries(Object.entries(value).map(([key, inner]) => [key, shape(inner)]))
        : typeof value;
    const [first, ...rest] = locales.map((locale) => shape(getOfflineCopy(locale)));
    for (const other of rest) expect(other).toEqual(first);
  });

  it("writes percentages and counts in the visitor's way", () => {
    expect(getOfflineCopy("tr").saving(42)).toBe("İndiriliyor… %42");
    expect(getOfflineCopy("en").saving(42)).toBe("Downloading… 42%");
    expect(getOfflineCopy("tr").savingMany(2, 5)).toContain("5");
    expect(getOfflineCopy("en").saveSelected(3)).toContain("3");
  });

  it("never leaves a text empty", () => {
    for (const locale of locales) {
      const copy = getOfflineCopy(locale);
      for (const [key, value] of Object.entries(copy)) {
        if (typeof value === "string") expect(value.trim(), key).not.toBe("");
      }
      for (const [code, text] of Object.entries(copy.errors)) expect(text.trim(), code).not.toBe("");
    }
  });
});
