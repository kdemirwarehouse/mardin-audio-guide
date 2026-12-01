import { describe, expect, it, vi } from "vitest";

import example from "../../prisma/seed/ornek-yapi.json";
import type { Prisma } from "../../src/generated/prisma/client";
import { importPlace } from "../../scripts/import/persist";
import { placeSchema } from "../../scripts/import/schema";

function testDatabase() {
  const places = new Map<string, Prisma.PlaceCreateInput & { id: string }>();
  const translations = new Map<string, Prisma.PlaceTranslationUncheckedCreateInput>();
  const sources = new Map<string, Prisma.SourceCreateManyInput>();
  const citations = new Map<string, Prisma.PlaceSourceUncheckedCreateInput>();

  const $transaction = vi.fn(async (write: (tx: unknown) => Promise<void>) => {
    await write({
      place: {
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
        upsert({ where, create, update }: Prisma.PlaceTranslationUpsertArgs) {
          const { placeId, locale } = where.placeId_locale!;
          const key = `${placeId}/${locale}`;
          const existing = translations.get(key);
          const record = existing ? { ...existing, ...update } : create;
          translations.set(key, record as Prisma.PlaceTranslationUncheckedCreateInput);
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

  return { db: { $transaction } as unknown as Parameters<typeof importPlace>[0], places, translations, sources, citations };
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
    const { db, translations, citations } = testDatabase();
    const place = placeSchema.parse({
      ...example,
      sources: [{ title: "TODO" }, { title: "TODO 2" }],
    });
    await importPlace(db, place);
    Object.assign(translations.get("place-id/tr")!, { status: "PUBLISHED", publishedAt: new Date() });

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
  });
});
