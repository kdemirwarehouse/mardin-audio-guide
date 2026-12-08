import QRCode from "qrcode";
import sharp from "sharp";

export interface PlaceQrInput {
  slug: string;
  title: string;
  siteUrl?: string;
}

export const isQrSlug = (slug: string): boolean => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug);

export function getPlaceQrUrl(slug: string, siteUrl = process.env.NEXT_PUBLIC_SITE_URL): URL {
  if (!isQrSlug(slug)) throw new Error("Use a lowercase, hyphen-separated place slug");
  if (!siteUrl) throw new Error("Set NEXT_PUBLIC_SITE_URL before generating QR labels");

  let url: URL;
  try {
    url = new URL(siteUrl);
  } catch {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an absolute HTTP(S) URL");
  }
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.search || url.hash) {
    throw new Error("NEXT_PUBLIC_SITE_URL must be an HTTP(S) URL without credentials, a query, or a fragment");
  }

  url.pathname = `${url.pathname.replace(/\/+$/, "")}/p/${slug}`;
  return url;
}

const canvas = 600;
export const quietModules = 4;

function textLabel(text: string, baseline: number, maxSize: number, weight: number): string {
  const availableWidth = canvas - 40;
  const fontSize = Math.max(1, Math.min(maxSize, Math.floor(availableWidth / Array.from(text).length)));
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<text x="300" y="${baseline}" font-size="${fontSize}" font-weight="${weight}">${escaped}</text>`;
}

export function createPlaceQrSymbol(address: URL) {
  const { modules } = QRCode.create(address.href, { errorCorrectionLevel: "H" });
  const squares: string[] = [];

  for (let y = 0; y < modules.size; y++) {
    for (let x = 0; x < modules.size; x++) {
      if (modules.get(y, x)) squares.push(`M${x} ${y}h1v1h-1z`);
    }
  }
  return { size: modules.size, path: squares.join("") };
}

export function normalizePlaceQrTitle(title: string): string {
  const name = title.replace(/[\u0000-\u001f\u007f]+/gu, " ").replace(/\s+/gu, " ").trim();
  if (!name) throw new Error("The place needs a title for its QR label");
  return name;
}

/** Full 50 × 50 mm vector label. */
export function renderPlaceQrSvg({ slug, title, siteUrl }: PlaceQrInput): { url: string; svg: string } {
  const address = getPlaceQrUrl(slug, siteUrl);
  const name = normalizePlaceQrTitle(title);
  const { size, path } = createPlaceQrSymbol(address);
  const grid = size + 2 * quietModules;
  const region = 480;
  const scale = Math.floor(region / grid);
  const left = Math.floor((canvas - grid * scale) / 2) + quietModules * scale;
  const top = Math.floor((region - grid * scale) / 2) + quietModules * scale;

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="50mm" height="50mm" viewBox="0 0 600 600">
  <rect width="600" height="600" fill="#fff"/>
  <path fill="#000" shape-rendering="crispEdges" transform="translate(${left} ${top}) scale(${scale})" d="${path}"/>
  <g fill="#000" font-family="sans-serif" text-anchor="middle">
    ${textLabel(name, 522, 30, 700)}
    ${textLabel(address.host + address.pathname, 560, 22, 400)}
  </g>
</svg>
`;
  return { url: address.href, svg };
}

/** Full 50 × 50 mm label as vector SVG and 600 × 600 PNG. Run in Node.js. */
export async function renderPlaceQr(input: PlaceQrInput): Promise<{ url: string; svg: string; png: Buffer }> {
  const label = renderPlaceQrSvg(input);
  // Rasterize the 50 mm SVG at its target pixel size.
  const density = Math.round(canvas * 25.4 / 50);
  const png = await sharp(Buffer.from(label.svg), { density }).resize(canvas, canvas).png().toBuffer();
  return { ...label, png };
}
