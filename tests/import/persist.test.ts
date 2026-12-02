import { describe, expect, it, vi } from "vitest";

import example from "../../prisma/seed/ornek-yapi.json";
import type { Prisma } from "../../src/generated/prisma/client";
import { importPlace } from "../../scripts/import/persist";
import { placeSchema } from "../../scripts/import/schema";

function testDatabase() {
  const places = new Map<string, Prisma.PlaceCreateInput & { id: string }>();
  const translations = new Map<string, Prisma.PlaceTranslationUncheckedCreateInput & { id: string }>();
  const sources = new Map<string, Prisma.SourceCreateManyInput>();
  const citations = new Map<string, Prisma.PlaceSourceUncheckedCreateInput>();
  const events: Prisma.ContentStatusEventCreateManyInput[] = [];

  const $transaction = vi.fn(async (write: (tx: unknown) => Promise<unknown>) => {
    return write({
      place: {
        findUnique({ where }: Prisma.PlaceFindUniqueArgs) {
          if (where.slug) {
            const place = places.get(where.slug);
            if (!place) return null;
            const translation = translations.get(`${place.id}/tr`);
            return { translations: translation ? [translation] : [] };
          }
          return [...places.values()].find((place) => place.id === where.id) ?? null;
        },
        upsert({ where, create, update }: Prisma.PlaceUpsertArgs) {
          const slug = where.slug!;
          const existing = places.get(slug);
          const record = existing
            ? { ...existing, ...update } as typeof existing
            : { ...create, id: "place-id" };
          places.set(slug, record);
          return record;
        },
      },
      placeTranslation: {
        findUnique({ where }: Prisma.PlaceTranslationFindUniqueArgs) {
          const { placeId, locale } = where.placeId_locale!;
          return translations.get(`${placeId}/${locale}`) ?? null;
        },
        update({ where, data }: { where: { id: string }; data: { status: string } }) {
          const record = [...translations.values()].find((translation) => translation.id === where.id)!;
          Object.assign(record, data);
          return record;
        },
        findMany({ where }: { where: { placeId: string; id: { not: string }; status: string } }) {
          return [...translations.values()].filter(({ id, placeId, status }) =>
            placeId === where.placeId && id !== where.id.not && status === where.status,
          );
        },
        updateMany({ where, data }: { where: { id: { in: string[] } }; data: { status: string } }) {
          for (const translation of translations.values()) {
            if (where.id.in.includes(translation.id)) Object.assign(translation, data);
          }
        },
        upsert({ where, create, update }: Prisma.PlaceTranslationUpsertArgs) {
          const { placeId, locale } = where.placeId_locale!;
          const key = `${placeId}/${locale}`;
          const existing = translations.get(key);
          const record = existing ? { ...existing, ...update } : { ...create, id: key };
          translations.set(key, record as NonNullable<typeof existing>);
        },
      },
      contentStatusEvent: {
        createMany({ data }: Prisma.ContentStatusEventCreateManyArgs) {
          events.push(...[data].flat());
        },
      },
      source: {
        createMany({ data, skipDuplicates }: Prisma.SourceCreateManyArgs) {
          for (const source of [data].flat()) {
            if (sources.has(source.id!)) {
              if (!skipDuplicates) throw new Error("Duplicate source");
              continue;
            }
            sources.set(source.id!, source);
          }
        },
      },
      placeSource: {
        count: () => citations.size,
        deleteMany({ where }: { where: { placeId: string; sourceId: { notIn: string[] } } }) {
          for (const [key, citation] of citations) {
            if (citation.placeId === where.placeId && !where.sourceId.notIn.includes(citation.sourceId)) {
              citations.delete(key);
            }
          }
        },
        upsert({ where, create, update }: Prisma.PlaceSourceUpsertArgs) {
          const { placeId, sourceId } = where.placeId_sourceId!;
          const key = `${placeId}/${sourceId}`;
          const existing = citations.get(key);
          const record = existing ? { ...existing, ...update } : create;
          citations.set(key, record as Prisma.PlaceSourceUncheckedCreateInput);
        },
      },
    });
  });

  return { db: { $transaction } as unknown as Parameters<typeof importPlace>[0], places, translations, sources, citations, events };
}

