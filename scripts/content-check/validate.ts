import { basename } from "node:path";

import { visit, type JSONPath } from "jsonc-parser";
import { z } from "zod";

import { placeSchema } from "../import/schema";
import { isInMardin } from "./mardin-boundary";
import { proseWarnings } from "./prose";

export type SourceLocation = { file: string; line: number };

type Diagnostic = {
  line: number;
  severity: "error" | "warning";
  field: string;
  message: string;
};

const turkishError = z.locales.tr().localeError;
const placeholder = /(?<![\p{L}\p{N}])(?:TODO|Lorem\s+ipsum)(?![\p{L}\p{N}])/iu;

function fieldName(path: JSONPath) {
  return path.map((part, index) => {
    if (typeof part === "number") return `[${part}]`;
    if (!/^[a-z][a-z0-9_]*$/i.test(part)) return `[${JSON.stringify(part)}]`;
    return index === 0 ? part : `.${part}`;
  }).join("");
}

export function checkPlaceFile(file: string, input: string, slugs: Map<string, SourceLocation>) {
  const text = input.replace(/^\uFEFF/, "");
  const diagnostics: Diagnostic[] = [];
  const lines = new Map<string, number>();
  let syntaxLine: number | undefined;

  function lineFor(path: JSONPath): number {
    const line = lines.get(JSON.stringify(path));
    if (line !== undefined) return line;
    // Eksik bir alanın kendi satırı yoktur. En yakın üst alanı göster.
    return path.length ? lineFor(path.slice(0, -1)) : 1;
  }

  function report(severity: Diagnostic["severity"], path: JSONPath, message: string, line = lineFor(path)) {
    diagnostics.push({ line, severity, field: fieldName(path), message });
  }

  function checkPlaceholder(value: unknown, path: JSONPath, line: number) {
    if (typeof value === "string" && placeholder.test(value)) {
      report("error", path, "TODO veya Lorem ipsum yer tutucusunu kaldırın.", line);
    }
  }

  function recordLine(_offset: number, _length: number, line: number, _column: number, path: () => JSONPath) {
    lines.set(JSON.stringify(path()), line + 1);
  }

  visit(text, {
    onObjectBegin: recordLine,
    onArrayBegin: recordLine,
    onObjectProperty(name, _offset, _length, line, _column, parentPath) {
      const path = [...parentPath(), name];
      lines.set(JSON.stringify(path), line + 1);
      checkPlaceholder(name, path, line + 1);
    },
    onLiteralValue(value: unknown, offset, length, line, column, path) {
      recordLine(offset, length, line, column, path);
      checkPlaceholder(value, path(), line + 1);
    },
    onError(_error, _offset, _length, line) {
      syntaxLine ??= line + 1;
    },
  }, { disallowComments: true });

  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    report("error", [], "Geçersiz JSON. Dosyanın sözdizimini kontrol edin.", syntaxLine ?? 1);
    return diagnostics.sort((a, b) => a.line - b.line);
  }

  const result = placeSchema.safeParse(json, { error: turkishError });
  if (!result.success) {
    for (const issue of result.error.issues) {
      const path = issue.path as JSONPath;
      if (issue.code === "unrecognized_keys") {
        for (const key of issue.keys) {
          report("error", [...path, key], "İçe aktarma şemasında bu alan yok.");
        }
      } else if (path[0] === "slug" && issue.code === "invalid_format") {
        report("error", path, "Slug küçük ASCII harf veya rakam gruplarından oluşmalı. Grupları tek tireyle ayırın.");
      } else if (path[0] === "sources" && path.length === 1) {
        report("error", path, "En az bir kaynak içeren bir liste girin.");
      } else if (issue.code === "custom") {
        const message = path[0] === "sources"
          ? "Aynı kaynak birden fazla kez girilmiş. Konumları tek kaynakta birleştirin."
          : "Anlatım metni boş olamaz.";
        report("error", path, message);
      } else {
        report("error", path, issue.message);
      }
    }
  }

  const place = json && typeof json === "object" ? json as Record<string, unknown> : {};
  const { slug, latitude, longitude, tr } = place;
  if (typeof slug === "string") {
    const path = ["slug"];
    if (basename(file, ".json") !== slug) {
      report("error", path, "Dosya adı slug ile aynı olmalı. Beklenen ad: " + JSON.stringify(`${slug}.json`));
    }
    const previous = slugs.get(slug);
    if (previous) {
      report("error", path, `Slug daha önce ${previous.file}:${previous.line} konumunda kullanılmış.`);
    } else {
      slugs.set(slug, { file, line: lineFor(path) });
    }
  }

  for (const [field, coordinate] of [["latitude", latitude], ["longitude", longitude]] as const) {
    if (coordinate === 0) {
      report("error", [field], "Koordinat 0 olamaz. Yapının gerçek konumunu girin.");
    }
  }

  const validLatitude = typeof latitude === "number" && latitude !== 0 && Math.abs(latitude) <= 90;
  const validLongitude = typeof longitude === "number" && longitude !== 0 && Math.abs(longitude) <= 180;
  if (validLatitude && validLongitude && !isInMardin(latitude, longitude)) {
    report("warning", ["latitude"], `Koordinat (${latitude}, ${longitude}) yaklaşık Mardin il sınırının dışında. Haritada kontrol edin.`);
  }

  if (tr && typeof tr === "object") {
    const fields = tr as Record<string, unknown>;
    for (const field of ["title", "summary", "body", "period"] as const) {
      const value = fields[field];
      if (typeof value === "string" && value.trim()) {
        for (const message of proseWarnings(field, value)) {
          report("warning", ["tr", field], message);
        }
      }
    }
  }

  return diagnostics.sort((a, b) => a.line - b.line);
}
