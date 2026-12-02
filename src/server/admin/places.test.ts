import { describe, expect, test, vi } from "vitest";
import type { PrismaClient } from "../../generated/prisma/client";
import { ContentStatus } from "../../generated/prisma/enums";
import { createPlace, updatePlace } from "./places";
import type { PlaceInput } from "./validation";

const admin = { email: "admin@example.com" };
const now = new Date("2026-12-02T10:00:00Z");
const input: PlaceInput = {
  slug: "ulu-cami",
  category: "MOSQUE",
  latitude: 37.3,
  longitude: 40.7,
  builtYearFrom: null,
  builtYearTo: null,
  title: "Yeni başlık",
  summary: null,
  body: "Yeni hikâye",
  period: null,
};

function fakeDb(options: { status?: ContentStatus; publishedBefore?: number; slugOwner?: string | null }) {
  const { status = ContentStatus.DRAFT, publishedBefore = 0, slugOwner = null } = options;
  const tx = {
    place: {
      findUnique: vi.fn(async (args: { where: { id?: string; slug?: string } }) =>
        args.where.slug ? (slugOwner ? { id: slugOwner } : null) : { slug: "eski-slug", canonicalLocale: "tr" },
      ),
      update: vi.fn(async () => ({})),
    },
    placeTranslation: {
      count: vi.fn(async () => publishedBefore),
      findUnique: vi.fn(async () => ({ id: "t-tr", status })),
      update: vi.fn(async () => ({})),
      create: vi.fn(async () => ({})),
    },
  };
  const db = { $transaction: vi.fn(async (work: (t: typeof tx) => unknown) => work(tx)) } as unknown as PrismaClient;
  return { db, tx };
}

describe("updatePlace: slug rules", () => {
  test("slug can change while the place was never published", async () => {
    const { db, tx } = fakeDb({});
    const result = await updatePlace(db, "p1", input, admin, now);
    expect(result).toEqual({ ok: true, value: { id: "p1", slug: "ulu-cami", previousSlug: "eski-slug" } });
    expect(tx.place.update).toHaveBeenCalledTimes(1);
  });

  test("slug of a published (or once published) place is locked", async () => {
    const { db, tx } = fakeDb({ publishedBefore: 1 });
    expect(await updatePlace(db, "p1", input, admin, now)).toMatchObject({ ok: false, code: "SLUG_LOCKED" });
    expect(tx.place.update).not.toHaveBeenCalled();
    expect(tx.placeTranslation.update).not.toHaveBeenCalled();
  });

  test("a published place can still be saved when the slug is unchanged", async () => {
    const { db, tx } = fakeDb({ publishedBefore: 1, status: ContentStatus.PUBLISHED });
    const result = await updatePlace(db, "p1", { ...input, slug: "eski-slug" }, admin, now);
    expect(result.ok).toBe(true);
    expect(tx.placeTranslation.count).not.toHaveBeenCalled();
  });

  test("a slug used by another place is rejected", async () => {
    const { db, tx } = fakeDb({ slugOwner: "other-place" });
    expect(await updatePlace(db, "p1", input, admin, now)).toMatchObject({ ok: false, code: "SLUG_TAKEN" });
    expect(tx.place.update).not.toHaveBeenCalled();
  });
});

describe("updatePlace: editing text", () => {
  const unchangedSlug = { ...input, slug: "eski-slug" };

  test("PUBLISHED text stays published and is re-stamped with the editor and the time", async () => {
    const { db, tx } = fakeDb({ status: ContentStatus.PUBLISHED });
    await updatePlace(db, "p1", unchangedSlug, admin, now);
    expect(tx.placeTranslation.update).toHaveBeenCalledWith({
      where: { id: "t-tr" },
      data: {
        title: "Yeni başlık",
        summary: null,
        body: "Yeni hikâye",
        period: null,
        reviewedBy: "admin@example.com",
        reviewedAt: now,
      },
    });
    // No status in the payload: saving never changes status.
    const data = (tx.placeTranslation.update.mock.calls[0] as unknown as [{ data: object }])[0].data;
    expect(data).not.toHaveProperty("status");
  });

  test("DRAFT text is saved without touching review stamps", async () => {
    const { db, tx } = fakeDb({ status: ContentStatus.DRAFT });
    await updatePlace(db, "p1", unchangedSlug, admin, now);
    const data = (tx.placeTranslation.update.mock.calls[0] as unknown as [{ data: object }])[0].data;
    expect(data).not.toHaveProperty("reviewedBy");
    expect(data).not.toHaveProperty("reviewedAt");
    expect(data).not.toHaveProperty("status");
  });
});

describe("createPlace", () => {
  test("creates the place with a HUMAN DRAFT canonical text, never published", async () => {
    const create = vi.fn(async () => ({ id: "p9", slug: "ulu-cami" }));
    const db = { place: { create } } as unknown as PrismaClient;
    expect(await createPlace(db, input)).toEqual({ ok: true, value: { id: "p9", slug: "ulu-cami" } });
    const call = (create.mock.calls[0] as unknown as [{ data: { translations: { create: Record<string, unknown> } } }])[0];
    expect(call.data.translations.create).toMatchObject({ locale: "tr", status: "DRAFT", origin: "HUMAN" });
  });

  test("a duplicate slug (unique violation) becomes SLUG_TAKEN", async () => {
    const db = { place: { create: vi.fn().mockRejectedValue({ code: "P2002" }) } } as unknown as PrismaClient;
    expect(await createPlace(db, input)).toMatchObject({ ok: false, code: "SLUG_TAKEN", fieldErrors: { slug: expect.any(String) } });
  });
});
