import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "dotenv";
import { qrSheetFilename, renderQrSheet } from "../src/features/qr/sheet";
import { getQrPlaces } from "./qr-places";

async function main() {
  config({ path: [".env.local", ".env"], quiet: true });
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) throw new Error("Set NEXT_PUBLIC_SITE_URL before generating QR labels");

  const pdf = await renderQrSheet(await getQrPlaces(), siteUrl);
  const directory = "qr-output";
  const path = join(directory, qrSheetFilename);
  await mkdir(directory, { recursive: true });
  await writeFile(path, pdf);
  console.log(`Wrote ${path}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "QR sheet generation failed");
  process.exitCode = 1;
});
