// "Generate missing audio" for the admin (T30, ADR-028): which published texts have no audio yet, and what voicing them
// would roughly cost. Read-only; the voicing itself is `generateAudio(..., "missing")`, one text per request.
import { ContentStatus } from "../../generated/prisma/enums";
import { buildSpeechScript, hashSpeechText } from "../../lib/tts";
import type { Db } from "../admin/tx";

export interface BulkAudioItem {
  placeId: string;
  slug: string;
  title: string;
  locale: string;
  /** Characters that would be sent to the provider (the script, not the Markdown). */
  characters: number;
  /** Out of date: the text changed after the audio was made (only for items that have audio). */
  isStale: boolean;
  isMock: boolean;
}

export interface BulkAudioOverview {
  /** Published texts with no audio at all: what "Eksik sesleri üret" voices. */
  missing: BulkAudioItem[];
  /** Published texts that already have audio: only ever touched by the separate, confirmed "yeniden üret". */
  existing: BulkAudioItem[];
}

export async function getBulkAudioOverview(db: Db): Promise<BulkAudioOverview> {
  const [places, rows] = await Promise.all([
    db.place.findMany({ select: { id: true, slug: true } }),
    db.placeTranslation.findMany({ where: { status: ContentStatus.PUBLISHED } }),
  ]);
  const slugs = new Map(places.map((place) => [place.id, place.slug]));
  const missing: BulkAudioItem[] = [];
  const existing: BulkAudioItem[] = [];
  for (const row of rows) {
    const slug = slugs.get(row.placeId);
    if (!slug) continue;
    const script = buildSpeechScript(row);
    if (script === "") continue;
    const item: BulkAudioItem = {
      placeId: row.placeId,
      slug,
      title: row.title,
      locale: row.locale,
      characters: script.length,
      isStale: !!row.audioUrl && row.audioTextHash !== hashSpeechText(row),
      isMock: row.audioVoice === "mock",
    };
    (row.audioUrl ? existing : missing).push(item);
  }
  const order = (a: BulkAudioItem, b: BulkAudioItem) => a.slug.localeCompare(b.slug) || a.locale.localeCompare(b.locale);
  return { missing: missing.sort(order), existing: existing.sort(order) };
}

export function totalCharacters(items: readonly Pick<BulkAudioItem, "characters">[]): number {
  return items.reduce((sum, item) => sum + item.characters, 0);
}