describe("place importer", () => {
  it("reuses the place, Turkish translation, source and citation on repeated import", async () => {
    const { db, places, translations, sources, citations } = testDatabase();
    const place = placeSchema.parse(example);

    await importPlace(db, place);
    const initialCitation = [...citations.values()];
    await importPlace(db, place);

    expect(db.$transaction).toHaveBeenCalledTimes(2);
    expect([...places.keys()]).toEqual(["ornek-yapi"]);
    expect([...translations.values()]).toMatchObject([
      { placeId: "place-id", locale: "tr", status: "DRAFT", origin: "HUMAN" },
    ]);
    expect([...sources.values()]).toMatchObject([{ title: "TODO" }]);
    expect([...citations.values()]).toEqual(initialCitation);
    expect(initialCitation).toHaveLength(1);
  });

  it("updates the same row as a draft and brings citations in sync", async () => {
    const { db, translations, citations, events } = testDatabase();
    const place = placeSchema.parse({
      ...example,
      sources: [{ title: "TODO" }, { title: "TODO 2" }],
    });
    await importPlace(db, place);
    await importPlace(db, {
      ...place,
      origin: "AI_RESEARCHED",
      tr: { ...place.tr, summary: "Lorem ipsum 2" },
      sources: [{ title: "TODO", locator: "TODO" }],
    });

    expect([...translations.values()]).toMatchObject([
      { summary: "Lorem ipsum 2", origin: "AI_RESEARCHED", status: "DRAFT", publishedAt: null },
    ]);
    expect([...citations.values()]).toMatchObject([{ locator: "TODO" }]);
    expect(events).toEqual([]);
  });

  it.each(["PUBLISHED", "IN_REVIEW"])("skips %s without writing any part of the place", async (status) => {
    const { db, places, translations, sources, citations, events } = testDatabase();
    const place = placeSchema.parse(example);
    await importPlace(db, place);
    Object.assign(translations.get("place-id/tr")!, { status, publishedAt: new Date() });
    const before = structuredClone({ places, translations, sources, citations });

    const result = await importPlace(db, {
      ...place,
      latitude: place.latitude + 1,
      tr: { ...place.tr, summary: "Lorem ipsum 2" },
      sources: [{ title: "TODO 2" }],
    });

    expect(result).toEqual({ outcome: "skipped" });
    expect({ places, translations, sources, citations }).toEqual(before);
    expect(events).toEqual([]);
  });

  it.each(["PUBLISHED", "IN_REVIEW"])("forces %s back to DRAFT and records the transition", async (status) => {
    const { db, translations, citations, events } = testDatabase();
    const place = placeSchema.parse(example);
    await importPlace(db, place);
    const canonical = translations.get("place-id/tr")!;
    Object.assign(canonical, { status, publishedAt: new Date(), reviewedAt: new Date(), reviewedBy: "reviewer" });
    if (status === "PUBLISHED") {
      translations.set("place-id/en", { ...canonical, id: "place-id/en", locale: "en" });
    }
    const update = { ...place, tr: { ...place.tr, summary: "Lorem ipsum 2" }, sources: [{ title: "TODO 2" }] };

    expect(await importPlace(db, update, true)).toEqual({ outcome: "imported", previousStatus: status });

    expect(translations.get("place-id/tr")).toMatchObject({
      summary: "Lorem ipsum 2",
      status: "DRAFT",
      publishedAt: null,
      reviewedAt: null,
      reviewedBy: null,
    });
    expect(citations.size).toBe(1);
    const changedIds = ["place-id/tr"];
    if (status === "PUBLISHED") {
      expect(translations.get("place-id/en")?.status).toBe("DRAFT");
      changedIds.push("place-id/en");
    }
    expect(events).toEqual(changedIds.map((translationId) => ({
      translationId,
      fromStatus: status,
      toStatus: "DRAFT",
      changedBy: "import-cli",
      createdAt: expect.any(Date),
    })));
    expect(db.$transaction).toHaveBeenCalledTimes(2);
    expect(db.$transaction).toHaveBeenLastCalledWith(expect.any(Function), { isolationLevel: "Serializable" });

    await importPlace(db, update, true);
    expect(events).toHaveLength(changedIds.length);
  });
});
