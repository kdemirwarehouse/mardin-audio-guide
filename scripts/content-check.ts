import { readdir, readFile } from "node:fs/promises";

import { checkPlaceFile, type SourceLocation } from "./content-check/validate";

const directory = "data/places";

async function main() {
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => {
    throw new Error("İçerik klasörü okunamadı.");
  });
  const files = entries
    .filter((entry) => entry.isFile() && entry.name.endsWith(".json"))
    .map((entry) => `${directory}/${entry.name}`)
    .sort();
  const slugs = new Map<string, SourceLocation>();
  let errors = 0;
  let warnings = 0;

  for (const file of files) {
    const text = await readFile(file, "utf8").catch(() => null);
    if (text === null) {
      console.error(`${file}:1 Hata: Dosya okunamadı.`);
      errors++;
      continue;
    }

    for (const { line, severity, field, message } of checkPlaceFile(file, text, slugs)) {
      const location = `${file}:${line}`;
      const detail = field ? ` [${field}]` : "";
      if (severity === "error") {
        console.error(`${location} Hata${detail}: ${message}`);
        errors++;
      } else {
        console.warn(`${location} Uyarı${detail}: ${message}`);
        warnings++;
      }
    }
  }

  console.log(`${files.length} JSON dosyası denetlendi. ${errors} hata, ${warnings} uyarı.`);
  process.exitCode = errors ? 1 : 0;
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "İçerik denetimi tamamlanamadı.";
  console.error(`${directory}:1 Hata: ${message}`);
  process.exitCode = 1;
});
