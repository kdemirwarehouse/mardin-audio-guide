import { describe, expect, it, vi } from "vitest";
import { dbTarget, decideMigrate, runMigrateStep } from "./migrate";

const SECRET = "postgres://user:s3cret-pass@db.example.neon.tech/neondb";
const DEV_POOLED = "postgres://u:devpass@ep-dev-123-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const DEV_DIRECT = "postgres://u:devpass@ep-dev-123.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const PROD_DIRECT = "postgres://u:prodpass@ep-prod-999.eu-central-1.aws.neon.tech/neondb?sslmode=require";
const preview = { VERCEL: "1", VERCEL_ENV: "preview", DIRECT_URL: DEV_DIRECT, DATABASE_URL: DEV_POOLED };
const production = { VERCEL: "1", VERCEL_ENV: "production", DIRECT_URL: SECRET };

describe("decideMigrate", () => {
  it.each([
    ["an empty environment (local)", {}],
    ["VERCEL=0", { ...production, VERCEL: "0" }],
    ["VERCEL unset but everything else set (CI)", { VERCEL_ENV: "production", DIRECT_URL: SECRET }],
    ["a Vercel development build", { ...production, VERCEL_ENV: "development" }],
    ["a preview without DIRECT_URL (the normal case)", { VERCEL: "1", VERCEL_ENV: "preview" }],
    ["a preview with a blank DIRECT_URL", { VERCEL: "1", VERCEL_ENV: "preview", DIRECT_URL: "  ", DATABASE_URL: DEV_POOLED }],
    ["CI without DIRECT_URL", { VERCEL_ENV: "production" }],
  ])("skips for %s", (_name, env) => {
    expect(decideMigrate(env)).toMatchObject({ action: "skip" });
  });

  it.each([
    ["no DIRECT_URL", { VERCEL: "1", VERCEL_ENV: "production" }],
    ["an empty DIRECT_URL", { ...production, DIRECT_URL: "" }],
    ["a blank DIRECT_URL", { ...production, DIRECT_URL: "   " }],
  ])("fails a Vercel production build with %s", (_name, env) => {
    expect(decideMigrate(env)).toEqual({ action: "fail", message: "DIRECT_URL is required for Vercel production builds, see docs/deploy.md" });
  });

  it("runs only for Vercel production with a DIRECT_URL", () => {
    expect(decideMigrate(production)).toEqual({ action: "run", label: "Vercel production" });
  });

  it("gives a reason that names what is different", () => {
    expect(decideMigrate({})).toMatchObject({ reason: expect.stringContaining("not on Vercel") });
    expect(decideMigrate({ VERCEL: "1", VERCEL_ENV: "preview" })).toMatchObject({ reason: expect.stringContaining("preview") });
  });

  it("keeps production exactly as before", () => {
    // A production build ignores the preview guard: no DATABASE_URL needed, no PRODUCTION_DB_HOST needed.
    expect(decideMigrate(production)).toEqual({ action: "run", label: "Vercel production" });
    expect(decideMigrate({ ...production, DATABASE_URL: DEV_POOLED })).toEqual({ action: "run", label: "Vercel production" });
  });
});

describe("decideMigrate on a Vercel preview with DIRECT_URL (T28)", () => {
  it("runs when DIRECT_URL is the unpooled twin of the DATABASE_URL the preview serves", () => {
    expect(decideMigrate(preview)).toEqual({ action: "run", label: "Vercel preview" });
  });

  it("runs when the production host is declared and differs", () => {
    const env = { ...preview, PRODUCTION_DB_HOST: "ep-prod-999.eu-central-1.aws.neon.tech" };
    expect(decideMigrate(env)).toEqual({ action: "run", label: "Vercel preview" });
  });

  it.each([
    ["DIRECT_URL is another database than DATABASE_URL", { ...preview, DIRECT_URL: PROD_DIRECT }],
    ["DATABASE_URL is missing", { ...preview, DATABASE_URL: undefined }],
    ["DIRECT_URL is not a URL", { ...preview, DIRECT_URL: "not a url" }],
    ["both strings are the declared production host", { ...preview, DIRECT_URL: PROD_DIRECT, DATABASE_URL: PROD_DIRECT.replace("ep-prod-999", "ep-prod-999-pooler"), PRODUCTION_DB_HOST: "ep-prod-999.eu-central-1.aws.neon.tech" }],
    ["the declared production host is given in its pooled form", { ...preview, PRODUCTION_DB_HOST: "ep-dev-123-pooler.eu-central-1.aws.neon.tech" }],
  ])("fails the build when %s", (_name, env) => {
    expect(decideMigrate(env)).toMatchObject({ action: "fail", message: expect.stringMatching(/^preview migration refused, .* see docs\/deploy\.md$/) });
  });

  it("never puts a connection string or password into a message", () => {
    const decision = decideMigrate({ ...preview, DIRECT_URL: PROD_DIRECT });
    expect(JSON.stringify(decision)).not.toMatch(/prodpass|devpass|ep-prod|ep-dev|postgres:/);
  });

  it("the runner starts the migration for a good preview and nothing for a refused one", () => {
    const run = vi.fn(() => 0);
    const log = vi.fn();
    expect(runMigrateStep({ env: preview, run, log })).toBe(0);
    expect(run).toHaveBeenCalledTimes(1);
    expect(log).toHaveBeenCalledWith("prisma migrate deploy: running (Vercel preview)");

    const run2 = vi.fn(() => 0);
    expect(runMigrateStep({ env: { ...preview, DIRECT_URL: PROD_DIRECT }, run: run2, log: vi.fn() })).toBe(1);
    expect(run2).not.toHaveBeenCalled();
  });
});

describe("dbTarget", () => {
  it("treats the pooled and the direct string of one branch as the same database", () => {
    expect(dbTarget(DEV_POOLED)).toBe(dbTarget(DEV_DIRECT));
    expect(dbTarget(DEV_DIRECT)).not.toBe(dbTarget(PROD_DIRECT));
  });
  it("returns null for blanks and non-URLs", () => {
    expect(dbTarget(undefined)).toBeNull();
    expect(dbTarget("")).toBeNull();
    expect(dbTarget("nope")).toBeNull();
  });
});

describe("runMigrateStep", () => {
  it("stops the build with exit 1 and starts nothing when production has no DIRECT_URL", () => {
    const run = vi.fn(() => 0);
    const log = vi.fn();
    expect(runMigrateStep({ env: { VERCEL: "1", VERCEL_ENV: "production" }, run, log })).toBe(1);
    expect(run).not.toHaveBeenCalled();
    expect(log).toHaveBeenCalledTimes(1);
    expect(log.mock.calls[0][0]).toBe("prisma migrate deploy: FAILED, DIRECT_URL is required for Vercel production builds, see docs/deploy.md");
  });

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
    runMigrateStep({ env: { ...env, DIRECT_URL: " " }, run: () => 0, log });
    const printed = log.mock.calls.map((call) => call[0]).join("\n");
    for (const value of [SECRET, "s3cret-pass", "another-secret", "top-secret-value"]) expect(printed).not.toContain(value);
  });
});
