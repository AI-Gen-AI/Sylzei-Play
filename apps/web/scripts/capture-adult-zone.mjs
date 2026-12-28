import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { devToolsPort } from "./devtools-port.mjs";

// AC-190: the adult area played through, captured at the four agreed sizes.
const sizes = [
  { name: "390x844", width: 390, height: 844, scale: 2 },
  { name: "320x568", width: 320, height: 568, scale: 2 },
  { name: "1180x820", width: 1180, height: 820, scale: 1 },
  { name: "820x1180", width: 820, height: 1180, scale: 2 },
];
const steps = ["menu", "zone", "settings", "confirm", "blocked"];
const outDir = process.env.SYLZEI_SHOTS_DIR || "/downloads/adult-zone-shots";
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = await mkdtemp(join(tmpdir(), "sylzei-adult-zone-shots-"));
let server, chrome, socket;
try {
  await mkdir(outDir, { recursive: true });
  const root = fileURLToPath(new URL("..", import.meta.url));
  server = await createServer({ root, configFile: false, define: { __SYLZEI_BUILD_SHA__: JSON.stringify("") }, server: { host: "127.0.0.1", port: 0 }, clearScreen: false });
  await server.listen(0);
  const { port } = server.httpServer.address();
  const url = `http://127.0.0.1:${port}/tests/adult-zone-browser.html?isolated=1&capture=1`;
  chrome = spawn(process.env.CHROME_BIN || "google-chrome", ["--headless=new", "--no-first-run", "--disable-background-networking",
    "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, url]);
  let launchError = "";
  chrome.on("error", error => { launchError = String(error); });
  chrome.stderr.on("data", data => { launchError = (launchError + data).slice(-2000); });
  const debugPort = await devToolsPort(join(profile, "DevToolsActivePort"), { alive: () => chrome.exitCode === null });
  if (!debugPort) throw Error(`Chrome did not start: ${launchError}`);
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    const pages = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(r => r.json()).catch(() => []);
    target = pages.find(page => page.type === "page" && page.url === url);
    if (!target) await pause(100);
  }
  if (!target) throw Error("No isolated capture tab");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map();
  let seq = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    const job = pending.get(message.id);
    if (!job) return;
    pending.delete(message.id);
    message.error ? job.reject(Error(message.error.message)) : job.resolve(message.result);
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
    setTimeout(() => { if (pending.delete(id)) reject(Error(`Chrome timeout: ${method}`)); }, 15000).unref();
  });
  await call("Runtime.enable");
  await call("Page.enable");
  for (let i = 0; i < 200; i++) {
    const ready = await call("Runtime.evaluate", { expression: "Boolean(window.adultZoneReady)", returnByValue: true });
    if (ready.result?.value) break;
    await pause(100);
  }
  for (const size of sizes) {
    await call("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: size.width < 600 });
    for (const step of steps) {
      const result = await call("Runtime.evaluate", { expression: `window.adultZoneCapture(${JSON.stringify(step)})`, awaitPromise: true, returnByValue: true });
      if (!result.result?.value) throw Error(`Capture step failed: ${step}`);
      await pause(250);
      const shot = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
      const file = join(outDir, `zona-adultos-${step}-${size.name}.png`);
      await writeFile(file, Buffer.from(shot.data, "base64"));
      console.log(`SHOT ${file}`);
    }
  }
} finally {
  socket?.close();
  chrome?.kill();
  await server?.close();
  await pause(250);
  await rm(profile, { force: true, recursive: true, maxRetries: 3 });
}
