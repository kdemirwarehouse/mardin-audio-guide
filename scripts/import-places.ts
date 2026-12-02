import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

import { config } from "dotenv";

import { getDb, isDatabaseConfigured } from "../src/lib/db";
import { importPlace } from "./import/persist";
import { parsePlaceFile } from "./import/schema";

async function readPlace(filename: string) {
  const contents = await readFile(filename, "utf8").catch(() => {
    throw new Error(`${filename}: cannot read file`);
  });
  return parsePlaceFile(filename, contents);
}

async function main() {
  const args = process.argv.slice(2);
  const seed = args[0] === "--seed" && args.length === 1;
  const force = args[0] === "--force" && args.length === 1;
  if (args.length > 0 && !seed && !force) {
    throw new Error("Usage: npm run import [-- --seed | -- --force]");
  }
  if (seed && (process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production")) {
    throw new Error("The example seed is for development only");
  }

  const directory = "data/places";
  const files = seed
    ? ["prisma/seed/ornek-yapi.json"]
    : (await readdir(directory, { withFileTypes: true }).catch(() => {
        throw new Error(`${directory}: cannot read directory`);
      }))
        .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
        .map((entry) => join(directory, entry.name))
        .sort();

  const seen = new Map<string, string>();
  const places = [];
  for (const filename of files) {
    const place = await readPlace(filename);
    const previous = seen.get(place.slug);
    if (previous) {
      throw new Error(`${filename}: duplicate slug "${place.slug}" (already in ${previous})`);
    }
    seen.set(place.slug, filename);
    places.push({ filename, place });
  }

  if (places.length === 0) {
    console.log(`No JSON files in ${directory}`);
    return;
  }

  config({ path: ".env.local", quiet: true });
  if (!isDatabaseConfigured()) {
    throw new Error("DATABASE_URL is required in the environment or .env.local");
  }

  const db = (() => {
    try {
      return getDb();
    } catch {
      throw new Error("Unable to initialize the database connection");
    }
  })();
  const skipped: string[] = [];
  try {
    for (const { filename, place } of places) {
      const result = await importPlace(db, place, force).catch(() => {
        throw new Error(`${filename}: database write failed. Check the connection and applied migrations`);
      });
      if (result.outcome === "skipped") {
        skipped.push(place.slug);
        continue;
      }
      if (result.previousStatus === "PUBLISHED") {
        console.warn(`UYARI: --force ile yayından kaldırıldı: ${place.slug} (PUBLISHED → DRAFT)`);
      } else if (result.previousStatus === "IN_REVIEW") {
        console.warn(`UYARI: --force ile incelemeden çıkarıldı: ${place.slug} (IN_REVIEW → DRAFT)`);
      }
      console.log(`Imported ${place.slug} as DRAFT (${filename})`);
    }
  } finally {
    await db.$disconnect().catch(() => {
      console.error("Unable to close the database connection");
      process.exitCode = 1;
    });
    for (const slug of skipped) {
      console.log(`yayında/incelemede olduğu için atlandı: ${slug}`);
    }
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Import failed");
  process.exitCode = 1;
});
