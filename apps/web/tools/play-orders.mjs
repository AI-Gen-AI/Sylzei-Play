// Juega la pantalla de Órdenes de punta a punta en Chrome y saca capturas en cuatro tamaños.
import { spawn } from "node:child_process";
import { writeFileSync } from "node:fs";

const URL_PAGE = "http://localhost:5199/tests/orders-and-paths.html";
const PORT = 9333;
const SIZES = [
  { name: "1180x820", width: 1180, height: 820 },
  { name: "820x1180", width: 820, height: 1180 },
  { name: "390x844", width: 390, height: 844 },
  { name: "844x390", width: 844, height: 390 },
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn("/usr/bin/google-chrome", [
  "--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--mute-audio",
  `--remote-debugging-port=${PORT}`, "--user-data-dir=/tmp/chrome-ordenes", "about:blank",
], { stdio: "ignore" });

let target = null;
for (let i = 0; i < 40 && !target; i++) {
  await sleep(250);
  try {
    const list = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();
    target = list.find((t) => t.type === "page");
  } catch { /* todavía no */ }
}
if (!target) { console.error("no encuentro Chrome"); process.exit(1); }

const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener("open", r, { once: true }));
let id = 0;
const pending = new Map();
ws.addEventListener("message", (event) => {
  const msg = JSON.parse(event.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
});
const send = (method, params = {}) => new Promise((resolve) => { const mine = ++id; pending.set(mine, resolve); ws.send(JSON.stringify({ id: mine, method, params })); });

await send("Page.enable");
await send("Runtime.enable");
// Cuenta si la pantalla crea audio, para poder decir si suena o no.
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__audio=0;const AC=window.AudioContext;window.AudioContext=function(...a){window.__audio++;return new AC(...a);};" });

const evaluate = async (expression) => {
  const res = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  return res.result?.result?.value;
};

await send("Emulation.setDeviceMetricsOverride", { width: 1180, height: 820, deviceScaleFactor: 1, mobile: false });
await send("Page.navigate", { url: URL_PAGE });
await sleep(2500);

const log = [];
const shot = async (name) => {
  const res = await send("Page.captureScreenshot", { format: "png" });
  writeFileSync(`/downloads/ordenes-${name}.png`, Buffer.from(res.result.data, "base64"));
};
const click = async (text) => evaluate(`(() => {
  const buttons = [...document.querySelectorAll('button')];
  const found = buttons.find(b => b.textContent.replace(/\\s+/g,' ').trim().includes(${JSON.stringify(text)}) && !b.disabled);
  if (!found) return 'no encontrado: ' + ${JSON.stringify(text)};
  found.click();
  return 'pulsado: ' + found.textContent.replace(/\\s+/g,' ').trim();
})()`);
const feedback = () => evaluate(`(document.querySelector('[data-route-feedback]')?.textContent ?? '') + ' || ' + (document.querySelector('[data-route-help]')?.textContent ?? '')`);
const program = () => evaluate(`[...document.querySelectorAll('[data-route-order]')].map(b => b.getAttribute('aria-label')).join(' | ')`);

// Tablero 1: ganar desde cero, pulsando añadir, soltar y las dos pistas.
log.push(["inicio", await program(), await feedback()]);
await shot("1-inicio-1180x820");
for (const step of ["Avanzar", "Avanzar", "Avanzar"]) log.push([step, await click(step)]);
await sleep(300);
log.push(["fila", await program()]);
log.push(["soltar", await click("Soltar el carrito")]);
await sleep(1200);
log.push(["resultado", await feedback()]);
await shot("2-ganado-1180x820");

// Pista dos veces en un tablero sin resolver: tablero 3 (reparar).
await evaluate(`(() => { const s = document.querySelector('select'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(800);
log.push(["tablero 3 fila", await program()]);
log.push(["pista 1", await click("Pedir pista")]);
await sleep(200);
log.push(["ayuda 1", await feedback()]);
await shot("3-pista1-1180x820");
log.push(["pista 2", await click("Ver hacia dónde mira")]);
await sleep(200);
log.push(["ayuda 2", await feedback()]);
await shot("4-pista2-1180x820");

// Soltar con la fila mala: falla y se puede reintentar.
log.push(["soltar malo", await click("Soltar el carrito")]);
await sleep(1200);
log.push(["fallo", await feedback()]);
await shot("5-fallo-1180x820");

// Cambiar una orden y quitar otra: se pulsa una orden de la fila y se cambia.
log.push(["elegir orden 3", await evaluate(`(() => { const b = document.querySelector('[data-route-order="3"]'); if (!b) return 'sin orden 3'; b.click(); return 'elegida'; })()`)]);
await sleep(200);
log.push(["cambiar por Girar a la izquierda", await click("Girar a la izquierda")]);
await sleep(200);
log.push(["fila cambiada", await program()]);
await evaluate(`(() => { const b = document.querySelector('[data-route-order="1"]'); if (b) b.click(); })()`);
await sleep(200);
log.push(["quitar orden 1", await click("Quitar la orden")]);
await sleep(200);
log.push(["fila tras quitar", await program()]);

// Ganar el tablero 3 reparado: se rehace la fila con la pista.
await evaluate(`(() => { const s = document.querySelector('select'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(600);
for (const step of ["Pedir pista"]) log.push([step, await click(step)]);
const hintTarget = await evaluate(`document.querySelector('[data-route-help]')?.textContent ?? ''`);
log.push(["pista tablero 3", hintTarget]);
await shot("6-tablero3-1180x820");

// Los cuatro tamaños sobre el mismo tablero.
for (const size of SIZES) {
  await send("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.width < 500 });
  await sleep(500);
  await shot(`7-${size.name}`);
}

log.push(["audio", await evaluate("window.__audio")]);
log.push(["titulo", await evaluate("document.title")]);

console.log(JSON.stringify(log, null, 1));
ws.close();
chrome.kill("SIGKILL");
process.exit(0);
