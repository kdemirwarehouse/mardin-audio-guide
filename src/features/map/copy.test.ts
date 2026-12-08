import { describe, expect, it } from "vitest";
import { getMapCopy } from "./copy";

describe("getMapCopy", () => {
  it("returns Turkish copy with proper pluralization", () => {
    const copy = getMapCopy("tr");
    expect(copy.metaTitle).toBe("Harita");
    expect(copy.myLocationButton).toBe("Konumum");
    expect(copy.formatPinnedCount(3, 3)).toBe("3 yapı haritada");
    expect(copy.formatPinnedCount(2, 4)).toBe("2 / 4 yapı haritada");
    expect(copy.formatListCount(1)).toBe("1 yapı");
  });

  it("returns English copy with singular and plural counts", () => {
    const copy = getMapCopy("en");
    expect(copy.metaTitle).toBe("Map");
    expect(copy.myLocationButton).toBe("My location");
    expect(copy.formatPinnedCount(1, 1)).toBe("1 place on map");
    expect(copy.formatPinnedCount(3, 3)).toBe("3 places on map");
    expect(copy.formatPinnedCount(2, 5)).toBe("2 of 5 on map");
    expect(copy.formatListCount(1)).toBe("1 place");
    expect(copy.formatListCount(2)).toBe("2 places");
  });
});
