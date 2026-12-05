// Loaded only by the E2E child processes. Keep the app's normal Neon driver
// and send its WebSocket connection to the disposable Postgres TCP bridge.
const port = process.env.E2E_BRIDGE_PORT;
if (!port) throw new Error("E2E database bridge is unavailable.");

globalThis.WebSocket = class extends WebSocket {
  constructor(address, protocols) {
    const url = new URL(address);
    if (url.hostname === "127.0.0.1" && url.pathname === "/v2") {
      url.protocol = "ws:";
      url.port = port;
    }
    super(url, protocols);
  }
};
