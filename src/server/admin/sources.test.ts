import { describe, expect, test, vi } from "vitest";
import type { PrismaClient } from "../../generated/prisma/client";
import { ContentStatus } from "../../generated/prisma/enums";
import { unlinkSource } from "./sources";

const ids = { placeId: "p1", sourceId: "s1" };

function fakeDb(options: { status: ContentStatus | null; linked?: boolean; sourceCount: number }) {
  const { status, linked = true, sourceCount } = options;
  const tx = {
    place: { findUnique: vi.fn(async () => ({ slug: "ulu-cami", canonicalLocale: "tr" })) },
    placeSource: {
      findUnique: vi.fn(async () => (linked ? { placeId: "p1", sourceId: "s1" } : null)),
      count: vi.fn(async () => sourceCount),
      delete: vi.fn(async () => ({})),
    },
    placeTranslation: { findUnique: vi.fn(async () => (status ? { status } : null)) },
  };
  const db = { $transaction: vi.fn(async (work: (t: typeof tx) => unknown) => work(tx)) } as unknown as PrismaClient;
  return { db, tx };
}

describe("unlinkSource", () => {
  test("the last source of a PUBLISHED place cannot be unlinked", async () => {
    const { db, tx } = fakeDb({ status: ContentStatus.PUBLISHED, sourceCount: 1 });
    expect(await unlinkSource(db, ids)).toMatchObject({ ok: false, code: "LAST_SOURCE_OF_PUBLISHED" });
    expect(tx.placeSource.delete).not.toHaveBeenCalled();
  });

  test("a PUBLISHED place with several sources can lose one", async () => {
    const { db, tx } = fakeDb({ status: ContentStatus.PUBLISHED, sourceCount: 2 });
    expect(await unlinkSource(db, ids)).toEqual({ ok: true, value: { slug: "ulu-cami" } });
    expect(tx.placeSource.delete).toHaveBeenCalledTimes(1);
  });

  test.each([ContentStatus.DRAFT, ContentStatus.IN_REVIEW, ContentStatus.ARCHIVED])(
    "a %s place can lose its last source",
    async (status) => {
      const { db, tx } = fakeDb({ status, sourceCount: 1 });
      expect((await unlinkSource(db, ids)).ok).toBe(true);
      expect(tx.placeSource.delete).toHaveBeenCalledTimes(1);
    },
  );

  test("unlinking a source that is not linked -> NOT_FOUND", async () => {
    const { db, tx } = fakeDb({ status: ContentStatus.DRAFT, linked: false, sourceCount: 0 });
    expect(await unlinkSource(db, ids)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(tx.placeSource.delete).not.toHaveBeenCalled();
  });

  test("runs as a Serializable transaction (the count and the delete cannot race)", async () => {
    const { db } = fakeDb({ status: ContentStatus.PUBLISHED, sourceCount: 2 });
    await unlinkSource(db, ids);
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: "Serializable" });
  });
});
