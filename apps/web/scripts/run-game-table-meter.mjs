// 3.6.4.05 · Recorrido del medidor de la mesa de juego (AC-199).
//
// Abre cada pantalla de `screens.mjs` en Chrome a los cinco tamaños, entra en el
// reto con toques de verdad (no con `click()`), mide con `collect.mjs` y deja la
// hoja en `SYLZEI_MESA_DIR` (por defecto /tmp/mesa). Sale con 1 si alguna medida
// se pone en rojo, para que el PR lo vea.
//
//   SYLZEI_MESA_DIR=/tmp/mesa corepack pnpm --filter @sylzei/web exec node scripts/run-game-table-meter.mjs
//
// Con SYLZEI_MESA_SHOTS=<carpeta> guarda además una captura por pantalla y tamaño.

import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { devToolsPort } from "./devtools-port.mjs";
import { COLLECT } from "../tools/game-table-meter/collect.mjs";
import { MESA_SCREENS } from "../tools/game-table-meter/screens.mjs";

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const outDir = process.env.SYLZEI_MESA_DIR || "/tmp/mesa";
const shotsDir = process.env.SYLZEI_MESA_SHOTS || "";
const wanted = process.env.SYLZEI_MESA_SCREENS ? process.env.SYLZEI_MESA_SCREENS.split(",").map(id => id.trim()) : null;
const screens = wanted ? MESA_SCREENS.filter(screen => wanted.includes(screen.id)) : MESA_SCREENS;

