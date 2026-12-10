import { describe, expect, test } from "vitest";
import { ImageError, type UploadedImage } from "./types";
import { MAX_IMAGE_BYTES, sniffImageFormat, validateImageUpload } from "./validate";

const JPEG = [0xff, 0xd8, 0xff, 0xe0, 0, 0x10];
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0];
const WEBP = [0x52, 0x49, 0x46, 0x46, 1, 2, 3, 4, 0x57, 0x45, 0x42, 0x50];

function file(bytes: number[], name: string, type: string, size = bytes.length): UploadedImage {
  return { name, type, size, bytes: Uint8Array.from(bytes) };
}
function codeOf(input: UploadedImage): string | undefined {
  try {
    validateImageUpload(input);
  } catch (error) {
    return error instanceof ImageError ? error.code : "OTHER";
  }
  return undefined;
}

describe("validateImageUpload", () => {
  test("accepts real JPEG, PNG and WebP and returns the format", () => {
    expect(validateImageUpload(file(JPEG, "a.jpg", "image/jpeg"))).toBe("jpeg");
    expect(validateImageUpload(file(PNG, "a.png", "image/png"))).toBe("png");
    expect(validateImageUpload(file(WEBP, "a.webp", "image/webp"))).toBe("webp");
  });

  test("a missing type falls back to the extension", () => {
    expect(validateImageUpload(file(JPEG, "Foto.JPEG", ""))).toBe("jpeg");
    expect(codeOf(file(JPEG, "foto", ""))).toBe("INVALID_FILE");
  });

  test("rejects a wrong type (PDF, GIF, SVG)", () => {
    expect(codeOf(file([0x25, 0x50, 0x44, 0x46], "a.pdf", "application/pdf"))).toBe("INVALID_FILE");
    expect(codeOf(file([0x47, 0x49, 0x46, 0x38], "a.gif", "image/gif"))).toBe("INVALID_FILE");
    expect(codeOf(file([0x3c, 0x73, 0x76, 0x67], "a.svg", "image/svg+xml"))).toBe("INVALID_FILE");
  });

  test("rejects a fake extension: text or a PNG renamed to .jpg", () => {
    expect(codeOf(file([0x68, 0x65, 0x6c, 0x6c, 0x6f], "a.jpg", "image/jpeg"))).toBe("INVALID_FILE");
    expect(codeOf(file(PNG, "a.jpg", "image/jpeg"))).toBe("INVALID_FILE");
    expect(codeOf(file([0x68, 0x69], "a.jpg", ""))).toBe("INVALID_FILE");
  });

  test("rejects an empty file", () => {
    expect(codeOf(file([], "a.jpg", "image/jpeg"))).toBe("EMPTY_FILE");
  });

  test("rejects a file over 4 MB, by the claimed size or the real byte count", () => {
    expect(codeOf(file(JPEG, "a.jpg", "image/jpeg", MAX_IMAGE_BYTES + 1))).toBe("TOO_LARGE");
    const big = { name: "a.jpg", type: "image/jpeg", size: 10, bytes: new Uint8Array(MAX_IMAGE_BYTES + 1) };
    expect(codeOf(big)).toBe("TOO_LARGE");
    expect(codeOf(file(JPEG, "a.jpg", "image/jpeg", MAX_IMAGE_BYTES))).toBeUndefined();
  });

  test("a RIFF file that is not WebP (WAV) is not accepted", () => {
    expect(sniffImageFormat(Uint8Array.from([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]))).toBeNull();
  });
});
