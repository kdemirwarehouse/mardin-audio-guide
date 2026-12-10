// Checks the data move of migration 20261210200000_place_images (T27, ADR-027) against a real Postgres.
//
// It only runs when MIGRATION_TEST_DATABASE_URL is set (a throwaway or dev database; nothing is kept: everything happens in
// one transaction that is rolled back, inside a temporary schema). Without the variable the tests are skipped, so CI without a
// database stays green.   Run:  MIGRATION_TEST_DATABASE_URL=<url> npx vitest run src/server/gallery/migration.test.ts
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Pool, neonConfig, type PoolClient } from "@neondatabase/serverless";
import { afterAll, beforeAll, describe, expect, test } from "vitest";

const url = process.env.MIGRATION_TEST_DATABASE_URL;
const sql = readFileSync(join(process.cwd(), "prisma/migrations/20261210200000_place_images/migration.sql"), "utf8");

describe.skipIf(!url)("migration place_images: the single cover moves to position 0", () => {
  let pool: Pool;
  let client: PoolClient;

  beforeAll(async () => {
    // `ws` ships no types and is only needed here (Node has no WebSocket for the Neon driver in this setup).
    const { default: ws } = (await import("ws" as string)) as { default: typeof WebSocket };
    neonConfig.webSocketConstructor = ws;
    pool = new Pool({ connectionString: url });
    client = await pool.connect();
    await client.query("BEGIN");
    await client.query('CREATE SCHEMA mig_test_t27; SET LOCAL search_path TO mig_test_t27');
    // The tables as they were before the migration (only the columns it reads).
    await client.query(`
      CREATE TABLE "Place" ("id" TEXT PRIMARY KEY, "coverImageUrl" TEXT, "coverImageCredit" TEXT, "coverImageSourceUrl" TEXT);
      CREATE TABLE "PlaceTranslation" ("id" TEXT PRIMARY KEY, "placeId" TEXT NOT NULL, "locale" TEXT NOT NULL, "coverImageAlt" TEXT);
      INSERT INTO "Place" VALUES
        ('p-with', 'https://x.public.blob.vercel-storage.com/covers/a.webp', 'Foto: A, CC BY 4.0', 'https://commons.wikimedia.org/wiki/File:A.jpg'),
        ('p-nocredit', 'https://x.public.blob.vercel-storage.com/covers/b.webp', NULL, NULL),
        ('p-none', NULL, NULL, NULL);
      INSERT INTO "PlaceTranslation" VALUES
        ('t1', 'p-with', 'tr', 'Taş cephe'),
        ('t2', 'p-with', 'en', 'Stone facade'),
        ('t3', 'p-nocredit', 'tr', '   '),
        ('t4', 'p-none', 'tr', 'Alt metin ama fotoğraf yok');
    `);
    await client.query(sql);
  });

  afterAll(async () => {
    await client?.query("ROLLBACK");
    client?.release();
    await pool?.end();
  });

  test("a place with a cover gets one photo at position 0 with its credit and source link", async () => {
    const { rows } = await client.query('SELECT "placeId", "position", "url", "credit", "sourceUrl" FROM "PlaceImage" ORDER BY "placeId"');
    expect(rows).toEqual([
      { placeId: "p-nocredit", position: 0, url: "https://x.public.blob.vercel-storage.com/covers/b.webp", credit: "", sourceUrl: null },
      { placeId: "p-with", position: 0, url: "https://x.public.blob.vercel-storage.com/covers/a.webp", credit: "Foto: A, CC BY 4.0", sourceUrl: "https://commons.wikimedia.org/wiki/File:A.jpg" },
    ]);
  });

  test("a place without a cover gets no photo", async () => {
    const { rows } = await client.query('SELECT 1 FROM "PlaceImage" WHERE "placeId" = \'p-none\'');
    expect(rows).toHaveLength(0);
  });

  test("the alt texts of every language move with the photo; blank ones and those of photo-less places do not", async () => {
    const { rows } = await client.query(
      'SELECT i."placeId", a."locale", a."text" FROM "PlaceImageAlt" a JOIN "PlaceImage" i ON i."id" = a."imageId" ORDER BY a."locale"',
    );
    expect(rows).toEqual([
      { placeId: "p-with", locale: "en", text: "Stone facade" },
      { placeId: "p-with", locale: "tr", text: "Taş cephe" },
    ]);
  });

  test("the old columns are left in place", async () => {
    const { rows } = await client.query('SELECT "coverImageUrl" FROM "Place" WHERE "id" = \'p-with\'');
    expect(rows[0]).toEqual({ coverImageUrl: "https://x.public.blob.vercel-storage.com/covers/a.webp" });
  });
});
