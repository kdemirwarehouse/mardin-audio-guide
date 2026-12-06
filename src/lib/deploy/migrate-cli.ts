// Runs before `next build` (package.json "build"). Decision logic and the "never log secrets" rule live in ./migrate.ts.
import { spawnSync } from "node:child_process";
import { runMigrateStep } from "./migrate";

const code = runMigrateStep({
  env: process.env,
  // prisma.config.ts reads DIRECT_URL itself; stdio is inherited so Prisma's own output lands in the build log.
  run: () => spawnSync("npx", ["prisma", "migrate", "deploy"], { stdio: "inherit", shell: process.platform === "win32" }).status ?? 1,
  log: (line) => console.log(line),
});
process.exit(code);
