import { describe, expect, test, vi } from "vitest";
import type { PrismaClient } from "../../generated/prisma/client";
import { ContentStatus } from "../../generated/prisma/enums";
import { changeCanonicalStatus } from "./status";

const { DRAFT, IN_REVIEW, PUBLISHED, ARCHIVED } = ContentStatus;
const admin = { email: "admin@example.com" };
const now = new Date("2026-12-02T10:00:00Z");

interface FakeOptions {
  place?: { slug: string; canonicalLocale: string } | null;
  translation?: { id: string; status: ContentStatus; title: string; body: string } | null;
  sourceCount?: number;
  otherPublished?: string[];
}

/** A fake Prisma client: just enough surface for changeCanonicalStatus, recording every write. */
function fakeDb(options: FakeOptions = {}) {
  const {
    place = { slug: "ulu-cami", canonicalLocale: "tr" },
    translation = { id: "t-tr", status: IN_REVIEW, title: "Başlık", body: "Hikâye" },
    sourceCount = 1,
    otherPublished = [],
  } = options;

  const tx = {
    place: { findUnique: vi.fn(async () => place) },
    placeTranslation: {
      findUnique: vi.fn(async () => translation),
      update: vi.fn(async () => ({})),
      findMany: vi.fn(async () => otherPublished.map((id) => ({ id }))),
      updateMany: vi.fn(async () => ({ count: otherPublished.length })),
    },
    placeSource: { count: vi.fn(async () => sourceCount) },
    contentStatusEvent: { createMany: vi.fn<(args: { data: { translationId: string }[] }) => Promise<{ count: number }>>(async () => ({ count: 0 })) },
  };
  const db = {
    $transaction: vi.fn(async (work: (t: typeof tx) => unknown) => work(tx)),
  } as unknown as PrismaClient;
  return { db, tx };
}

function expectNoWrites(tx: ReturnType<typeof fakeDb>["tx"]) {
  expect(tx.placeTranslation.update).not.toHaveBeenCalled();
  expect(tx.placeTranslation.updateMany).not.toHaveBeenCalled();
  expect(tx.contentStatusEvent.createMany).not.toHaveBeenCalled();
}

describe("changeCanonicalStatus: publish guard", () => {
  test("publishing a place with 0 sources fails and writes nothing", async () => {
    const { db, tx } = fakeDb({ sourceCount: 0 });
    const result = await changeCanonicalStatus(db, { placeId: "p1", to: PUBLISHED, admin }, now);
    expect(result).toMatchObject({ ok: false, code: "NO_SOURCES" });
    expectNoWrites(tx);
  });

  test("publishing straight from DRAFT is rejected even with sources", async () => {
    const { db, tx } = fakeDb({ translation: { id: "t-tr", status: DRAFT, title: "A", body: "B" }, sourceCount: 3 });
    const result = await changeCanonicalStatus(db, { placeId: "p1", to: PUBLISHED, admin }, now);
    expect(result).toMatchObject({ ok: false, code: "INVALID_TRANSITION" });
    expectNoWrites(tx);
  });

  test("the source count is read inside the transaction that writes", async () => {
    const { db, tx } = fakeDb();
    await changeCanonicalStatus(db, { placeId: "p1", to: PUBLISHED, admin }, now);
    expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: "Serializable" });
    expect(tx.placeSource.count).toHaveBeenCalledWith({ where: { placeId: "p1" } });
  });
});

describe("changeCanonicalStatus: stamps and history", () => {
  test("publishing records reviewer, review time, publish time and a history row", async () => {
    const { db, tx } = fakeDb();
    const result = await changeCanonicalStatus(db, { placeId: "p1", to: PUBLISHED, admin }, now);

    expect(result).toEqual({
      ok: true,
      value: { placeId: "p1", slug: "ulu-cami", translationId: "t-tr", from: IN_REVIEW, to: PUBLISHED },
    });
    expect(tx.placeTranslation.update).toHaveBeenCalledWith({
      where: { id: "t-tr" },
      data: { status: PUBLISHED, publishedAt: now, reviewedBy: "admin@example.com", reviewedAt: now },
    });
    expect(tx.contentStatusEvent.createMany).toHaveBeenCalledWith({
      data: [
        { translationId: "t-tr", fromStatus: IN_REVIEW, toStatus: PUBLISHED, changedBy: "admin@example.com", createdAt: now },
      ],
    });
  });

  test("sending a draft to review changes only the status and logs it", async () => {
    const { db, tx } = fakeDb({
      translation: { id: "t-tr", status: DRAFT, title: "A", body: "B" },
      sourceCount: 0,
    });
    const result = await changeCanonicalStatus(db, { placeId: "p1", to: IN_REVIEW, admin }, now);
    expect(result.ok).toBe(true);
    expect(tx.placeTranslation.update).toHaveBeenCalledWith({ where: { id: "t-tr" }, data: { status: IN_REVIEW } });
    expect(tx.contentStatusEvent.createMany).toHaveBeenCalledTimes(1);
  });

  test("unpublishing takes the other locales down with it and logs each one", async () => {
    const { db, tx } = fakeDb({
      translation: { id: "t-tr", status: PUBLISHED, title: "A", body: "B" },
      otherPublished: ["t-en", "t-de"],
    });
    const result = await changeCanonicalStatus(db, { placeId: "p1", to: ARCHIVED, admin }, now);

    expect(result.ok).toBe(true);
    expect(tx.placeTranslation.update).toHaveBeenCalledWith({ where: { id: "t-tr" }, data: { status: ARCHIVED } });
    expect(tx.placeTranslation.updateMany).toHaveBeenCalledWith({
      where: { id: { in: ["t-en", "t-de"] } },
      data: { status: ARCHIVED },
    });
    const { data } = tx.contentStatusEvent.createMany.mock.calls[0][0];
    expect(data.map((event) => event.translationId)).toEqual(["t-tr", "t-en", "t-de"]);
  });

  test("moves that do not leave PUBLISHED do not touch other locales", async () => {
    const { db, tx } = fakeDb();
    await changeCanonicalStatus(db, { placeId: "p1", to: DRAFT, admin }, now);
    expect(tx.placeTranslation.findMany).not.toHaveBeenCalled();
    expect(tx.placeTranslation.updateMany).not.toHaveBeenCalled();
  });
});

describe("changeCanonicalStatus: missing data and races", () => {
  test("unknown place -> NOT_FOUND", async () => {
    const { db, tx } = fakeDb({ place: null });
    expect(await changeCanonicalStatus(db, { placeId: "nope", to: IN_REVIEW, admin }, now)).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
    expectNoWrites(tx);
  });

  test("place without canonical text -> NOT_FOUND", async () => {
    const { db, tx } = fakeDb({ translation: null });
    expect(await changeCanonicalStatus(db, { placeId: "p1", to: IN_REVIEW, admin }, now)).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
    });
    expectNoWrites(tx);
  });

  test("a Serializable conflict becomes a CONFLICT result, other errors still throw", async () => {
    const conflict = { $transaction: vi.fn().mockRejectedValue({ code: "P2034" }) } as unknown as PrismaClient;
    expect(await changeCanonicalStatus(conflict, { placeId: "p1", to: PUBLISHED, admin }, now)).toMatchObject({
      ok: false,
      code: "CONFLICT",
    });

    const broken = { $transaction: vi.fn().mockRejectedValue(new Error("connection lost")) } as unknown as PrismaClient;
    await expect(changeCanonicalStatus(broken, { placeId: "p1", to: PUBLISHED, admin }, now)).rejects.toThrow(
      "connection lost",
    );
  });
});
