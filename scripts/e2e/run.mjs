import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { createConnection, createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { randomBytes } from "node:crypto";
import { WebSocketServer } from "ws";

const root = fileURLToPath(new URL("../../", import.meta.url));
const database = "mardin_e2e";
const loopback = "127.0.0.1";
const signal = new AbortController();
process.once("SIGINT", () => signal.abort());
process.once("SIGTERM", () => signal.abort());

async function run(command, args, { env = process.env, cleanup = false } = {}) {
  const child = spawn(command, args, {
    cwd: root, env, stdio: "inherit", signal: cleanup ? undefined : signal.signal,
  });
  const [code, killedBy] = await once(child, "exit");
  if (code !== 0) throw new Error(`${command} ${args[0]} exited with ${code ?? killedBy}.`);
}

function node(args, env) {
  return run(process.execPath, args, { env });
}

function postgresCommand(name) {
  return process.platform === "win32" ? `${name}.exe` : name;
}

async function localPort() {
  const server = createServer().listen(0, loopback);
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  return port;
}

function openBridge(postgresPort) {
  const bridge = new WebSocketServer({ host: loopback, port: 0, path: "/v2" });
  bridge.on("connection", (webSocket) => {
    const databaseSocket = createConnection({ host: loopback, port: postgresPort });
    webSocket.on("message", (data) => databaseSocket.write(data));
    webSocket.on("close", () => databaseSocket.destroy());
    webSocket.on("error", () => databaseSocket.destroy());
    databaseSocket.on("data", (data) => webSocket.send(data));
    databaseSocket.on("close", () => webSocket.close());
    databaseSocket.on("error", () => webSocket.terminate());
  });
  return bridge;
}

async function main() {
  const servicePort = process.env.GITHUB_ACTIONS === "true" ? process.env.E2E_POSTGRES_PORT : undefined;
  if (servicePort && !/^[1-9]\d{0,4}$/.test(servicePort)) throw new Error("Invalid E2E service port.");
  const postgresPort = servicePort ? Number(servicePort) : await localPort();
  const postgresPassword = servicePort ? "e2e-only" : randomBytes(24).toString("hex");
  let directory;
  let dataDirectory;
  let localDatabaseStarted = false;
  let bridge;

  try {
    if (!servicePort) {
      directory = await mkdtemp(join(tmpdir(), "mardin-e2e-"));
      dataDirectory = join(directory, "data");
      const passwordFile = join(directory, "password");
      await writeFile(passwordFile, `${postgresPassword}\n`, { mode: 0o600 });
      await run(postgresCommand("initdb"), [
        "-D", dataDirectory, "--username=postgres", "--auth-local=trust", "--auth-host=password",
        "--locale=C", "--encoding=UTF8", `--pwfile=${passwordFile}`,
      ]);
      await rm(passwordFile);
      await run(postgresCommand("pg_ctl"), [
        "-D", dataDirectory, "-l", join(directory, "postgres.log"),
        "-o", `-h ${loopback} -p ${postgresPort}`, "-w", "start",
      ]);
      localDatabaseStarted = true;
      await run(postgresCommand("createdb"), [
        "-h", loopback, "-p", String(postgresPort), "-U", "postgres", database,
      ], { env: { ...process.env, PGPASSWORD: postgresPassword } });
    }

    bridge = openBridge(postgresPort);
    await once(bridge, "listening");
    const appPort = await localPort();
    const siteUrl = `http://${loopback}:${appPort}`;
    const databaseUrl = `postgresql://postgres:${postgresPassword}@${loopback}:${postgresPort}/${database}?sslmode=disable`;
    const preload = pathToFileURL(join(root, "scripts/e2e/neon-loopback.mjs")).href;
    const env = {
      ...process.env,
      NODE_ENV: "production",
      NODE_OPTIONS: `--import=${preload}`,
      DATABASE_URL: databaseUrl,
      DIRECT_URL: databaseUrl,
      E2E_APP_PORT: String(appPort),
      E2E_BRIDGE_PORT: String(bridge.address().port),
      NEXT_PUBLIC_SITE_URL: siteUrl,
      NEXT_TELEMETRY_DISABLED: "1",
      AUTH_URL: siteUrl,
      AUTH_SECRET: randomBytes(32).toString("hex"),
      AUTH_GITHUB_ID: "e2e-only",
      AUTH_GITHUB_SECRET: "e2e-only",
      ADMIN_EMAILS: "admin@example.invalid",
      BLOB_READ_WRITE_TOKEN: "",
      TRANSLATION_API_KEY: "",
      TTS_API_KEY: "",
      TTS_PROVIDER: "mock",
      VERCEL: "",
      VERCEL_ENV: "",
    };
    await node(["node_modules/prisma/build/index.js", "migrate", "deploy"], env);
    await node(["--import", "tsx", "tests/e2e/seed.ts"], env);
    await node(["--import", "tsx", "src/lib/offline/sw/build.ts"], env);
    await node(["node_modules/next/dist/bin/next", "build"], env);
    await node(["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2)], env);
  } finally {
    if (bridge) {
      for (const client of bridge.clients) client.terminate();
      await new Promise((resolve) => bridge.close(resolve));
    }
    if (localDatabaseStarted) {
      await run(postgresCommand("pg_ctl"), ["-D", dataDirectory, "-m", "fast", "-w", "stop"], { cleanup: true });
    }
    if (directory) await rm(directory, { recursive: true, force: true, maxRetries: 3 });
  }
}

await main();
