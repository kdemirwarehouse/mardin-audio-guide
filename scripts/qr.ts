import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { config } from "dotenv";

import { isQrSlug, renderPlaceQr } from "../src/features/qr";
import { getQrPlaces } from "./qr-places";

const usage = "Usage: npm run qr -- <slug> | npm run qr -- --all";

async function main() {
  const args = process.argv.slice(2);
  const [first] = args;
  if (args.length === 1 && first === "--help") {
    console.log(usage);
    return;
  }
  const slug = first === "--all" ? undefined : first;
  if (args.length > 1 || (slug && !isQrSlug(slug))) throw new Error(usage);

  config({ path: [".env.local", ".env"], quiet: true });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) throw new Error("Set NEXT_PUBLIC_SITE_URL before generating QR labels");

  const places = await getQrPlaces(slug);
  if (places.length === 0) {
    if (slug) throw new Error(`No published place found for "${slug}"`);
    console.log("No published places found");
    return;
  }

  const directory = "qr-output";
  await mkdir(directory, { recursive: true });
  for (const place of places) {
    const { svg, png } = await renderPlaceQr({ slug: place.slug, title: place.title, siteUrl });
    const basename = join(directory, place.slug);
    await writeFile(`${basename}.svg`, svg);
    await writeFile(`${basename}.png`, png);
    console.log(`Wrote ${basename}.svg and ${basename}.png`);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "QR generation failed");
  process.exitCode = 1;
});
