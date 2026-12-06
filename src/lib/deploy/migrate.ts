// The build's database step (T21-prep, ADR-021): `prisma migrate deploy` runs only for a Vercel PRODUCTION build that
// has DIRECT_URL. Everywhere else (your machine, CI, Vercel previews) it is skipped with one line, so `npm run build`
// still passes without a database (ADR-013). No function here ever prints an environment value.
type Env = Record<string, string | undefined>;

export type MigrateDecision = { run: true } | { run: false; reason: string };

/** Pure decision: should this build apply the migrations? Checks run from the widest "no" to the narrowest. */
export function decideMigrate(env: Env): MigrateDecision {
  if (env.VERCEL !== "1") return { run: false, reason: "not on Vercel, so local or CI" };
  if (env.VERCEL_ENV !== "production") return { run: false, reason: "Vercel preview/development deployment, only production migrates" };
  if (!env.DIRECT_URL?.trim()) return { run: false, reason: "DIRECT_URL is not set, the production schema is NOT migrated" };
  return { run: true };
}

export interface MigrateStepOptions {
  env: Env;
  /** Runs `prisma migrate deploy` and returns its exit code. Injected so tests never start a process. */
  run: () => number;
  log: (line: string) => void;
}

/** Logs one line, runs the migration when allowed, and returns the exit code the build should end with (0 = continue). */
export function runMigrateStep({ env, run, log }: MigrateStepOptions): number {
  const decision = decideMigrate(env);
  if (!decision.run) {
    log(`prisma migrate deploy: skipped (${decision.reason})`);
    return 0;
  }
  log("prisma migrate deploy: running (Vercel production)");
  const code = run();
  // A failed migration must stop the build: shipping new code on top of the old schema would break the live site.
  if (code !== 0) log(`prisma migrate deploy: FAILED with exit code ${code}, the build stops`);
  return code;
}
