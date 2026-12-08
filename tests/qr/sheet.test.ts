import jsQR from "jsqr";
import { decodePDFRawStream, PDFArray, PDFDocument, PDFRawStream, PrintScaling } from "pdf-lib";
import { expect, it } from "vitest";
import { renderQrSheet } from "@/features/qr/sheet";

const siteUrl = "https://guide.example.org";
const points = (mm: number) => mm * 72 / 25.4;

function decodeSymbol(modules: [number, number][], size: number) {
  const modulePixels = 6;
  const quietZone = 4;
  const width = (size + 2 * quietZone) * modulePixels;
  const rgba = new Uint8ClampedArray(width * width * 4).fill(255);
  for (const [column, row] of modules) {
    for (let y = 0; y < modulePixels; y++) {
      for (let x = 0; x < modulePixels; x++) {
        const index = ((row + quietZone) * modulePixels + y) * width + (column + quietZone) * modulePixels + x;
        rgba.fill(0, index * 4, index * 4 + 3);
      }
    }
  }
  return jsQR(rgba, width, width)?.data;
}

it("paginates all QR labels onto A4 with 50 mm scannable symbols and cut lines", async () => {
  const places = Array.from({ length: 13 }, (_, index) => ({
    title: "TODO Çığ İşi - Örnek Yapı",
    slug: `ornek-yapi-${index}`,
  }));
  const pdf = await PDFDocument.load(await renderQrSheet(places, siteUrl));
  expect(pdf.getPageCount()).toBe(2);
  expect(pdf.catalog.getOrCreateViewerPreferences().getPrintScaling()).toBe(PrintScaling.None);

  const urls: (string | undefined)[] = [];
  for (const [index, page] of pdf.getPages().entries()) {
    expect(page.getWidth()).toBeCloseTo(points(210));
    expect(page.getHeight()).toBeCloseTo(points(297));
    const content = page.node.Contents();
    if (!(content instanceof PDFArray)) throw new Error("Expected page content streams");
    const operators = content.asArray().map((reference) => pdf.context.lookup(reference))
      .filter((stream) => stream instanceof PDFRawStream)
      .map((stream) => Buffer.from(decodePDFRawStream(stream).decode()).toString("ascii"))
      .join("\n");
    const labels = index === 0 ? 12 : 1;
    expect(operators.match(/^\[2 2\] 0 d$/gm)).toHaveLength(labels);
    expect(operators.match(/^BT$/gm)).toHaveLength(labels * 2);

    // Each filled QR path has one unit square per dark module and a uniform scale.
    const symbols = [...operators.matchAll(/^([\d.]+) 0 0 -[\d.]+ 0 0 cm\r?\n0 g\r?\n([\s\S]+?)^f$/gm)];
    expect(symbols).toHaveLength(labels);
    for (const [, scale, path] of symbols) {
      const modules = [...path.matchAll(/^(\d+) (\d+) m$/gm)]
        .map(([, x, y]): [number, number] => [Number(x), Number(y)]);
      const size = Math.max(...modules.map(([x, y]) => Math.max(x, y))) + 1;
      expect((size + 8) * Number(scale)).toBeCloseTo(points(50));
      urls.push(decodeSymbol(modules, size));
    }
  }
  expect(urls).toEqual(places.map(({ slug }) => `${siteUrl}/p/${slug}`));
});
