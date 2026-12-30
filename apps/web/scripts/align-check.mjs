import { spawn } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { devToolsPort } from "./devtools-port.mjs";
const sizes = [[1180, 820], [820, 1180], [390, 844], [320, 568]];
const pause = ms => new Promise(r => setTimeout(r, ms));
const profile = await mkdtemp(join(tmpdir(), "align-"));
let server, chrome, socket;
try {
  server = await createServer({ root: fileURLToPath(new URL("..", import.meta.url)), configFile: false, define: { __SYLZEI_BUILD_SHA__: JSON.stringify("") }, server: { host: "127.0.0.1", port: 0 }, clearScreen: false });
  await server.listen(0);
  const { port } = server.httpServer.address();
  const url = `http://127.0.0.1:${port}/jugar/canciones?nivel=11`;
  chrome = spawn("google-chrome", ["--headless=new", "--no-first-run", "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, url]);
  const dp = await devToolsPort(join(profile, "DevToolsActivePort"), { alive: () => chrome.exitCode === null });
  let target;
  for (let i = 0; i < 100 && !target; i++) { const pages = await fetch(`http://127.0.0.1:${dp}/json/list`).then(r => r.json()).catch(() => []); target = pages.find(p => p.type === "page" && p.url.startsWith(`http://127.0.0.1:${port}/`)); if (!target) await pause(100); }
  socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((res, rej) => { socket.onopen = res; socket.onerror = rej; });
  const pending = new Map(); let seq = 0;
  socket.onmessage = ({ data }) => { const m = JSON.parse(data); const j = pending.get(m.id); if (!j) return; pending.delete(m.id); m.error ? j.reject(Error(m.error.message)) : j.resolve(m.result); };
  const call = (method, params = {}) => new Promise((res, rej) => { const id = ++seq; pending.set(id, { resolve: res, reject: rej }); socket.send(JSON.stringify({ id, method, params })); setTimeout(() => { if (pending.delete(id)) rej(Error("timeout " + method)); }, 15000).unref(); });
  const run = async e => (await call("Runtime.evaluate", { expression: e, returnByValue: true })).result?.value;
  await call("Page.enable"); await call("Runtime.enable");
  for (const [w, h] of sizes) {
    await call("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: w < 600 });
    await call("Page.navigate", { url }); await pause(1300);
    const out = await run(`(()=>{const c=s=>[...document.querySelectorAll(s)].map(n=>{const r=n.getBoundingClientRect();return +(r.left+r.width/2).toFixed(2)});
      return JSON.stringify({piedras:c('[data-stone]'),c1:c('[data-card="0"] [data-note]'),c2:c('[data-card="1"] [data-note]')});})()`);
    const { piedras, c1, c2 } = JSON.parse(out);
    const diff = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - (b[i] ?? v))));
    const widths = await run(`(()=>{const ws=s=>[...document.querySelectorAll(s)].map(n=>+n.getBoundingClientRect().width.toFixed(1));
      const font=s=>{const n=document.querySelector(s);return n?+parseFloat(getComputedStyle(n).fontSize).toFixed(1):null};
      const w=ws('[data-stone]'), n=ws('[data-card="0"] [data-note]');
      return JSON.stringify({piedra:Math.min(...w),piedraMax:Math.max(...w),nota:Math.min(...n),notaMax:Math.max(...n),rotulo:font('.songs-card-name')});})()`);
    console.log(`${w}x${h} columnas=${piedras.length} desfase=${diff(piedras, c1)}/${diff(piedras, c2)} ${widths}`);
  }
} finally { socket?.close(); chrome?.kill(); await server?.close(); await pause(200); await rm(profile, { force: true, recursive: true, maxRetries: 3 }); }
