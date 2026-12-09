import { spawnSync } from "node:child_process";
import { mkdir, mkdtemp, readdir, rmdir, unlink, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "vitest";

import { checkPlaceFile, type SourceLocation } from "../scripts/content-check/validate";

const filename = "data/places/deneme-yapisi.json";

function sentence(words: number) {
  return `Deneme${" sözcük".repeat(words - 1)}.`;
}

function body(words: number) {
  return Array.from({ length: Math.ceil(words / 20) }, (_, index) => sentence(Math.min(20, words - index * 20))).join(" ");
}

function fixture() {
  return {
    slug: "deneme-yapisi",
    category: "OTHER",
    // Uydurma bir yapıyı temsil eden, yuvarlak test koordinatları.
    latitude: 37.4,
    longitude: 40.9,
    origin: "HUMAN",
    tr: { title: "Deneme yapısı", summary: `${sentence(15)} ${sentence(15)}`, body: body(300), period: "Deneme dönemi" },
    sources: [{ title: "Sahte deneme kaynağı" }],
  };
}

function json(value: unknown) {
  return JSON.stringify(value, null, 2);
}

function inspect(value: unknown) {
  return checkPlaceFile(filename, json(value), new Map());
}

describe("content check", () => {
  it.each([[300, 25], [450, 40]])("accepts %i body words and %i summary words", (bodyWords, summaryWords) => {
    const place = fixture();
    place.tr.body = body(bodyWords);
    place.tr.summary = `${sentence(20)} ${sentence(summaryWords - 20)}`;
    expect(inspect(place)).toEqual([]);
  });

  it("locates invalid JSON on its physical line", () => {
    const text = '{\r\n  "slug": "deneme-yapisi",\r\n  "category": ]\r\n}';
    expect(checkPlaceFile(filename, text, new Map())).toEqual([
      { severity: "error", line: 3, field: "", message: expect.stringContaining("Geçersiz JSON") },
    ]);
  });

  it("locates nested schema errors, including missing and unrecognized fields", () => {
    const place = fixture();
    const diagnostics = inspect({ ...place, tr: { ...place.tr, title: undefined }, sources: [{ url: "geçersiz", extra: true }] });
    expect(diagnostics).toEqual([
      expect.objectContaining({ severity: "error", field: "tr.title", line: 7 }),
      expect.objectContaining({ severity: "error", field: "sources[0].title", line: 13 }),
      expect.objectContaining({ severity: "error", field: "sources[0].url", line: 14, message: expect.stringContaining("Geçersiz") }),
      expect.objectContaining({ severity: "error", field: "sources[0].extra", line: 15 }),
    ]);
  });

  it.each([undefined, []])("rejects missing or empty sources (%j)", (sources) => {
    expect(inspect({ ...fixture(), sources })).toContainEqual(expect.objectContaining({
      severity: "error", field: "sources", message: expect.stringContaining("En az bir kaynak"),
    }));
  });

  it("reports duplicate sources through the import schema", () => {
    const place = fixture();
    const source = place.sources[0];
    expect(inspect({ ...place, sources: [source, { ...source, locator: "Deneme sayfası" }] })).toContainEqual(
      expect.objectContaining({ severity: "error", field: "sources[1]", message: expect.stringContaining("Aynı kaynak") }),
    );
  });

  it("finds escaped or mixed-case placeholders on their JSON lines", () => {
    const place = fixture();
    place.tr.period = "loREM\nIPSUM";
    place.sources[0].title = "YER_TUTUCU";
    const text = "\ufeff" + json(place).replace("YER_TUTUCU", "\\u0054ODO").replaceAll("\n", "\r\n");
    expect(checkPlaceFile(filename, text, new Map())).toEqual([
      expect.objectContaining({ severity: "error", field: "tr.period", line: 11 }),
      expect.objectContaining({ severity: "error", field: "sources[0].title", line: 15 }),
    ]);
  });

  it("reports invalid slug syntax, filename mismatches and repeats across files", () => {
    expect(inspect({ ...fixture(), slug: "Deneme--yapısı" })).toEqual([
      expect.objectContaining({ severity: "error", field: "slug", line: 2, message: expect.stringContaining("ASCII") }),
      expect.objectContaining({ severity: "error", field: "slug", line: 2, message: expect.stringContaining("Dosya adı") }),
    ]);

    const slugs = new Map<string, SourceLocation>();
    checkPlaceFile(filename, json(fixture()), slugs);
    const second = checkPlaceFile("data/places/ikinci-deneme.json", json(fixture()), slugs);
    expect(second).toContainEqual(expect.objectContaining({
      severity: "error", field: "slug", line: 2, message: expect.stringContaining(`${filename}:2`),
    }));
  });

  it.each(["latitude", "longitude"])("rejects zero %s", (field) => {
    expect(inspect({ ...fixture(), [field]: 0 })).toEqual([
      expect.objectContaining({ severity: "error", field, message: expect.stringContaining("0 olamaz") }),
    ]);
  });

  it("warns about a point inside the province's bounding box but outside its polygon", () => {
    expect(inspect({ ...fixture(), latitude: 36.94, longitude: 41.8 })).toEqual([
      expect.objectContaining({ severity: "warning", field: "latitude", line: 4, message: expect.stringContaining("Mardin il sınırı") }),
    ]);
  });

  it.each([[299, 24], [451, 41]])("warns about %i body words and %i summary words", (bodyWords, summaryWords) => {
    const place = fixture();
    place.tr.body = body(bodyWords);
    place.tr.summary = `${sentence(20)} ${sentence(summaryWords - 20)}`;
    expect(inspect(place)).toEqual([
      expect.objectContaining({ severity: "warning", field: "tr.summary", line: 9, message: expect.stringContaining("25–40") }),
      expect.objectContaining({ severity: "warning", field: "tr.body", line: 10, message: expect.stringContaining("300–450") }),
    ]);
  });

  it("counts long sentences even with abbreviations and reports the narration patterns", () => {
    const place = fixture();
    place.tr.summary = `${sentence(25)} ${sentence(14).slice(0, -1)} M.Ö. Deneme${" sözcük".repeat(10)}!`;
    place.tr.period = "XL. yüzyıl, 9201-9203, 9204–9205. M.S. vb. örn. %5 No: 3";
    const diagnostics = inspect(place);
    expect(diagnostics).toContainEqual(expect.objectContaining({
      severity: "warning", field: "tr.summary", line: 9, message: expect.stringContaining("2. cümle 26 kelime"),
    }));
    expect(diagnostics).not.toContainEqual(expect.objectContaining({ message: expect.stringContaining("1. cümle") }));
    for (const token of ["Roma rakamı", "tireyle", "M.S.", "vb.", "örn.", "%", "No:"]) {
      expect(diagnostics).toContainEqual(expect.objectContaining({
        severity: "warning", field: "tr.period", line: 11, message: expect.stringContaining(token),
      }));
    }
  });
});

it("runs the CLI on local fixtures and exits 1 only when there are errors", async () => {
  const root = await mkdtemp(join(tmpdir(), "mardin-content-check-"));
  const data = join(root, "data");
  const places = join(data, "places");
  const tsx = createRequire(import.meta.url).resolve("tsx/cli");
  const script = fileURLToPath(new URL("../scripts/content-check.ts", import.meta.url));
  const run = () => spawnSync(process.execPath, [tsx, script], { cwd: root, encoding: "utf8", timeout: 8_000 });

  await mkdir(places, { recursive: true });
  try {
    const empty = run();
    expect(empty.status).toBe(0);
    expect(empty.stdout).toContain("0 JSON dosyası denetlendi. 0 hata, 0 uyarı.");

    await writeFile(join(places, "deneme-yapisi.json"), json({ ...fixture(), latitude: 10 }));
    await writeFile(join(places, "yoksay.txt"), "TODO");
    const warned = run();
    expect(warned.status).toBe(0);
    expect(warned.stderr).toContain(`${filename}:4 Uyarı [latitude]`);
    expect(warned.stdout).toContain("1 JSON dosyası denetlendi. 0 hata, 1 uyarı.");

    await writeFile(join(places, "bozuk-deneme.json"), "{\n  ]\n}");
    const failed = run();
    expect(failed.status).toBe(1);
    expect(failed.stderr).toContain("data/places/bozuk-deneme.json:2 Hata: Geçersiz JSON");
    expect(failed.stderr).toContain(`${filename}:4 Uyarı [latitude]`);
    expect(failed.stdout).toContain("2 JSON dosyası denetlendi. 1 hata, 1 uyarı.");
  } finally {
    for (const file of await readdir(places)) await unlink(join(places, file));
    await rmdir(places);
    await rmdir(data);
    await rmdir(root);
  }
}, 30_000);
