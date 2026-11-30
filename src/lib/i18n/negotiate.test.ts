import { describe, expect, test } from "vitest";
import { findAcceptedLocale, matchLocale, pickLocale } from "./negotiate";

describe("pickLocale", () => {
  test("Turkish Accept-Language gives tr", () => {
    expect(pickLocale({ acceptLanguage: "tr-TR,tr;q=0.9,en;q=0.8" })).toBe("tr");
  });

  test("English Accept-Language gives en", () => {
    expect(pickLocale({ acceptLanguage: "en-US,en;q=0.9" })).toBe("en");
  });

  test("q-values decide, not order", () => {
    expect(pickLocale({ acceptLanguage: "tr;q=0.3, en;q=0.9" })).toBe("en");
  });

  test("the cookie wins over Accept-Language", () => {
    expect(pickLocale({ cookie: "en", acceptLanguage: "tr-TR,tr;q=0.9" })).toBe("en");
    expect(pickLocale({ cookie: "tr", acceptLanguage: "en-US" })).toBe("tr");
  });

  test("an invalid cookie is ignored", () => {
    expect(pickLocale({ cookie: "xx", acceptLanguage: "en-US" })).toBe("en");
    expect(pickLocale({ cookie: "", acceptLanguage: "en-US" })).toBe("en");
  });

  test("unknown languages fall back to tr", () => {
    expect(pickLocale({ acceptLanguage: "de-DE,fr;q=0.8" })).toBe("tr");
    expect(pickLocale({ acceptLanguage: "*" })).toBe("tr");
  });

  test("missing or empty headers fall back to tr", () => {
    expect(pickLocale({})).toBe("tr");
    expect(pickLocale({ acceptLanguage: null })).toBe("tr");
    expect(pickLocale({ acceptLanguage: "" })).toBe("tr");
  });

  test("a cookie for a locale that is not available is skipped", () => {
    expect(pickLocale({ cookie: "en", acceptLanguage: "en", available: ["tr"] })).toBe("tr");
  });

  test("an English visitor gets the only published locale", () => {
    expect(pickLocale({ acceptLanguage: "en-US", available: ["tr"] })).toBe("tr");
  });

  test("falls back to the first available locale when tr is not available", () => {
    expect(pickLocale({ acceptLanguage: "de", available: ["en"] })).toBe("en");
  });

  test("returns null when nothing is available", () => {
    expect(pickLocale({ cookie: "tr", acceptLanguage: "tr", available: [] })).toBeNull();
  });
});

describe("matchLocale / findAcceptedLocale", () => {
  test("selects the highest-ranked supported language with a regional tag", () => {
    expect(matchLocale("de-DE, tr;q=0.4, en-GB;q=0.9")).toBe("en");
  });

  test("q=0 means not acceptable", () => {
    expect(findAcceptedLocale("en;q=0, tr;q=0.1")).toBe("tr");
    expect(findAcceptedLocale("en;q=0")).toBeNull();
  });
});
