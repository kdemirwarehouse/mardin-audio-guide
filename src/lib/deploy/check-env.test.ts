import { describe, expect, it } from "vitest";
import { checkEnv, formatReport } from "./check-env";
import { ENV_KEYS, TARGETS } from "./env-keys";

const FULL_PRODUCTION = {
  DATABASE_URL: "x",
  DIRECT_URL: "x",
  BLOB_READ_WRITE_TOKEN: "x",
  AUTH_SECRET: "x",
  AUTH_GITHUB_ID: "x",
  AUTH_GITHUB_SECRET: "x",
  ADMIN_EMAILS: "x",
  TRANSLATION_API_KEY: "x",
  NEXT_PUBLIC_SITE_URL: "x",
};

const row = (result: ReturnType<typeof checkEnv>, key: string) => result.rows.find((r) => r.key === key)!;

describe("checkEnv", () => {
  it("passes a complete production environment", () => {
    const result = checkEnv(FULL_PRODUCTION, "production");
    expect(result).toMatchObject({ missingRequired: 0, unexpected: 0 });
  });

  it("lists every required production key of an empty environment as missing", () => {
    const result = checkEnv({}, "production");
    expect(result.missingRequired).toBe(ENV_KEYS.filter((k) => k.levels.production === "required").length);
    expect(row(result, "DIRECT_URL").status).toBe("missing");
    expect(row(result, "TTS_PROVIDER").status).toBe("not-set");
  });

  it("treats an empty or blank value as absent", () => {
    const result = checkEnv({ ...FULL_PRODUCTION, AUTH_SECRET: "", ADMIN_EMAILS: "   " }, "production");
    expect(row(result, "AUTH_SECRET")).toMatchObject({ present: false, status: "missing" });
    expect(row(result, "ADMIN_EMAILS")).toMatchObject({ present: false, status: "missing" });
    expect(result.missingRequired).toBe(2);
  });

  it("flags the Blob token and PRODUCTION_DB_HOST on Production, but accepts DIRECT_URL on Preview (T28)", () => {
    const result = checkEnv({ DATABASE_URL: "x", NEXT_PUBLIC_SITE_URL: "x", DIRECT_URL: "x", BLOB_READ_WRITE_TOKEN: "x" }, "preview");
    expect(result.unexpected).toBe(1);
    expect(row(result, "BLOB_READ_WRITE_TOKEN").status).toBe("unexpected");
    expect(row(result, "DIRECT_URL").status).not.toBe("unexpected");
    expect(row(checkEnv({ PRODUCTION_DB_HOST: "x" }, "production"), "PRODUCTION_DB_HOST").status).toBe("unexpected");
  });

  it("needs nothing but a database locally", () => {
    expect(checkEnv({ DATABASE_URL: "x" }, "development")).toMatchObject({ missingRequired: 0, unexpected: 0 });
  });

  it("requires TTS_API_KEY once TTS_PROVIDER is openai, in every environment", () => {
    for (const target of TARGETS) {
      const result = checkEnv({ ...FULL_PRODUCTION, TTS_PROVIDER: " OpenAI " }, target);
      expect(row(result, "TTS_API_KEY")).toMatchObject({ level: "required", status: "missing" });
    }
    expect(row(checkEnv({ ...FULL_PRODUCTION, TTS_PROVIDER: "openai", TTS_API_KEY: "k" }, "production"), "TTS_API_KEY").status).toBe("ok");
    expect(row(checkEnv({ ...FULL_PRODUCTION, TTS_PROVIDER: "mock" }, "production"), "TTS_API_KEY").status).toBe("not-set");
  });
});

describe("formatReport", () => {
  it("never prints a value, only key names and var/yok", () => {
    const secrets = { ...FULL_PRODUCTION, DATABASE_URL: "postgres://u:hunter2-pw@host/db", AUTH_SECRET: "super-secret-abc", ADMIN_EMAILS: "me@example.com", TTS_PROVIDER: "openai", TTS_API_KEY: "sk-live-zzz" };
    for (const target of TARGETS) {
      const text = formatReport(checkEnv(secrets, target)).join("\n");
      for (const value of ["hunter2-pw", "postgres://", "super-secret-abc", "me@example.com", "sk-live-zzz"]) expect(text).not.toContain(value);
      expect(text).toMatch(/DATABASE_URL\s+var/);
    }
  });

  it("says yok for an absent key and summarises the failures", () => {
    const text = formatReport(checkEnv({}, "production")).join("\n");
    expect(text).toMatch(/DIRECT_URL\s+yok\s+required\s+MISSING/);
    expect(text).toMatch(/\d+ required key\(s\) missing/);
  });
});
