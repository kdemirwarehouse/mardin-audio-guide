import { describe, expect, it, vi } from "vitest";
import { decideMigrate, runMigrateStep } from "./migrate";

const SECRET = "postgres://user:s3cret-pass@db.example.neon.tech/neondb";
const production = { VERCEL: "1", VERCEL_ENV: "production", DIRECT_URL: SECRET };

describe("decideMigrate", () => {
  it.each([
    ["an empty environment (local)", {}],
    ["VERCEL=0", { ...production, VERCEL: "0" }],
    ["VERCEL unset but everything else set (CI)", { VERCEL_ENV: "production", DIRECT_URL: SECRET }],
    ["a Vercel preview", { ...production, VERCEL_ENV: "preview" }],
    ["a Vercel development build", { ...production, VERCEL_ENV: "development" }],
    ["production without DIRECT_URL", { VERCEL: "1", VERCEL_ENV: "production" }],
    ["production with an empty DIRECT_URL", { ...production, DIRECT_URL: "" }],
    ["production with a blank DIRECT_URL", { ...production, DIRECT_URL: "   " }],
  ])("skips for %s", (_name, env) => {
    expect(decideMigrate(env)).toMatchObject({ run: false });
  });

  it("runs only for Vercel production with a DIRECT_URL", () => {
    expect(decideMigrate(production)).toEqual({ run: true });
  });

  it("gives a reason that names the missing piece", () => {
    expect(decideMigrate({})).toMatchObject({ reason: expect.stringContaining("not on Vercel") });
    expect(decideMigrate({ ...production, VERCEL_ENV: "preview" })).toMatchObject({ reason: expect.stringContaining("preview") });
    expect(decideMigrate({ ...production, DIRECT_URL: "" })).toMatchObject({ reason: expect.stringContaining("DIRECT_URL") });
  });
});

describe("runMigrateStep", () => {
  it("logs one line, starts nothing and continues when skipped", () => {
    const run = vi.fn(() => 0);
    const log = vi.fn();
    expect(runMigrateStep({ env: {}, run, log })).toBe(0);
    expect(run).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatch(/^prisma migrate deploy: skipped/);
  });

  it("runs the migration once in production and passes success on", () => {
    const run = vi.fn(() => 0);
    const log = vi.fn();
    expect(runMigrateStep({ env: production, run, log })).toBe(0);
    expect(run).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toMatch(/running/);
  });

  it("returns a non-zero exit code so the build stops", () => {
    const log = vi.fn();
    expect(runMigrateStep({ env: production, run: () => 1, log })).toBe(1);
    expect(log.mock.calls.at(-1)?.[0]).toMatch(/FAILED with exit code 1/);
  });

  it("never prints an environment value", () => {
    const log = vi.fn();
    const env = { ...production, DATABASE_URL: "postgres://other:another-secret@host/db", AUTH_SECRET: "top-secret-value" };
    runMigrateStep({ env, run: () => 1, log });
    runMigrateStep({ env: { ...env, VERCEL_ENV: "preview" }, run: () => 0, log });
    runMigrateStep({ env: { ...env, DIRECT_URL: "" }, run: () => 0, log });
    const printed = log.mock.calls.map((call) => call[0]).join("\n");
    for (const value of [SECRET, "s3cret-pass", "another-secret", "top-secret-value"]) expect(printed).not.toContain(value);
  });
});
