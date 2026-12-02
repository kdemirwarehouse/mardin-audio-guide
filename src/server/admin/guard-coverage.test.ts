import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

// Guard against forgetting the check (ADR-016 layer 2): layouts do not re-run on client navigation and the proxy is
// only a first filter, so every admin page and every server action must call requireAdmin() itself.
//  - each page.tsx under (panel)/ must call `requireAdmin(`
//  - each actions.ts under (panel)/ must be a "use server" file whose exports are all `export async function`,
//    and each of them must start with `await requireAdmin()`.
// The sign-in / sign-out actions live outside (panel)/ on purpose: they must work without a session.
const PANEL_DIR = path.resolve(import.meta.dirname, "../../app/(admin)/admin/(panel)");

function findFiles(dir: string, fileName: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return findFiles(full, fileName);
    return name === fileName ? [full] : [];
  });
}

const pages = findFiles(PANEL_DIR, "page.tsx");
const actionFiles = findFiles(PANEL_DIR, "actions.ts");
const relative = (file: string) => path.relative(PANEL_DIR, file);

describe("admin pages call requireAdmin()", () => {
  test("finds the admin pages (so this test cannot pass vacuously)", () => {
    expect(pages.length).toBeGreaterThan(0);
  });

  test.each(pages.map((file) => [relative(file), file]))("%s", (_name, file) => {
    expect(readFileSync(file, "utf8")).toMatch(/\brequireAdmin\(\)/);
  });
});

describe("admin server actions start with requireAdmin()", () => {
  test("finds the action files (so this test cannot pass vacuously)", () => {
    expect(actionFiles.length).toBeGreaterThan(0);
  });

  test.each(actionFiles.map((file) => [relative(file), file]))("%s", (_name, file) => {
    const source = readFileSync(file, "utf8");
    expect(source, "must be a server-actions module").toMatch(/^\s*(?:\/\/[^\n]*\n\s*)*["']use server["']/);

    // Every runtime export must be an async function (the only form `"use server"` allows, and the one checked below).
    const exports = [...source.matchAll(/^export\s+(?!type\b|interface\b)(\w+(?:\s+\w+)?)/gm)].map((m) => m[1]);
    expect(exports.length).toBeGreaterThan(0);
    for (const kind of exports) expect(kind, "export async function only").toMatch(/^async function$/);

    const functions = [...source.matchAll(/^export\s+async\s+function\s+(\w+)/gm)].map((m) => m[1]);
    for (const name of functions) {
      const guarded = new RegExp(
        `export\\s+async\\s+function\\s+${name}\\s*\\([^)]*\\)[^{]*\\{\\s*(?:\\/\\/[^\\n]*\\s*)*(?:const\\s+\\w+\\s*=\\s*)?await\\s+requireAdmin\\(\\)`,
      );
      expect(source, `${name} must begin with \`await requireAdmin()\``).toMatch(guarded);
    }
  });
});