let measureViewFn;
const profile = await mkdtemp(join(tmpdir(), "sylzei-mesa-"));
let server, chrome, socket;
try {
  await mkdir(outDir, { recursive: true });
  if (shotsDir) await mkdir(shotsDir, { recursive: true });
  const root = fileURLToPath(new URL("..", import.meta.url));
  server = await createServer({ root, configFile: false, define: { __SYLZEI_BUILD_SHA__: JSON.stringify("") }, server: { host: "127.0.0.1", port: 0 }, clearScreen: false });
  await server.listen(0);
  const { port } = server.httpServer.address();
  const meterPath = fileURLToPath(new URL("../tools/game-table-meter/meter.ts", import.meta.url));
  const sheetPath = fileURLToPath(new URL("../tools/game-table-meter/sheet.mjs", import.meta.url));
  const { MESA_SIZES, measureTable, measureView, mesaVerdict } = await server.ssrLoadModule(meterPath);
  measureViewFn = measureView;
  const { mesaSheet } = await server.ssrLoadModule(sheetPath);

  chrome = spawn(process.env.CHROME_BIN || "google-chrome", ["--headless=new", "--no-first-run", "--disable-background-networking",
    "--remote-debugging-address=127.0.0.1", "--remote-debugging-port=0", `--user-data-dir=${profile}`, `http://127.0.0.1:${port}/`]);
  let launchError = "";
  chrome.on("error", error => { launchError = String(error); });
  chrome.stderr.on("data", data => { launchError = (launchError + data).slice(-2000); });
  const debugPort = await devToolsPort(join(profile, "DevToolsActivePort"), { alive: () => chrome.exitCode === null });
  if (!debugPort) throw Error(`Chrome no arrancó: ${launchError}`);
  let target;
  for (let i = 0; i < 100 && !target; i++) {
    const pages = await fetch(`http://127.0.0.1:${debugPort}/json/list`).then(response => response.json()).catch(() => []);
    target = pages.find(page => page.type === "page" && page.url.startsWith(`http://127.0.0.1:${port}/`));
    if (!target) await pause(100);
  }
  if (!target) throw Error("No hay pestaña que medir");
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
    setTimeout(() => { if (pending.delete(id)) reject(Error(`Chrome no contestó: ${method}`)); }, 20000).unref();
  });
  const run = async expression => (await call("Runtime.evaluate", { expression, returnByValue: true })).result?.value;
  const waitFor = async (expression, why, tries = 200) => {
    for (let i = 0; i < tries; i++) { if (await run(expression)) return; await pause(50); }
    throw Error(why);
  };
  // Un toque de verdad: se pulsa en el centro de la pieza con el ratón del
  // navegador, que es lo que produce el puntero y el gesto. Nunca `click()`.
  const tap = async selector => {
    const point = await run(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); if (!el) return null; const r = el.getBoundingClientRect(); return JSON.stringify({ x: Math.round(r.x + r.width / 2), y: Math.round(r.y + r.height / 2) }); })()`);
    if (!point) return false;
    const { x, y } = JSON.parse(point);
    await call("Input.dispatchMouseEvent", { type: "mousePressed", x, y, button: "left", clickCount: 1 });
    await pause(50);
    await call("Input.dispatchMouseEvent", { type: "mouseReleased", x, y, button: "left", clickCount: 1 });
    await pause(120);
    return true;
  };
  const shot = async name => {
    if (!shotsDir) return;
    await pause(200);
    const image = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
    await writeFile(join(shotsDir, `${name}.png`), Buffer.from(image.data, "base64"));
  };
  await call("Page.enable");
  await call("Runtime.enable");

  const tables = [];
  for (const screen of screens) {
    const sizes = [];
    try {
    for (const size of MESA_SIZES) {
      await call("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: size.width < 600 ? 2 : 1, mobile: size.width < 600 });
      await call("Page.navigate", { url: `http://127.0.0.1:${port}${screen.url}` });
      await waitFor(screen.ready, `${screen.id}: no abrió a ${size.name}`);
      for (const selector of screen.enter ?? []) await tap(selector);
      await pause(300);
      const view = await run(`${COLLECT}(${JSON.stringify({ ...screen.roles, size: { name: size.name, width: size.width, height: size.height } })})`);
      if (!view) throw Error(`${screen.id}: el colector no devolvió nada a ${size.name}`);
      sizes.push({ name: size.name, view });
      await shot(`mesa-${screen.id}-${size.name}`);
    }
    } catch (error) {
      // Una pantalla que no abre no se da por buena: se apunta sin medir.
      const why = String(error?.message ?? error).slice(0, 300);
      tables.push({ id: screen.id, title: screen.title, sizes, measures: [], verdict: { ok: false, failed: ["sinMedir"] }, note: why });
      console.log(`MESA ${screen.id}: SIN MEDIR · ${why}`);
      continue;
    }
    const views = sizes.map(size => size.view);
    const measures = measureTable(views);
    const verdict = mesaVerdict(measures);
    tables.push({ id: screen.id, title: screen.title, sizes: sizes.map(size => ({ name: size.name, measures: measuresOfView(size.view) })), measures, verdict });
    const red = measures.filter(measure => !measure.ok);
    console.log(`MESA ${screen.id}: ${verdict.ok ? "verde" : "ROJO"}${verdict.failed.length ? ` · ${verdict.failed.join(", ")}` : ""}`);
    for (const measure of red) for (const fail of measure.fails) console.log(`  - ${measure.title}: ${fail}`);
    for (const measure of measures) for (const note of measure.notes ?? []) console.log(`  · ${measure.title}: ${note}`);
  }

  const payload = { measuredAt: new Date().toISOString(), sizes: MESA_SIZES, tables };
  await writeFile(join(outDir, "mesa.json"), JSON.stringify(payload, null, 2));
  const notes = [`${tables.filter(table => table.verdict.ok).length} de ${tables.length} pantallas en verde.`];
  await writeFile(join(outDir, "mesa.html"), mesaSheet(tables, "Medidor de la mesa de juego · Sylzei", notes));
  console.log(`HOJA ${join(outDir, "mesa.html")}`);
  const failing = tables.filter(table => !table.verdict.ok);
  if (failing.length) {
    console.error(`La mesa no pasa en ${failing.map(table => table.id).join(", ")}`);
    process.exitCode = 1;
  }
} finally {
  socket?.close();
  chrome?.kill();
  await server?.close();
  await pause(250);
  await rm(profile, { force: true, recursive: true, maxRetries: 3 });
}

function measuresOfView(view) {
  // Las medidas de un tamaño son las seis de su vista; la de los cinco tamaños
  // solo tiene sentido sobre la mesa entera y va aparte.
  return measureViewFn(view);
}
