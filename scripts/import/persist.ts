import { createHash } from "node:crypto";

import type { PrismaClient } from "../../src/generated/prisma/client";
import { type PlaceInput, sourceFields } from "./schema";

export async function importPlace(db: Pick<PrismaClient, "$transaction">, input: PlaceInput): Promise<void> {
  const { slug, category, latitude, longitude, origin, tr, sources } = input;
  const placeFields = { category, latitude, longitude, canonicalLocale: "tr" };
  const draft = {
    ...tr,
    status: "DRAFT",
    origin,
    publishedAt: null,
    reviewedBy: null,
    reviewedAt: null,
  } as const;

  const citations = sources.map((source) => {
    const fields = sourceFields(source);
    // Source has no natural unique key. Hash its metadata so identical references can be reused.
    const id = "import-" + createHash("sha256").update(JSON.stringify(fields)).digest("hex");
    return { source: { id, ...fields }, locator: source.locator ?? null };
  }).sort((first, second) => first.source.id.localeCompare(second.source.id));

  await db.$transaction(async (tx) => {
    const place = await tx.place.upsert({
      where: { slug },
      create: { slug, ...placeFields },
      update: placeFields,
      select: { id: true },
    });
    const placeId = place.id;

    await tx.placeTranslation.upsert({
      where: { placeId_locale: { placeId, locale: "tr" } },
      create: { placeId, locale: "tr", ...draft },
      update: draft,
    });

    await tx.source.createMany({
      data: citations.map(({ source }) => source),
      skipDuplicates: true,
    });
    await tx.placeSource.deleteMany({
      where: { placeId, sourceId: { notIn: citations.map(({ source }) => source.id) } },
    });
    for (const { source, locator } of citations) {
      const key = { placeId, sourceId: source.id };
      await tx.placeSource.upsert({
        where: { placeId_sourceId: key },
        create: { ...key, locator },
        update: { locator },
      });
    }
  });
}
