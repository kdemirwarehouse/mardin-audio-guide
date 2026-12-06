// `npm run check:env [-- --env production|preview|development]`: lists which env keys are present ("var") or absent ("yok")
// for the chosen environment. Reads .env.local / .env like prisma.config.ts. Prints key names only, never a value.
// Locally it answers "does my file hold what production needs?"; on Vercel (no file) it reads the build's real environment.
import { config } from "dotenv";
import { checkEnv, formatReport } from "./check-env";
import { TARGETS, type Target } from "./env-keys";

function parseTarget(args: string[], env: Record<string, string | undefined>): Target | null {
  const flag = args.indexOf("--env");
  const raw = flag >= 0 ? args[flag + 1] : env.VERCEL_ENV || "development";
  return (TARGETS as readonly string[]).includes(raw ?? "") ? (raw as Target) : null;
}

config({ path: [".env.local", ".env"], quiet: true });
const target = parseTarget(process.argv.slice(2), process.env);
if (!target) {
  console.error(`Usage: npm run check:env [-- --env ${TARGETS.join("|")}]`);
  process.exit(2);
}
const result = checkEnv(process.env, target);
for (const line of formatReport(result)) console.log(line);
process.exit(result.missingRequired + result.unexpected > 0 ? 1 : 0);
