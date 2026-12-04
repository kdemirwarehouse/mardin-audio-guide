// Read side of the audio workflow, for the admin review screen (T15a, ADR-019). Plain DTOs, safe for client components.
import type { ContentOrigin, ContentStatus } from "../../generated/prisma/enums";
import { locales } from "../../lib/i18n/config";
import { buildSpeechScript, hashSpeechText } from "../../lib/tts";
import type { Db } from "../admin/tx";

export interface AdminAudioView {
  locale: string;
  /** Null until a translation exists for this locale (nothing to read aloud yet). */
  translation: {
    status: ContentStatus;
    origin: ContentOrigin;
    /** Hash of the text that is read today; the upload form sends it back so audio is saved for exactly this text. */
    textHash: string;
    /** What is read aloud (Markdown removed): shown so it can be copied into an external tool. */
    script: string;
    audio: {
      url: string;
      voice: string | null;
      durationMs: number | null;
      /** The text changed after this audio was made. */
      isStale: boolean;
      /** Silent test audio from the mock provider: must be replaced before real use. */
      isMock: boolean;
    } | null;
  } | null;
}

/** One entry per locale (the canonical one included), in the order of src/lib/i18n/config.ts. */
export async function getAudioForAdmin(db: Db, placeId: string): Promise<AdminAudioView[]> {
  const place = await db.place.findUnique({ where: { id: placeId }, select: { id: true } });
  if (!place) return [];
  const rows = await db.placeTranslation.findMany({ where: { placeId } });

  return locales.map((locale): AdminAudioView => {
    const row = rows.find((r) => r.locale === locale);
    if (!row) return { locale, translation: null };
    const textHash = hashSpeechText(row);
    return {
      locale,
      translation: {
        status: row.status,
        origin: row.origin,
        textHash,
        script: buildSpeechScript(row),
        audio: row.audioUrl
          ? {
              url: row.audioUrl,
              voice: row.audioVoice,
              durationMs: row.audioDurationMs,
              isStale: row.audioTextHash !== textHash,
              isMock: row.audioVoice === "mock",
            }
          : null,
      },
    };
  });
}
