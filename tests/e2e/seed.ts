import { getDb } from "../../src/lib/db";
import { hashCanonicalText } from "../../src/lib/translation/hash";
import { hashSpeechText } from "../../src/lib/tts/script";
import { audioPlace, reviewPlace, silentPlace, source } from "./data";

const body = "Lorem ipsum";

async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (url.hostname !== "127.0.0.1" || url.pathname !== "/mardin_e2e" || !process.env.E2E_BRIDGE_PORT) {
    throw new Error("Fixtures require the disposable E2E database.");
  }

  const db = getDb();
  const canonical = { title: audioPlace.tr, body, summary: null, period: null };
  const english = { ...canonical, title: audioPlace.en };
  const publishedAt = new Date();
  try {
    await db.$transaction(async (tx) => {
      if (await tx.place.count()) throw new Error("The E2E database must start empty.");
      const citation = await tx.source.create({ data: { type: "WEBSITE", ...source } });
      await tx.place.create({
        data: {
          slug: audioPlace.slug,
          latitude: audioPlace.latitude,
          longitude: audioPlace.longitude,
          sources: { create: { sourceId: citation.id } },
          translations: {
            create: [
              {
                ...canonical, locale: "tr", status: "PUBLISHED", publishedAt,
                audioUrl: audioPlace.offlineAudioUrl, audioTextHash: hashSpeechText(canonical),
                audioDurationMs: 12_000,
              },
              {
                ...english, locale: "en", status: "PUBLISHED", publishedAt,
                origin: "MACHINE_TRANSLATED", sourceTextHash: hashCanonicalText(canonical),
                audioUrl: audioPlace.audioUrl, audioTextHash: hashSpeechText(english),
                audioDurationMs: 1_000,
              },
            ],
          },
        },
      });
      await tx.place.create({
        data: {
          slug: silentPlace.slug,
          sources: { create: { sourceId: citation.id } },
          translations: { create: { locale: "tr", status: "PUBLISHED", title: silentPlace.title, body, publishedAt } },
        },
      });
      await tx.place.create({
        data: {
          id: reviewPlace.id,
          slug: reviewPlace.slug,
          translations: { create: { locale: "tr", status: "IN_REVIEW", title: reviewPlace.title, body } },
        },
      });
    });
  } finally {
    await db.$disconnect();
  }
}

seed().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
