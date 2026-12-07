// Compiles the service worker (worker.ts and the modules it imports) into public/sw.js. Runs before `next build`
// (package.json "build"); public/sw.js is generated, git-ignored and served by Next.js like any file in public/.
//
// Why a separate step and not a plugin: the worker has no framework code, esbuild bundles it in milliseconds and
// nothing here depends on how Next.js compiles pages (ADR-022 §1).
import { build } from "esbuild";
import path from "node:path";

const root = process.cwd();
const outfile = path.join(root, "public", "sw.js");

/**
 * A browser installs a new worker only when the file's BYTES differ. Without this line two deploys with the same
 * worker code would produce identical files, and caches would not be re-checked. Vercel gives every deploy a commit
 * hash; elsewhere the build time does the same job.
 */
const buildId = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 12) || new Date().toISOString();

async function main(): Promise<void> {
  const result = await build({
    entryPoints: [path.join(root, "src", "lib", "offline", "sw", "worker.ts")],
    outfile,
    bundle: true,
    format: "iife",
    platform: "browser",
    target: ["es2020"],
    minify: true,
    legalComments: "none",
    tsconfig: path.join(root, "tsconfig.json"),
    footer: { js: `/* build ${buildId} */` },
    logLevel: "warning",
    metafile: true,
  });

  const kb = (Object.values(result.metafile.outputs)[0]?.bytes ?? 0) / 1024;
  console.log(`[sw] public/sw.js built (${kb.toFixed(1)} kB, build ${buildId})`);
}

main().catch((error: unknown) => {
  console.error("[sw] build failed:", error);
  process.exit(1);
});
