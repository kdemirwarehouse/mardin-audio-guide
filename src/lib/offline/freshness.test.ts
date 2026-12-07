import { describe, expect, it } from "vitest";
import type { ManifestEntry, SavedRecord } from "./config";
import { entriesToEvict, isRefreshDue, placeKey, planRefresh } from "./freshness";

function saved(slug: string, version: string, locale = "tr"): SavedRecord {
  return {
    slug,
    locale,
    path: `/${locale}/places/${slug}`,
    title: slug,
    version,
    assets: [],
    audioUrl: null,
    bytes: 1000,
    savedAt: 1,
  };
}

function entry(slug: string, version: string, locale = "tr"): ManifestEntry {
  return { slug, locale, path: `/${locale}/places/${slug}`, title: slug, version, audio: null };
}

describe("planRefresh", () => {
  it("keeps a place whose version did not change", () => {
    const plan = planRefresh([saved("a", "v1")], [entry("a", "v1")]);
    expect(plan.keep.map((r) => r.slug)).toEqual(["a"]);
    expect(plan.update).toEqual([]);
    expect(plan.remove).toEqual([]);
  });

  it("updates a place whose version changed, with the new manifest entry", () => {
    const next = entry("a", "v2");
    const plan = planRefresh([saved("a", "v1")], [next]);
    expect(plan.update).toEqual([next]);
    expect(plan.keep).toEqual([]);
    expect(plan.remove).toEqual([]);
  });

  it("removes a place that is no longer published", () => {
    const plan = planRefresh([saved("a", "v1"), saved("b", "v1")], [entry("b", "v1")]);
    expect(plan.remove.map((r) => r.slug)).toEqual(["a"]);
    expect(plan.keep.map((r) => r.slug)).toEqual(["b"]);
  });

  it("never removes anything when the manifest is empty (database down)", () => {
    const records = [saved("a", "v1"), saved("b", "v2", "en")];
    const plan = planRefresh(records, []);
    expect(plan.remove).toEqual([]);
    expect(plan.update).toEqual([]);
    expect(plan.keep).toEqual(records);
  });

  it("treats the same slug in another language as another place", () => {
    const plan = planRefresh([saved("a", "v1", "en")], [entry("a", "v1", "tr")]);
    expect(plan.remove.map((r) => placeKey(r.locale, r.slug))).toEqual(["en/a"]);
  });

  it("ignores manifest places that were never saved", () => {
    const plan = planRefresh([], [entry("a", "v1")]);
    expect(plan).toEqual({ update: [], remove: [], keep: [] });
  });

  it("handles update, remove and keep in one run", () => {
    const plan = planRefresh(
      [saved("old", "v1"), saved("changed", "v1"), saved("same", "v1")],
      [entry("changed", "v2"), entry("same", "v1")],
    );
    expect(plan.remove.map((r) => r.slug)).toEqual(["old"]);
    expect(plan.update.map((e) => e.slug)).toEqual(["changed"]);
    expect(plan.keep.map((r) => r.slug)).toEqual(["same"]);
  });
});

describe("entriesToEvict", () => {
  const items = [
    { key: "c", at: 30 },
    { key: "a", at: 10 },
    { key: "b", at: 20 },
  ];

  it("evicts nothing at or under the limit", () => {
    expect(entriesToEvict(items, 3)).toEqual([]);
    expect(entriesToEvict(items, 10)).toEqual([]);
    expect(entriesToEvict([], 5)).toEqual([]);
  });

  it("evicts the oldest first", () => {
    expect(entriesToEvict(items, 2)).toEqual(["a"]);
    expect(entriesToEvict(items, 1)).toEqual(["a", "b"]);
  });

  it("evicts everything for a limit of 0 or less", () => {
    expect(entriesToEvict(items, 0)).toEqual(["a", "b", "c"]);
    expect(entriesToEvict(items, -4)).toEqual(["a", "b", "c"]);
  });

  it("breaks ties by key and does not change the input", () => {
    const tied = [
      { key: "z", at: 5 },
      { key: "m", at: 5 },
    ];
    expect(entriesToEvict(tied, 1)).toEqual(["m"]);
    expect(tied.map((e) => e.key)).toEqual(["z", "m"]);
  });
});

describe("isRefreshDue", () => {
  const SIX_HOURS = 6 * 60 * 60 * 1000;

  it("is due when it never ran", () => {
    expect(isRefreshDue(null, 1000, SIX_HOURS)).toBe(true);
    expect(isRefreshDue(undefined, 1000, SIX_HOURS)).toBe(true);
    expect(isRefreshDue(Number.NaN, 1000, SIX_HOURS)).toBe(true);
  });

  it("is not due before the interval has passed", () => {
    expect(isRefreshDue(1000, 1000 + SIX_HOURS - 1, SIX_HOURS)).toBe(false);
  });

  it("is due exactly at and after the interval", () => {
    expect(isRefreshDue(1000, 1000 + SIX_HOURS, SIX_HOURS)).toBe(true);
    expect(isRefreshDue(1000, 1000 + SIX_HOURS * 2, SIX_HOURS)).toBe(true);
  });

  it("is due when the clock went backwards", () => {
    expect(isRefreshDue(5000, 1000, SIX_HOURS)).toBe(true);
  });
});
