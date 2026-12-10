// Checks an uploaded cover photo before anything is decoded or stored (ADR-026), the same way `validateMp3Upload` does for
// audio: size, claimed type / extension, then the real bytes. A file renamed to .jpg fails the byte check.
import { ImageError, type UploadedImage } from "./types";

/** 4 MB. Vercel Functions reject request bodies above 4.5 MB and the form carries a little more than the file. */
export const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

export type ImageFormat = "jpeg" | "png" | "webp";

const TYPES: Record<string, ImageFormat> = { "image/jpeg": "jpeg", "image/jpg": "jpeg", "image/png": "png", "image/webp": "webp" };
const EXTENSIONS: Record<string, ImageFormat> = { jpg: "jpeg", jpeg: "jpeg", png: "png", webp: "webp" };

const startsWith = (bytes: Uint8Array, signature: number[], offset = 0): boolean =>
  bytes.length >= offset + signature.length && signature.every((value, index) => bytes[offset + index] === value);

/** The real format by its first bytes, or null. JPEG: FF D8 FF. PNG: 8-byte signature. WebP: "RIFF" .... "WEBP". */
export function sniffImageFormat(bytes: Uint8Array): ImageFormat | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "jpeg";
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "png";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)) return "webp";
  return null;
}

/** Throws an ImageError with a Turkish message the admin can act on. Returns the verified format. */
export function validateImageUpload(file: UploadedImage): ImageFormat {
  if (file.size > MAX_IMAGE_BYTES || file.bytes.length > MAX_IMAGE_BYTES) {
    throw new ImageError("TOO_LARGE", "Dosya çok büyük: en fazla 4 MB yüklenebilir. Fotoğrafı küçültüp yeniden deneyin.");
  }
  if (file.size <= 0 || file.bytes.length === 0) throw new ImageError("EMPTY_FILE", "Dosya boş.");

  const type = file.type.trim().toLowerCase();
  const extension = file.name.toLowerCase().split(".").pop() ?? "";
  const claimed = type === "" ? EXTENSIONS[extension] : TYPES[type];
  if (!claimed) throw new ImageError("INVALID_FILE", "Yalnızca JPEG, PNG veya WebP fotoğraf yüklenebilir.");

  const actual = sniffImageFormat(file.bytes);
  if (actual === null) throw new ImageError("INVALID_FILE", "Dosya geçerli bir fotoğraf gibi görünmüyor.");
  if (actual !== claimed) {
    throw new ImageError("INVALID_FILE", "Dosyanın uzantısı veya türü içeriğiyle uyuşmuyor; fotoğrafı yeniden dışa aktarın.");
  }
  return actual;
}
