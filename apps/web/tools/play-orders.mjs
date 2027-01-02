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
// Cuenta el contexto de audio y las voces que suenan, para poder decir si la pantalla hace sonar algo.
await send("Page.addScriptToEvaluateOnNewDocument", { source: "window.__audio=0;window.__voices=0;const AC=window.AudioContext;const CO=AC.prototype.createOscillator;AC.prototype.createOscillator=function(){window.__voices++;return CO.call(this);};window.AudioContext=function(...a){window.__audio++;return new AC(...a);};" });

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
// Pulsación de verdad (ratón por CDP), no element.click(): así el navegador marca el gesto como
// confiable y la pantalla puede abrir el sonido, como haría un niño con el dedo.
const press = async (at) => {
  await send("Input.dispatchMouseEvent", { type: "mousePressed", x: at.x, y: at.y, button: "left", clickCount: 1 });
  await send("Input.dispatchMouseEvent", { type: "mouseReleased", x: at.x, y: at.y, button: "left", clickCount: 1 });
};
const centerOf = async (expression) => evaluate(`(() => { const el = ${expression}; if (!el) return null; const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, label: (el.textContent || el.getAttribute('aria-label') || '').replace(/\\s+/g,' ').trim() }; })()`);
const clickAt = async (expression) => {
  const at = await centerOf(expression);
  if (!at) return "no encontrado";
  await press(at);
  return "pulsado: " + at.label;
};
const click = (text) => clickAt(`[...document.querySelectorAll('button')].find(b => b.textContent.replace(/\\s+/g,' ').trim().includes(${JSON.stringify(text)}) && !b.disabled) || [...document.querySelectorAll('button:not([data-route-order])')].find(b => (b.getAttribute('aria-label') || '').includes(${JSON.stringify(text)}) && !b.disabled)`);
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
log.push(["pista 2", await click("Dime qué orden va")]);
await sleep(200);
log.push(["ayuda 2", await feedback()]);
await shot("4-pista2-1180x820");

// Soltar con la fila mala: falla y se puede reintentar.
log.push(["soltar malo", await click("Soltar el carrito")]);
await sleep(1200);
log.push(["fallo", await feedback()]);
await shot("5-fallo-1180x820");

// Cambiar una orden y quitar otra: se pulsa una orden de la fila y se cambia.
log.push(["elegir orden 3", await clickAt(`document.querySelector('[data-route-order="3"]')`)]);
await sleep(200);
log.push(["cambiar por Girar a la izquierda", await click("Girar a la izquierda")]);
await sleep(200);
log.push(["fila cambiada", await program()]);
await clickAt(`document.querySelector('[data-route-order="1"]')`);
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

// Predecir (tablero 21): bandera mal puesta, soltar, ver dónde se para, y acertar.
await evaluate(`(() => { const s = document.querySelector('select'); s.value = '20'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(800);
const cells = () => evaluate(`[...document.querySelectorAll('.orders-paths__cell')].map(c => c.tagName + ':' + (c.getAttribute('aria-label') ?? '')).join(' | ')`);
const flagOf = () => evaluate(`document.querySelector('[data-route-flag]')?.getAttribute('aria-label') ?? 'sin bandera'`);

// Dónde se para el carrito con la fila que hay puesta, leído del tablero que se ve: la partida no da
// por sabida la respuesta, la calcula como la calcularía el niño.
const stopCell = () => evaluate(`(() => {
  const cells = [...document.querySelectorAll('.orders-paths__cell')];
  const text = (el) => el.getAttribute('aria-label') || '';
  const at = (l) => { const m = l.match(/Fila (\\d+), columna (\\d+)/); return m ? { y: +m[1] - 1, x: +m[2] - 1 } : null; };
  const box = new Set(), index = new Map();
  let start = null;
  cells.forEach((el, i) => {
    const l = text(el), p = at(l);
    if (!p) return;
    index.set(p.y + ',' + p.x, i);
    if (l.includes('caja')) box.add(p.y + ',' + p.x);
    if (l.includes('salida hacia')) start = p;
  });
  const found = cells.map(text).find((l) => l.includes('salida hacia')) || '';
  const headings = { 'a la derecha': 'E', 'abajo': 'S', 'a la izquierda': 'W', 'arriba': 'N' };
  const names = ['N', 'E', 'S', 'W'];
  let h = names.indexOf(headings[found.split('salida hacia ')[1]] || 'E');
  const vectors = { N: [0, -1], E: [1, 0], S: [0, 1], W: [-1, 0] };
  let x = start.x, y = start.y;
  for (const order of [...document.querySelectorAll('[data-route-order]')].map((b) => b.getAttribute('aria-label') || '')) {
    if (order.includes('Avanzar')) {
      const [dx, dy] = vectors[names[h]];
      const nx = x + dx, ny = y + dy;
      if (!index.has(ny + ',' + nx) || box.has(ny + ',' + nx)) break;
      x = nx; y = ny;
    } else if (order.includes('izquierda')) h = (h + 3) % 4;
    else if (order.includes('derecha')) h = (h + 1) % 4;
  }
  return { x, y, index: index.get(y + ',' + x) };
})()`);

log.push(["predecir inicio", await program(), await feedback()]);
log.push(["predecir casillas", await cells()]);
await shot("8-predecir-1180x820");
log.push(["poner bandera mal", await clickAt(`document.querySelectorAll('button.orders-paths__cell')[0]`)]);
await sleep(300);
log.push(["bandera", await flagOf(), await feedback()]);
await shot("9-bandera-1180x820");
log.push(["soltar predecir", await click("Soltar el carrito")]);
log.push(["voces justo al soltar", await evaluate("window.__voices")]);
await sleep(1400);
log.push(["voces con el carrito parado", await evaluate("window.__voices")]);
log.push(["fallo predecir", await feedback()]);
await shot("10-predecir-fallo-1180x820");
log.push(["voces antes de soltar", await evaluate("window.__voices")]);
log.push(["probar otra vez", await click("Otro caso")]);
await sleep(400);
log.push(["bandera tras probar otra vez", await flagOf()]);
log.push(["fila del caso nuevo", await program()]);
const stop = await stopCell();
log.push(["parada calculada", stop]);
log.push(["poner bandera bien", await clickAt(`document.querySelectorAll('button.orders-paths__cell')[${stop.index}]`)]);
await sleep(300);
log.push(["soltar bien", await click("Soltar el carrito")]);
await sleep(1400);
log.push(["ganado predecir", await feedback()]);
await shot("11-predecir-ganado-1180x820");

// Los cuatro tamaños: primero el tablero de reparar (nivel 3) y después el de predecir (21).
await evaluate(`(() => { const s = document.querySelector('select'); s.value = '2'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(600);
for (const size of SIZES) {
  await send("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.width < 500 });
  await sleep(500);
  await shot(`7-${size.name}`);
}
await evaluate(`(() => { const s = document.querySelector('select'); s.value = '20'; s.dispatchEvent(new Event('change', { bubbles: true })); })()`);
await sleep(600);
await clickAt(`document.querySelectorAll('button.orders-paths__cell')[2]`);
await sleep(300);
for (const size of SIZES) {
  await send("Emulation.setDeviceMetricsOverride", { width: size.width, height: size.height, deviceScaleFactor: 1, mobile: size.width < 500 });
  await sleep(500);
  await shot(`12-predecir-${size.name}`);
}

log.push(["audio", await evaluate("window.__audio"), "voces", await evaluate("window.__voices")]);
log.push(["titulo", await evaluate("document.title")]);

console.log(JSON.stringify(log, null, 1));
ws.close();
chrome.kill("SIGKILL");
process.exit(0);
