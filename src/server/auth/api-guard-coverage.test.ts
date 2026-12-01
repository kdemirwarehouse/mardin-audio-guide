import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, test } from "vitest";

// Guard against forgetting the check: every HTTP method exported by a route under src/app/api/admin must be
// written as `export const METHOD = withAdmin(...)`. The proxy also filters /api/admin/*, but it is not the real lock.
const ADMIN_API_DIR = path.resolve(import.meta.dirname, "../../app/api/admin");
const METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS"];

function findRouteFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    if (statSync(full).isDirectory()) return findRouteFiles(full);
    return /^route\.(ts|tsx|js|jsx)$/.test(name) ? [full] : [];
  });
}

const routeFiles = findRouteFiles(ADMIN_API_DIR);

describe("/api/admin/* route guard coverage", () => {
  test("finds at least one admin route (so this test cannot pass vacuously)", () => {
    expect(routeFiles.length).toBeGreaterThan(0);
  });

  test.each(routeFiles.map((file) => [path.relative(ADMIN_API_DIR, file), file]))("%s uses withAdmin", (_name, file) => {
    const source = readFileSync(file, "utf8");
    const alternation = METHODS.join("|");

    // Any export form of an HTTP method: `export function GET`, `export const GET`, `export { GET }`, `export default`.
    const exported = new Set<string>();
    for (const match of source.matchAll(new RegExp(`export\\s+(?:async\\s+)?(?:function|const)\\s+(${alternation})\\b`, "g"))) {
      exported.add(match[1]);
    }
    for (const match of source.matchAll(/export\s*\{([^}]*)\}/g)) {
      for (const method of METHODS) if (new RegExp(`\\b${method}\\b`).test(match[1])) exported.add(method);
    }
    expect(source, "route must not use `export default`").not.toMatch(/export\s+default/);
    expect(exported.size, "route exports no HTTP method").toBeGreaterThan(0);

    for (const method of exported) {
      expect(source, `${method} must be declared as \`export const ${method} = withAdmin(\``).toMatch(
        new RegExp(`export\\s+const\\s+${method}\\s*=\\s*withAdmin\\s*[<(]`),
      );
    }
  });
});
