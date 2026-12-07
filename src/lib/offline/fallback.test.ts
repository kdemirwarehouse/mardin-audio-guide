import { describe, expect, it } from "vitest";
import { fallbackPaths, localeOrder } from "./fallback";

describe("localeOrder", () => {
  it("puts the visitor's choice first and the rest after", () => {
    expect(localeOrder({ languages: ["en-US", "en"] })).toEqual(["en", "tr"]);
    expect(localeOrder({ languages: ["tr-TR"] })).toEqual(["tr", "en"]);
  });

  it("the cookie wins over the browser languages", () => {
    expect(localeOrder({ cookie: "tr", languages: ["en-US"] })).toEqual(["tr", "en"]);
    expect(localeOrder({ cookie: "en", languages: ["tr-TR"] })).toEqual(["en", "tr"]);
  });

  it("ignores an unknown cookie and unsupported languages, defaulting to tr", () => {
    expect(localeOrder({ cookie: "xx", languages: ["de-DE", "fr"] })).toEqual(["tr", "en"]);
    expect(localeOrder({})).toEqual(["tr", "en"]);
  });

  it("respects the order of several languages", () => {
    expect(localeOrder({ languages: ["de", "en-GB", "tr"] })).toEqual(["en", "tr"]);
  });
});

describe("fallbackPaths", () => {
  const origin = "https://mardin.example";

  it("a page tries itself, then its own locale's offline page, never another language", () => {
    expect(fallbackPaths({ kind: "page", locale: "en" }, `${origin}/en/places/x/?a=1`, { languages: ["tr"] })).toEqual([
      "/en/places/x",
      "/en/offline",
    ]);
  });

  it("the offline page itself is not listed twice", () => {
    expect(fallbackPaths({ kind: "page", locale: "tr" }, `${origin}/tr/offline`, {})).toEqual(["/tr/offline"]);
  });

  it("the home page falls back to its offline page", () => {
    expect(fallbackPaths({ kind: "page", locale: "tr" }, `${origin}/tr`, {})).toEqual(["/tr", "/tr/offline"]);
  });

  it("a QR link opens the place in the visitor's language first", () => {
    expect(fallbackPaths({ kind: "qr", slug: "ulu-camii" }, `${origin}/p/ulu-camii`, { languages: ["en-US"] })).toEqual([
      "/en/places/ulu-camii",
      "/tr/places/ulu-camii",
      "/en/offline",
    ]);
  });

  it("a QR link uses the language cookie when there is one", () => {
    expect(fallbackPaths({ kind: "qr", slug: "ulu-camii" }, `${origin}/p/ulu-camii`, { cookie: "tr", languages: ["en"] })).toEqual([
      "/tr/places/ulu-camii",
      "/en/places/ulu-camii",
      "/tr/offline",
    ]);
  });

  it("any other page of the site shows the saved home, then the offline page", () => {
    expect(fallbackPaths({ kind: "shell" }, `${origin}/`, { languages: ["en"] })).toEqual(["/en", "/en/offline"]);
    expect(fallbackPaths({ kind: "shell" }, `${origin}/tr/about`, {})).toEqual(["/tr", "/tr/offline"]);
  });

  it("has nothing for files and bypassed requests", () => {
    expect(fallbackPaths({ kind: "bypass" }, `${origin}/api/x`, {})).toBeNull();
    expect(fallbackPaths({ kind: "audio" }, `${origin}/a.mp3`, {})).toBeNull();
    expect(fallbackPaths({ kind: "static", revalidate: false }, `${origin}/_next/static/a.js`, {})).toBeNull();
  });
});
