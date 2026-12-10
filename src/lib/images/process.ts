// Turns a validated upload into the file we publish (ADR-026): at most 1600 px wide, WebP, no metadata.
// sharp writes no EXIF / GPS / ICC / XMP unless asked to (`keepMetadata` is never called), so a photographer's location
// never reaches the public site. `rotate()` first applies the EXIF orientation, so the picture stays upright without the tag.
import sharp from "sharp";
import { ImageError } from "./types";

export const MAX_IMAGE_WIDTH = 1600;
export const WEBP_QUALITY = 80;
/** A decompression-bomb guard: 40 megapixels is far above any phone photo and still cheap to decode. */
const MAX_INPUT_PIXELS = 40_000_000;

export interface ProcessedImage {
  bytes: Uint8Array;
  width: number;
  height: number;
}

export async function processCoverImage(bytes: Uint8Array): Promise<ProcessedImage> {
  try {
    const { data, info } = await sharp(bytes, { limitInputPixels: MAX_INPUT_PIXELS, failOn: "error" })
      .rotate()
      .resize({ width: MAX_IMAGE_WIDTH, withoutEnlargement: true })
      .webp({ quality: WEBP_QUALITY })
      .toBuffer({ resolveWithObject: true });
    return { bytes: new Uint8Array(data), width: info.width, height: info.height };
  } catch {
    // The decoder's own message can name internals; the admin only needs to know the file could not be read.
    throw new ImageError("INVALID_FILE", "Fotoğraf okunamadı veya çok büyük (en fazla 40 megapiksel). Başka bir dosya deneyin.");
  }
}
