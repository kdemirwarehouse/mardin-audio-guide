import { createHash } from "node:crypto";

import type { Prisma, PrismaClient } from "../../src/generated/prisma/client";
import { ContentStatus } from "../../src/generated/prisma/enums";
import { changeCanonicalStatus } from "@/server/admin";
import { type PlaceInput, sourceFields } from "./schema";

export async function importPlace(db: Pick<PrismaClient, "$transaction">, input: PlaceInput, force = false) {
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

  return db.$transaction(async (tx) => {
    const existing = await tx.place.findUnique({
      where: { slug },
      select: { translations: { where: { locale: "tr" }, select: { status: true } } },
    });
    const previousStatus = existing?.translations[0]?.status;
    if (!force && (previousStatus === ContentStatus.PUBLISHED || previousStatus === ContentStatus.IN_REVIEW)) {
      return { outcome: "skipped" } as const;
    }

    const place = await tx.place.upsert({
      where: { slug },
      create: { slug, ...placeFields },
      update: placeFields,
      select: { id: true },
    });
    const placeId = place.id;

    if (previousStatus && previousStatus !== ContentStatus.DRAFT) {
      // The status service opens an interactive transaction. Run its callback in the
      // import transaction so the transition, history and content commit together.
      const transactionDb = {
        $transaction: <T>(work: (client: Prisma.TransactionClient) => Promise<T>) => work(tx),
      } as PrismaClient;
      const change = await changeCanonicalStatus(transactionDb, {
        placeId,
        to: ContentStatus.DRAFT,
        admin: { email: "import-cli" },
      });
      if (!change.ok) throw new Error(change.message);
    }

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
    return { outcome: "imported", previousStatus } as const;
  }, { isolationLevel: "Serializable" });
}
