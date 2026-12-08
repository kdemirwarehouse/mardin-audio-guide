import { defineConfig, devices } from "@playwright/test";

const port = process.env.E2E_APP_PORT;
if (!port) throw new Error("Run the complete suite with npm run test:e2e.");
const baseURL = `http://127.0.0.1:${port}`;
const publishSpec = "**/admin-publish.spec.ts";
const chromium = devices["Desktop Chrome"];

export default defineConfig({
  testDir: "tests/e2e",
  forbidOnly: Boolean(process.env.CI),
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL, trace: "retain-on-failure" },
  projects: [
    { name: "chromium", use: chromium, testIgnore: publishSpec },
    // Publishing invalidates the shared place cache. Run it after the tests that read from it.
    { name: "chromium-publish", use: chromium, testMatch: publishSpec, dependencies: ["chromium"] },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next start --hostname 127.0.0.1 --port ${port}`,
    url: `${baseURL}/tr`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
});
