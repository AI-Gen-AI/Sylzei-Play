import { spawn } from "node:child_process";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";
import { devToolsPort } from "./devtools-port.mjs";

// AC-190: la pantalla de las canciones capturada en los cuatro tamaños acordados:
// el gesto que se enseña al empezar, el caso, la pista y la canción entera encendida.
const sizes = [
  { name: "1180x820", width: 1180, height: 820, scale: 1 },
  { name: "820x1180", width: 820, height: 1180, scale: 1 },
  { name: "390x844", width: 390, height: 844, scale: 2 },
  { name: "320x568", width: 320, height: 568, scale: 2 },
  { name: "844x390", width: 844, height: 390, scale: 2 },
];
const outDir = process.env.SYLZEI_SHOTS_DIR || "/downloads/canciones-shots";
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
const profile = await mkdtemp(join(tmpdir(), "sylzei-songs-shots-"));
let server, chrome, socket;
try {
  await mkdir(outDir, { recursive: true });
  const root = fileURLToPath(new URL("..", import.meta.url));
  server = await createServer({ root, configFile: false, define: { __SYLZEI_BUILD_SHA__: JSON.stringify("") }, server: { host: "127.0.0.1", port: 0 }, clearScreen: false });
  await server.listen(0);
  const { port } = server.httpServer.address();
  const corePath = fileURLToPath(new URL("../../../packages/core/src/index.ts", import.meta.url));
  const { ideaFamily } = await server.ssrLoadModule(corePath);
  const url = `http://127.0.0.1:${port}/jugar/canciones?nivel=11`;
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
  // El caso del nivel 11 con la semilla 0: lo resuelve el motor y la pantalla obedece a sus clics.
  const level = 11;
  const caso = ideaFamily.parseCase(ideaFamily.generate(0, level - 10));
  const actions = ideaFamily.solve(caso);
  for (const size of sizes) {
    await call("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: size.scale, mobile: size.width < 600 });
    await call("Page.navigate", { url });
    await waitFor('!!document.querySelector("[data-songs]")', `no abrió el nivel ${level} a ${size.name}`);
    await waitFor('!!document.querySelector("[data-begin]")', "no se enseñó el gesto");
    await shot(`canciones-gesto-${size.name}`);
    await run('document.querySelector("[data-begin]").click()');
    await pause(150);
    await shot(`canciones-caso-${size.name}`);
    await run('document.querySelector("[data-hint]").click()');
    await pause(200);
    await shot(`canciones-pista-${size.name}`);
    for (const action of actions) {
      if (action.kind === "open") await run(`document.querySelector('[data-stone="${action.index}"][data-spot="COVERED"]:not([data-open])')?.click()`);
      else if (action.kind === "strike" || action.kind === "unstrike") await run(`document.querySelector('[data-card="${action.card}"]')?.click()`);
      else if (action.kind === "place") {
        await run(`document.querySelector('[data-stone="${action.index}"]')?.click()`);
        await pause(60);
        await run(`document.querySelector('[data-piece="${action.stone}"]')?.click()`);
      } else if (action.kind === "cannot-know") await run('document.querySelector("[data-cannot]")?.click()');
      else if (action.kind === "submit") await run('document.querySelector("[data-submit]")?.click()');
      await pause(80);
    }
    await waitFor('document.querySelector("[data-songs]")?.dataset.won === "1"', `no se ganó el nivel ${level} a ${size.name}`);
    // La canción entera se enciende piedra a piedra: se espera a que termine.
    await pause(2200);
    await shot(`canciones-ganada-${size.name}`);
    // Nada que desplazar: la pantalla entera cabe en el marco.
    const fit = await run(`(() => {
      const submit = document.querySelector("[data-submit]").getBoundingClientRect();
      const onScreen = submit.top >= 0 && submit.bottom <= innerHeight && submit.left >= 0 && submit.right <= innerWidth;
      return JSON.stringify({scroll: document.documentElement.scrollHeight, alto: innerHeight, ancho: innerWidth,
        desplaza: document.documentElement.scrollWidth > innerWidth, probarAVista: onScreen});
    })()`);
    console.log(`FIT ${size.name} ${fit}`);
  }
} finally {
  socket?.close();
  chrome?.kill();
  await server?.close();
  await pause(250);
  await rm(profile, { force: true, recursive: true, maxRetries: 3 });
}
