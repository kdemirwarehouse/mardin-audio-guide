import sharp from "sharp";
import { describe, expect, test } from "vitest";
import { ImageError } from "./types";
import { MAX_IMAGE_WIDTH, processCoverImage } from "./process";
import { sniffImageFormat } from "./validate";

/** A JPEG with EXIF carrying GPS coordinates and camera data: the thing that must not leave the server. */
async function jpegWithGps(width: number, height: number): Promise<Uint8Array> {
  const buffer = await sharp({ create: { width, height, channels: 3, background: { r: 200, g: 120, b: 60 } } })
    .jpeg()
    .withExif({
      IFD0: { Make: "TestCam" },
      IFD3: { GPSLatitudeRef: "N", GPSLatitude: "37/1 18/1 0/1", GPSLongitudeRef: "E", GPSLongitude: "40/1 44/1 0/1" },
    })
    .toBuffer();
  return new Uint8Array(buffer);
}

describe("processCoverImage", () => {
  test("the test fixture really has EXIF with GPS (so the next test proves something)", async () => {
    const meta = await sharp(await jpegWithGps(100, 80)).metadata();
    expect(meta.exif).toBeDefined();
    expect(meta.exif!.toString("latin1")).toContain("TestCam");
  });

  test("strips all metadata, including GPS", async () => {
    const out = await processCoverImage(await jpegWithGps(100, 80));
    const meta = await sharp(out.bytes).metadata();
    expect(meta.exif).toBeUndefined();
    expect(meta.icc).toBeUndefined();
    expect(meta.xmp).toBeUndefined();
    expect(Buffer.from(out.bytes).toString("latin1")).not.toContain("TestCam");
  });

  test("outputs WebP, at most 1600 px wide, keeping the aspect ratio", async () => {
    const out = await processCoverImage(await jpegWithGps(3200, 1600));
    expect(sniffImageFormat(out.bytes)).toBe("webp");
    expect(out.width).toBe(MAX_IMAGE_WIDTH);
    expect(out.height).toBe(800);
  });

  test("never enlarges a small photo", async () => {
    const out = await processCoverImage(await jpegWithGps(640, 400));
    expect(out.width).toBe(640);
  });

  test("applies the EXIF orientation before dropping it", async () => {
    // Orientation 6 = rotated 90 degrees: a 200x100 file is shown as 100x200.
    const raw = await sharp({ create: { width: 200, height: 100, channels: 3, background: "#c80" } })
      .jpeg()
      .withMetadata({ orientation: 6 })
      .toBuffer();
    expect((await sharp(raw).metadata()).orientation).toBe(6);
    const out = await processCoverImage(new Uint8Array(raw));
    expect([out.width, out.height]).toEqual([100, 200]);
  });

  test("converts PNG, and rejects bytes sharp cannot decode", async () => {
    const png = await sharp({ create: { width: 50, height: 50, channels: 4, background: "#fff" } }).png().toBuffer();
    expect(sniffImageFormat((await processCoverImage(new Uint8Array(png))).bytes)).toBe("webp");
    await expect(processCoverImage(Uint8Array.from([0xff, 0xd8, 0xff, 1, 2, 3]))).rejects.toBeInstanceOf(ImageError);
  });
});
