// The build's database step (T21-prep, ADR-021): `prisma migrate deploy` runs for a Vercel PRODUCTION build, which must
// have DIRECT_URL (without it the build fails). A Vercel PREVIEW build migrates only when DIRECT_URL is set there AND the
// target is provably the database that preview serves, never production (T28). Everywhere else (your machine, CI) it is
// skipped with one line, so `npm run build` still passes without a database (ADR-013). No function here ever prints an
// environment value.
type Env = Record<string, string | undefined>;

export type MigrateDecision =
  | { action: "run"; label: string }
  | { action: "skip"; reason: string }
  | { action: "fail"; message: string };

/**
 * Which database a connection string points at: host (Neon's `-pooler` suffix removed, so the pooled and the direct string
 * of one branch compare equal), port and database name. `null` when it is not a URL. Never logged.
 */
export function dbTarget(url: string | undefined): string | null {
  if (!url?.trim()) return null;
  try {
    const u = new URL(url.trim());
    const host = u.hostname.toLowerCase().replace(/-pooler(?=\.)/, "");
    return host ? `${host}:${u.port || "5432"}${u.pathname}` : null;
  } catch {
    return null;
  }
}

const hostOf = (target: string | null) => target?.split(":")[0] ?? null;

/** Preview safety: DIRECT_URL may migrate only the database this preview serves, and never the production host. */
function previewGuard(env: Env): string | null {
  const direct = dbTarget(env.DIRECT_URL);
  const app = dbTarget(env.DATABASE_URL);
  if (!direct) return "DIRECT_URL is not a database URL";
  if (!app) return "DATABASE_URL is missing or not a database URL, so the target cannot be checked";
  if (direct !== app) return "DIRECT_URL points at a different database than DATABASE_URL";
  const production = env.PRODUCTION_DB_HOST?.trim().toLowerCase().replace(/-pooler(?=\.)/, "");
  if (production && (hostOf(direct) === production || hostOf(app) === production)) return "the database host is the production host (PRODUCTION_DB_HOST)";
  return null;
}

/** Pure decision: run the migrations, skip them, or fail the build. Checks run from the widest "skip" to the narrowest. */
export function decideMigrate(env: Env): MigrateDecision {
  if (env.VERCEL !== "1") return { action: "skip", reason: "not on Vercel, so local or CI" };
  if (env.VERCEL_ENV === "preview") {
    if (!env.DIRECT_URL?.trim()) return { action: "skip", reason: "Vercel preview without DIRECT_URL" };
    // A preview migrates only a database it can prove is its own; a wrong target stops the build instead of touching it.
    const problem = previewGuard(env);
    if (problem) return { action: "fail", message: `preview migration refused, ${problem}, see docs/deploy.md` };
    return { action: "run", label: "Vercel preview" };
  }
  if (env.VERCEL_ENV !== "production") return { action: "skip", reason: "Vercel development deployment, only production and preview migrate" };
  // A production build without DIRECT_URL would ship new code on an unmigrated (possibly empty) database, so it stops here.
  if (!env.DIRECT_URL?.trim()) return { action: "fail", message: "DIRECT_URL is required for Vercel production builds, see docs/deploy.md" };
  return { action: "run", label: "Vercel production" };
}

export interface MigrateStepOptions {
  env: Env;
  /** Runs `prisma migrate deploy` and returns its exit code. Injected so tests never start a process. */
  run: () => number;
  log: (line: string) => void;
}

/** Logs one line, runs the migration when due, and returns the exit code the build should end with (0 = continue). */
export function runMigrateStep({ env, run, log }: MigrateStepOptions): number {
  const decision = decideMigrate(env);
  if (decision.action === "fail") {
    log(`prisma migrate deploy: FAILED, ${decision.message}`);
    return 1;
  }
  if (decision.action === "skip") {
    log(`prisma migrate deploy: skipped (${decision.reason})`);
    return 0;
  }
  log(`prisma migrate deploy: running (${decision.label})`);
  const code = run();
  // A failed migration must stop the build: shipping new code on top of the old schema would break the live site.
  if (code !== 0) log(`prisma migrate deploy: FAILED with exit code ${code}, the build stops`);
  return code;
}
