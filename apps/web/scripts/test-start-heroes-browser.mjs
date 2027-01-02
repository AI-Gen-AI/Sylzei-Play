import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { devToolsPort } from "./devtools-port.mjs";

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = await mkdtemp(join(tmpdir(), "sylzei-start-heroes-"));
let server, chrome, socket;
try {
  const root = fileURLToPath(new URL("..", import.meta.url));
  server = await createServer({ root, configFile: false, define: { __SYLZEI_BUILD_SHA__: JSON.stringify("") }, server: { host: "127.0.0.1", port: 0 }, clearScreen: false });
  // Auto-assigned port and fresh Chrome profile keep this test away from real saves.
  await server.listen(0);
  const { port } = server.httpServer.address();
  const url = `http://127.0.0.1:${port}/tests/start-heroes-browser.html?isolated=1`;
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
  if (!target) throw Error("No isolated backup test tab");
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  const pending = new Map(), errors = [];
  let seq = 0;
  socket.onmessage = ({ data }) => {
    const message = JSON.parse(data);
    if (message.method === "Runtime.exceptionThrown") errors.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    const job = pending.get(message.id);
    if (!job) return;
    pending.delete(message.id);
    message.error ? job.reject(Error(message.error.message)) : job.resolve(message.result);
  };
  const call = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq;
    pending.set(id, { resolve, reject });
    socket.send(JSON.stringify({ id, method, params }));
    setTimeout(() => { if (pending.delete(id)) reject(Error(`Chrome timeout: ${method}`)); }, 10000).unref();
  });
  await call("Runtime.enable");
  let cases;
  for (let i = 0; i < 200 && !cases; i++) {
    if (errors.length) throw Error(errors.join("\n"));
    const response = await call("Runtime.evaluate", { expression: "window.startHeroesReady && window.startHeroesCases", returnByValue: true });
    cases = response.result?.value;
    if (!cases) await pause(100);
  }
  if (!Array.isArray(cases) || cases.length !== 2) throw Error("Start heroes suite did not report its two cases");
  for (const result of cases) console.log(`${result.ok ? "PASS" : "FAIL"} ${result.name}${result.error ? `: ${result.error}` : ""}`);
  if (cases.some(test => !test.ok) || errors.length) process.exitCode = 1;
} finally {
  socket?.close();
  chrome?.kill();
  await server?.close();
  await pause(250);
  await rm(profile, { force: true, recursive: true, maxRetries: 3 });
}
