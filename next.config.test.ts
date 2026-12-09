import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import nextConfig from "./next.config";

describe("outputFileTracingIncludes", () => {
  const includes = nextConfig.outputFileTracingIncludes ?? {};

  it("includes the font that the QR sheet route reads at runtime", () => {
    expect(includes["/api/admin/qr/sheet"]).toContain("./src/features/qr/fonts/NotoSans-Regular.ttf");
  });

  it("only lists files that exist (a rename must not silently break the trace)", () => {
    for (const [route, globs] of Object.entries(includes)) {
      for (const glob of globs) {
        expect(existsSync(join(process.cwd(), glob)), `${route}: ${glob}`).toBe(true);
      }
    }
  });
});
