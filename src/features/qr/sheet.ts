import { readFile } from "node:fs/promises";
import { join } from "node:path";
import fontkit from "@pdf-lib/fontkit";
import { breakTextIntoLines, grayscale, PDFDocument, PrintScaling, type PDFFont, type PDFPage } from "pdf-lib";
import { createPlaceQrSymbol, getPlaceQrUrl, normalizePlaceQrTitle, quietModules, type PlaceQrInput } from "./index";

export const qrSheetFilename = "mardin-qr-baski-sayfasi.pdf";

const mm = (value: number) => value * 72 / 25.4;
const pageWidth = mm(210);
const pageHeight = mm(297);
const qrSize = mm(50);
const cardWidth = mm(60);
const cardHeight = mm(66);
const gap = mm(4);
const columns = 3;
const rows = 4;
const perPage = columns * rows;
const marginX = (pageWidth - (columns * cardWidth + (columns - 1) * gap)) / 2;
const marginY = (pageHeight - (rows * cardHeight + (rows - 1) * gap)) / 2;
const textWidth = cardWidth - mm(4);
const ink = grayscale(0);

function drawCenteredText(page: PDFPage, font: PDFFont, text: string, size: number, center: number, y: number) {
  page.drawText(text, { font, size, x: center - font.widthOfTextAtSize(text, size) / 2, y, color: ink });
}

function drawCard(page: PDFPage, font: PDFFont, place: PlaceQrInput, index: number) {
  const x = marginX + (index % columns) * (cardWidth + gap);
  const top = pageHeight - marginY - Math.floor(index / columns) * (cardHeight + gap);
  const center = x + cardWidth / 2;
  const address = getPlaceQrUrl(place.slug, place.siteUrl);
  const symbol = createPlaceQrSymbol(address);
  const scale = qrSize / (symbol.size + 2 * quietModules);
  const quiet = quietModules * scale;

  page.drawRectangle({
    x, y: top - cardHeight, width: cardWidth, height: cardHeight,
    borderColor: grayscale(0.55), borderWidth: 0.35, borderDashArray: [2, 2],
  });
  // The 50 mm square includes the four-module quiet zone on each side.
  page.drawSvgPath(symbol.path, { x: center - qrSize / 2 + quiet, y: top - quiet, scale, color: ink });

  const title = normalizePlaceQrTitle(place.title);
  const widestWord = Math.max(...title.split(" ").map((word) => font.widthOfTextAtSize(word, 1)));
  let titleSize = Math.min(10.5, textWidth / widestWord);
  const wrap = () => breakTextIntoLines(title, [" "], textWidth, (text) => font.widthOfTextAtSize(text, titleSize));
  let titleLines = wrap();
  while (titleLines.length > 3) {
    titleSize *= 0.9;
    titleLines = wrap();
  }
  titleLines.forEach((line, row) => {
    drawCenteredText(page, font, line.trim(), titleSize, center, top - qrSize - mm(3.4 + row * 4));
  });
  const slugSize = Math.min(8, textWidth / font.widthOfTextAtSize(place.slug, 1));
  drawCenteredText(page, font, place.slug, slugSize, center, top - cardHeight + mm(1.7));
}

export async function renderQrSheet(places: readonly Pick<PlaceQrInput, "slug" | "title">[], siteUrl?: string) {
  if (!places.length) throw new Error("No published places found");

  const pdf = await PDFDocument.create();
  pdf.setTitle("Mardin QR baskı sayfası");
  pdf.catalog.getOrCreateViewerPreferences().setPrintScaling(PrintScaling.None);
  pdf.registerFontkit(fontkit);
  const fontBytes = await readFile(join(process.cwd(), "src/features/qr/fonts/NotoSans-Regular.ttf"));
  const font = await pdf.embedFont(fontBytes, { subset: true });

  for (let offset = 0; offset < places.length; offset += perPage) {
    const page = pdf.addPage([pageWidth, pageHeight]);
    places.slice(offset, offset + perPage).forEach((place, index) => {
      drawCard(page, font, { ...place, siteUrl }, index);
    });
  }
  return pdf.save();
}
