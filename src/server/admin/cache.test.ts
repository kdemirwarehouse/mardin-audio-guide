import { beforeEach, describe, expect, it, vi } from "vitest";

const next = vi.hoisted(() => ({ revalidatePath: vi.fn(), revalidateTag: vi.fn(), updateTag: vi.fn() }));
vi.mock("next/cache", () => next);

import { invalidateAfterAction, invalidateAfterRoute, SITEMAP_PATH, tagsForSlugs } from "./cache";

beforeEach(() => vi.clearAllMocks());

describe("cache invalidation after a publish change (T28)", () => {
  it("always includes the places tag, so lists and the sitemap data refresh", () => {
    expect(tagsForSlugs(["ulu-camii", "ulu-camii"])).toEqual(["places", "place:ulu-camii"]);
  });

  it("in a Server Action: expires the tags and the sitemap route", () => {
    invalidateAfterAction(["ulu-camii"]);
    expect(next.updateTag.mock.calls.map((c) => c[0])).toEqual(["places", "place:ulu-camii"]);
    expect(next.revalidatePath).toHaveBeenCalledWith("/sitemap.xml");
  });

  it("in a Route Handler: expires the tags at once and the sitemap route", () => {
    invalidateAfterRoute(["ulu-camii"]);
    expect(next.revalidateTag.mock.calls).toEqual([
      ["places", { expire: 0 }],
      ["place:ulu-camii", { expire: 0 }],
    ]);
    expect(next.revalidatePath).toHaveBeenCalledWith(SITEMAP_PATH);
  });
});
