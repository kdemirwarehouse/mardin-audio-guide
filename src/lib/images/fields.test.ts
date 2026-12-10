import { describe, expect, test } from "vitest";
import { ALT_MAX, CREDIT_MAX, cleanAltText, cleanCredit, cleanSourceUrl } from "./fields";
import { ImageError } from "./types";

describe("cover photo fields", () => {
  test("alt text and credit are required, trimmed and single-line", () => {
    expect(cleanAltText("  Taş  cephe\n ve kemer ")).toBe("Taş cephe ve kemer");
    expect(cleanCredit(" Foto: A. B.,\tCC BY-SA 4.0 ")).toBe("Foto: A. B., CC BY-SA 4.0");
    for (const empty of ["", "   ", null, undefined]) {
      expect(() => cleanAltText(empty)).toThrow(ImageError);
      expect(() => cleanCredit(empty)).toThrow(/zorunlu/);
    }
  });

  test("length limits", () => {
    expect(() => cleanAltText("a".repeat(ALT_MAX + 1))).toThrow(/en fazla/);
    expect(cleanAltText("a".repeat(ALT_MAX))).toHaveLength(ALT_MAX);
    expect(() => cleanCredit("a".repeat(CREDIT_MAX + 1))).toThrow(/en fazla/);
  });

  test("source URL: empty is null, https is kept, everything else is refused", () => {
    expect(cleanSourceUrl("")).toBeNull();
    expect(cleanSourceUrl(undefined)).toBeNull();
    expect(cleanSourceUrl(" https://commons.wikimedia.org/wiki/File:X.jpg ")).toBe("https://commons.wikimedia.org/wiki/File:X.jpg");
    for (const bad of ["http://a.example/x", "javascript:alert(1)", "data:text/html,x", "not a url", "https://u:p@a.example/", "//a.example"]) {
      expect(() => cleanSourceUrl(bad)).toThrow(ImageError);
    }
  });
});
