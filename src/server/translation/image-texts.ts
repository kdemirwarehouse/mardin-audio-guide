// The alt texts of a place's photos in one language, in photo order (T27, ADR-027). They are part of the text a machine
// translation is made from, so the sync, the stale check and the hash all read them through here.
// Relative imports and a `db` parameter on purpose, like the rest of src/server/translation (Vitest uses a fake database).
import type { TranslatableText } from "../../lib/translation";
import type { Db, Tx } from "../admin/tx";

type Client = Db | Tx;

export interface ImageTexts {
  /** The photos that have an alt text in this locale, in photo order. `texts[i]` belongs to `imageIds[i]`. */
  imageIds: string[];
  texts: string[];
}

export async function readImageTexts(client: Client, placeId: string, locale: string): Promise<ImageTexts> {
  const images = await client.placeImage.findMany({ where: { placeId }, select: { id: true, position: true } });
  const ordered = [...images].sort((a, b) => a.position - b.position);
  if (ordered.length === 0) return { imageIds: [], texts: [] };
  const alts = await client.placeImageAlt.findMany({
    where: { locale, imageId: { in: ordered.map((image) => image.id) } },
    select: { imageId: true, text: true },
  });
  const byImage = new Map(alts.map((alt) => [alt.imageId, alt.text.trim()]));
  const imageIds: string[] = [];
  const texts: string[] = [];
  for (const image of ordered) {
    const text = byImage.get(image.id);
    if (text) {
      imageIds.push(image.id);
      texts.push(text);
    }
  }
  return { imageIds, texts };
}

/** The fields of `TranslatableText` that come from photos. Left out entirely for a place without alt texts (hash stays as before). */
export function imageFields(texts: readonly string[]): Pick<TranslatableText, "coverImageAlt" | "extraImageAlts"> {
  const [first, ...rest] = texts;
  return { ...(first ? { coverImageAlt: first } : {}), ...(rest.length > 0 ? { extraImageAlts: rest } : {}) };
}
