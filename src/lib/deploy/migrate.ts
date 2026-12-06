// The build's database step (T21-prep, ADR-021): `prisma migrate deploy` runs for a Vercel PRODUCTION build, which must
// have DIRECT_URL (without it the build fails). Everywhere else (your machine, CI, Vercel previews) it is skipped with
// one line, so `npm run build` still passes without a database (ADR-013). No function here ever prints an environment value.
type Env = Record<string, string | undefined>;

export type MigrateDecision =
  | { action: "run" }
  | { action: "skip"; reason: string }
  | { action: "fail"; message: string };

/** Pure decision: run the migrations, skip them, or fail the build. Checks run from the widest "skip" to the narrowest. */
export function decideMigrate(env: Env): MigrateDecision {
  if (env.VERCEL !== "1") return { action: "skip", reason: "not on Vercel, so local or CI" };
  if (env.VERCEL_ENV !== "production") return { action: "skip", reason: "Vercel preview/development deployment, only production migrates" };
  // A production build without DIRECT_URL would ship new code on an unmigrated (possibly empty) database, so it stops here.
  if (!env.DIRECT_URL?.trim()) return { action: "fail", message: "DIRECT_URL is required for Vercel production builds, see docs/deploy.md" };
  return { action: "run" };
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
  log("prisma migrate deploy: running (Vercel production)");
  const code = run();
  // A failed migration must stop the build: shipping new code on top of the old schema would break the live site.
  if (code !== 0) log(`prisma migrate deploy: FAILED with exit code ${code}, the build stops`);
  return code;
}
