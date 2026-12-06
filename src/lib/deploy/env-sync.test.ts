// Keeps three things in step: the env keys the code reads, the manifest (env-keys.ts) and .env.example.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ENV_KEYS, SYSTEM_ENV_KEYS } from "./env-keys";

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "generated" ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

/** Keys read as `process.env.X`, `env.X` or `env["X"]` outside tests. Anything shaped like AUTH_SECRET counts. */
function keysReadByCode(): Set<string> {
  const files = [...sourceFiles("src"), "prisma.config.ts"];
  const found = new Set<string>();
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    for (const match of text.matchAll(/\benv(?:\.|\["|\?\.)([A-Z][A-Z0-9_]+)/g)) found.add(match[1]);
  }
  return found;
}

const manifestKeys = new Set(ENV_KEYS.map((entry) => entry.key));

describe("environment variable bookkeeping", () => {
  it("lists every key the code reads in the manifest (or marks it as a system variable)", () => {
    const unknown = [...keysReadByCode()].filter((key) => !manifestKeys.has(key) && !SYSTEM_ENV_KEYS.includes(key));
    expect(unknown, "add these to src/lib/deploy/env-keys.ts and .env.example").toEqual([]);
  });

  it("has no manifest key that the code never reads", () => {
    const read = keysReadByCode();
    const unused = [...manifestKeys].filter((key) => !read.has(key));
    expect(unused, "remove these from env-keys.ts and .env.example").toEqual([]);
  });

  it("documents every manifest key in .env.example, and keeps its values empty (no secrets)", () => {
    const example = readFileSync(".env.example", "utf8");
    for (const key of manifestKeys) {
      expect(example, `${key} missing from .env.example`).toMatch(new RegExp(`^${key}=`, "m"));
    }
    for (const line of example.split(/\r?\n/)) {
      const match = /^([A-Z][A-Z0-9_]+)="(.*)"$/.exec(line);
      if (match && match[1] !== "NEXT_PUBLIC_SITE_URL") expect(match[2], `${match[1]} must be empty in .env.example`).toBe("");
    }
  });

  it("does not list a system variable as something a person configures", () => {
    for (const key of SYSTEM_ENV_KEYS) expect(manifestKeys.has(key)).toBe(false);
  });
});
