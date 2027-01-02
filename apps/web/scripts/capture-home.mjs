import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { devToolsPort } from "./devtools-port.mjs";

// Portada del inicio: captura a dos tamaños para ver que no queda la banda antigua del Nexo.
const sizes = [
  { name: "1180x820", width: 1180, height: 820, scale: 1 },
  { name: "390x844", width: 390, height: 844, scale: 2 },
];
const outDir = process.env.SYLZEI_SHOTS_DIR || "/downloads/inicio-shots";
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = await mkdtemp(join(tmpdir(), "sylzei-songs-shots-"));
let server, chrome, socket;
try {
  await mkdir(outDir, { recursive: true });
  const root = fileURLToPath(new URL("..", import.meta.url));
  server = await createServer({ root, configFile: false, define: { __SYLZEI_BUILD_SHA__: JSON.stringify("") }, server: { host: "127.0.0.1", port: 0 }, clearScreen: false });
  await server.listen(0);
  const { port } = server.httpServer.address();
  const url = `http://127.0.0.1:${port}/`;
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
    target = pages.find(page => page.type === "page" && page.url.startsWith(`http://127.0.0.1:${port}/`));
    if (!target) await pause(100);
  }
  if (!target) throw Error("No capture tab");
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
    setTimeout(() => { if (pending.delete(id)) reject(Error(`Chrome timeout: ${method}`)); }, 20000).unref();
  });
  const run = async (expression, awaitPromise = false) => (await call("Runtime.evaluate", { expression, awaitPromise, returnByValue: true })).result?.value;
  const shot = async name => {
    await pause(300);
    const image = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    const file = join(outDir, `${name}.png`);
    await writeFile(file, Buffer.from(image.data, "base64"));
    console.log(`SHOT ${file}`);
  };
  const waitFor = async (expression, why) => {
    for (let i = 0; i < 200; i++) { if (await run(expression)) return; await pause(50); }
    throw Error(why);
  };
  await call("Page.enable");
  await call("Runtime.enable");
  for (const size of sizes) {
    await call("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: size.width < 600 });
    await call("Page.navigate", { url });
    await waitFor('!!document.querySelector("main")', `no abrió la portada a ${size.name}`);
    await pause(800);
    await shot(`inicio-${size.name}`);
    const stale = await run('JSON.stringify({nexo: !!document.querySelector("#nexo, .nexo-band"), alto: document.documentElement.scrollHeight})');
    // Punto 4: todo lo que se toca mide 44x44 o más, también en la portada.
    const small = await run(`(() => JSON.stringify([...document.querySelectorAll("button, a[href], [role=button]")]
      .filter(node => { const r = node.getBoundingClientRect(); return r.width > 0 && r.height > 0; })
      .map(node => ({ label: (node.textContent || node.getAttribute("aria-label") || node.tagName).trim().slice(0, 24), r: node.getBoundingClientRect() }))
      .filter(({ r }) => r.width < 44 || r.height < 44)
      .map(({ label, r }) => label + " " + Math.round(r.width) + "x" + Math.round(r.height))))()`);
    console.log(`HOME ${size.name} ${stale} pequenos=${small}`);
  }
} finally {
  socket?.close();
  chrome?.kill();
  await server?.close();
  await pause(250);
  await rm(profile, { force: true, recursive: true, maxRetries: 3 });
}
