// Ficha dibujada de la pantalla del Experimento justo (3.6.7.15), niveles 1, 11 y 21 a 390 px.
//
// No es la pantalla: es la ficha para que Dirección la apruebe. Dibuja lo que el nivel enseña y lo que se toca,
// con las cuatro condiciones a la vista y las dos macetas una al lado de la otra.
//
// Uso: node apps/web/tools/fair-screen-sheet.mjs   (deja tres PNG en SYLZEI_EVIDENCE_DIR o en /tmp)

import { spawn } from "node:child_process";
import { mkdtemp, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { once } from "node:events";
import { devToolsPort } from "../scripts/devtools-port.mjs";

const delay = (ms) => new Promise((r) => setTimeout(r, ms));

/** Una maceta dibujada: el agua se ve dentro, la luz arriba, la maceta y el sitio se distinguen solos. */
function pot(name, settings, crece = 0) {
  const potColour = settings.maceta === "azul" ? "#2f5aa8" : "#b0442f";
  const shelf = settings.sitio === "estante";
  const sun = settings.luz === "sol";
  const waterTop = settings.agua === "mucho" ? 104 : 118;
  const place = shelf
    ? `<rect x="4" y="6" width="112" height="104" fill="#f6eedd"/><rect x="4" y="110" width="112" height="7" rx="2" fill="#c9a97a"/><rect x="4" y="117" width="112" height="15" fill="#e6d3ae"/>`
    : `<rect x="6" y="8" width="108" height="88" fill="#cfe4f5"/><rect x="58" y="8" width="6" height="88" fill="#a4bfd2"/><rect x="6" y="50" width="108" height="6" fill="#a4bfd2"/>`;
  const light = sun
    ? `<circle cx="102" cy="20" r="9" fill="#f2c14e"/>` +
      [0, 45, 90, 135, 180, 225, 270, 315].map((deg) => {
        const rad = (deg * Math.PI) / 180;
        return `<line x1="${(102 + Math.cos(rad) * 12).toFixed(1)}" y1="${(20 + Math.sin(rad) * 12).toFixed(1)}" x2="${(102 + Math.cos(rad) * 18).toFixed(1)}" y2="${(20 + Math.sin(rad) * 18).toFixed(1)}" stroke="#f2c14e" stroke-width="2.5"/>`;
      }).join("")
    : `<path d="M62 14 q16 12 34 0 q-6 18 -34 18 q-9 -10 0 -18" fill="#7d8fa3"/>`;
  return `<figure class="pot">
    <svg viewBox="0 0 120 140" width="120" height="140" role="img" aria-label="Maceta ${name}: ${describe(settings)}">
      ${place}${light}
      <rect x="40" y="${(82 - 26 * crece).toFixed(1)}" width="6" height="${(24 + 26 * crece).toFixed(1)}" fill="#3f7d3f"/>
      <ellipse cx="43" cy="${(80 - 26 * crece).toFixed(1)}" rx="${(14 + 4 * crece).toFixed(1)}" ry="${(7 + 2 * crece).toFixed(1)}" fill="#4f9b4f"/>
      <ellipse cx="${(55 + 2 * crece).toFixed(1)}" cy="${(86 - 22 * crece).toFixed(1)}" rx="${(10 + 3 * crece).toFixed(1)}" ry="${(5 + 2 * crece).toFixed(1)}" fill="#5cae5c"/>
      <path d="M26 102 h68 l-8 36 h-52 z" fill="${potColour}"/>
      <rect x="22" y="96" width="76" height="9" rx="3" fill="${potColour}"/>
      <path d="M30 ${waterTop} H 90 L 86 138 H 34 Z" fill="#29b6f6" opacity=".9"/>
      <line x1="30" y1="${waterTop}" x2="90" y2="${waterTop}" stroke="#8ee6ff" stroke-width="3"/>
      ${Array.from({ length: settings.agua === "mucho" ? 3 : 1 }, (_, i) => `<circle cx="${44 + i * 14}" cy="${waterTop - 5}" r="2.6" fill="#29b6f6"/>`).join("")}
    </svg>
    <figcaption>${name}</figcaption>
  </figure>`;
}

const describe = (s) =>
  [s.agua === "mucho" ? "mucha agua" : "poca agua", s.luz === "sol" ? "al sol" : "a la sombra", s.maceta === "azul" ? "maceta azul" : "maceta roja", s.sitio === "estante" ? "en el estante" : "en la ventana"].join(", ");

/** Un mando de los que se tocan. */
function lever(id, label, value, options, available) {
  const shown = value;
  const buttons = options
    .map((option) => `<button class="opt${option === shown ? " on" : ""}" ${available ? "" : "disabled"} data-lever="${id}" data-value="${option}">${option}</button>`)
    .join("");
  return `<div class="lever${available ? "" : " off"}" role="group" aria-label="${label}">
    <p class="lever__name">${label}</p>
    <div class="lever__opts">${buttons}</div>
  </div>`;
}

const LEVERS = {
  agua: ["poco", "mucho"],
  luz: ["sombra", "sol"],
  maceta: ["roja", "azul"],
  sitio: ["ventana", "estante"],
};
const NAMES = { agua: "Agua", luz: "Luz", maceta: "Maceta", sitio: "Sitio" };

function screen({ level, ask, a, b, available, answers = null, why = false, after = null }) {
  const levers = Object.keys(LEVERS)
    .map((id) => lever(id, NAMES[id], a[id], LEVERS[id], available.includes(id)))
    .join("");
  const answerRow = answers
    ? `<div class="answers" role="group" aria-label="Tu respuesta">${answers.map((x) => `<button class="answer">${x}</button>`).join("")}</div>`
    : "";
  return `<section class="screen" data-level="${level}">
    <header>
      <p class="where">Jardines de la Luz · Nova</p>
      <h1>Experimento justo</h1>
      <p class="ask">Nivel ${level} · ${ask}${why ? " y di por qué" : ""}</p>
    </header>
    <div class="pots">${pot("A", a)}${pot("B", b)}</div>
    ${after ? `<p class="after">Después de 3 días</p><div class="pots pots--after">${pot("A", a, after.a)}${pot("B", b, after.b)}</div><p class="verdict">${after.dice}</p>` : ""}
    <div class="levers">${levers}</div>
    ${answerRow}
    <div class="actions">
      <button class="run">${answers ? "Comprobar" : "Pasar los días"}</button>
      <button class="hint">Pedir pista</button>
    </div>
    <p class="days">Días que pasan: 3</p>
  </section>`;
}

const CSS = `
* { box-sizing: border-box; }
body { margin: 0; background: #101a2b; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
.screen { width: 390px; padding: 12px 14px 18px; color: #26311f;
  background: radial-gradient(120% 70% at 50% 0%, #fbf6e6 0%, #efe4c8 55%, #e4d5b2 100%);
  border: 2px solid #b89b63; border-radius: 14px; box-shadow: 0 4px 0 #b89b63; }
.where { margin: 0; font-size: 11px; letter-spacing: .12em; text-transform: uppercase; color: #7a6a45; }
h1 { margin: 2px 0 4px; font-size: 22px; color: #3d4a2b; }
.ask { margin: 0 0 8px; font-size: 14px; color: #4f5a3c; }
.pots { display: flex; gap: 10px; justify-content: center; background: #cbb98d; border-radius: 12px;
  padding: 8px; box-shadow: inset 0 0 0 2px #b89b63, inset 0 2px 6px #a58f5d; }
.pot { margin: 0; display: grid; justify-items: center; gap: 2px; }
.pot figcaption { font-size: 12px; font-weight: 700; color: #3d4a2b; }
.levers { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-top: 10px; }
.lever { background: #fffdf3; border: 2px solid #d3c49b; border-radius: 10px; padding: 6px 8px 8px; }
.lever.off { opacity: .45; }
.lever__name { margin: 0 0 4px; font-size: 12px; color: #6b6244; }
.lever__opts { display: flex; gap: 6px; }
.opt, .answer, .run, .hint { min-height: 44px; min-width: 44px; border-radius: 10px; border: 2px solid #9aa877;
  background: linear-gradient(#fdfbf2, #eee3c6); color: #33401f; font: inherit; font-size: 14px; padding: 4px 10px; }
.opt { flex: 1; font-size: 13px; }
.opt.on { box-shadow: inset 0 0 0 3px #6f9a3e; font-weight: 700; }
.answers { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 10px; }
.answer { flex: 1 1 calc(50% - 6px); }
.actions { display: flex; gap: 8px; margin-top: 10px; }
.run { flex: 1; background: linear-gradient(#8fbf4f, #6f9a3e); color: #fdfbf2; border-color: #567a2e; font-weight: 700; }
.hint { flex: 0 0 auto; }
.days { margin: 8px 0 0; font-size: 12px; color: #6b6244; text-align: center; }
.after { margin: 10px 0 4px; font-size: 12px; letter-spacing: .08em; text-transform: uppercase; color: #7a6a45; text-align: center; }
.pots--after { padding-block: 4px; }
.verdict { margin: 6px 0 0; font-size: 13px; color: #3d4a2b; text-align: center; font-weight: 600; }
`;

const A = { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" };
const NIVELES = [
  { level: 1, ask: "Que solo cambie el agua", a: { ...A }, b: { ...A, agua: "mucho" }, available: ["agua"], after: { a: 0, b: 0.8, dice: "La B crece más: solo cambió el agua." } },
  { level: 11, ask: "Cambia solo la maceta y mira qué pasa", a: { ...A }, b: { ...A, maceta: "azul" }, available: ["agua", "luz", "maceta"], after: { a: 0.6, b: 0.6, dice: "Crecen igual: la maceta no influye." } },
  {
    level: 21,
    ask: "¿Cuál crecerá más?",
    a: { ...A, agua: "mucho", maceta: "azul" },
    b: { ...A, maceta: "azul" },
    available: ["agua", "luz", "maceta", "sitio"],
    answers: ["Crece la A", "Crece la B", "Crecen igual", "No se puede saber"],
    after: { a: 0.9, b: 0.35, dice: "Crece la A, y se puede decir por qué: solo cambió el agua." },
  },
];

const html = `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ficha del Experimento justo</title><style>${CSS}</style></head><body>
${NIVELES.map(screen).join("\n")}
</body></html>`;

const dir = await mkdtemp(join(tmpdir(), "syl-fair-sheet-"));
const file = join(dir, "ficha.html");
await writeFile(file, html);

const profile = await mkdtemp(join(tmpdir(), "syl-fair-chrome-"));
const chrome = spawn(process.env.CHROME_BIN || "google-chrome", ["--headless=new", "--disable-background-networking", "--remote-debugging-port=0", `--user-data-dir=${profile}`]);
let sock;
try {
  const port = await devToolsPort(join(profile, "DevToolsActivePort"), { alive: () => chrome.exitCode === null });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((p) => p.type === "page");
  sock = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => sock.addEventListener("open", r, { once: true }));
  let id = 0;
  const call = (method, params = {}) => new Promise((r, j) => {
    const token = ++id;
    const fn = (e) => { const m = JSON.parse(e.data); if (m.id === token) { sock.removeEventListener("message", fn); m.error ? j(Error(JSON.stringify(m.error))) : r(m.result); } };
    sock.addEventListener("message", fn);
    sock.send(JSON.stringify({ id: token, method, params }));
  });
  const js = async (expression) => (await call("Runtime.evaluate", { expression, returnByValue: true })).result.value;
  // Ancho de verdad, 390; el alto es el de un móvil y la captura se lleva la página entera por debajo.
  await call("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await call("Page.navigate", { url: `file://${file}` });
  await delay(400);
  const out = process.env.SYLZEI_EVIDENCE_DIR || "/tmp";
  const pequenos = [];
  // Una sola captura de la ficha entera y los recuadros de cada nivel, para recortarlos aparte.
  const rects = {};
  for (const { level } of NIVELES) {
    rects[level] = await js(`(()=>{const r=document.querySelector('[data-level="${level}"]').getBoundingClientRect();return {x:Math.round(r.x),y:Math.round(r.y+scrollY),width:Math.round(r.width),height:Math.round(r.height)};})()`);
    const chicos = await js(`[...document.querySelectorAll('[data-level="${level}"] button')].filter(b=>{const r=b.getBoundingClientRect();return r.width<44||r.height<44;}).map(b=>b.textContent.trim()+' '+Math.round(b.getBoundingClientRect().width)+'x'+Math.round(b.getBoundingClientRect().height))`);
    if (chicos.length) pequenos.push({ level, chicos });
  }
  const { data } = await call("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  await writeFile(join(out, "Sylzei-3.6.7.15-experimento-ficha-390.png"), Buffer.from(data, "base64"));
  const small = pequenos;
  console.log(JSON.stringify({ ficha: file, botonesPequenos: pequenos, recuadros: rects, png: "Sylzei-3.6.7.15-experimento-ficha-390.png" }, null, 2));
} finally {
  sock?.close();
  chrome.kill();
  if (chrome.exitCode === null) await once(chrome, "exit");
  await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
  await rm(dir, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
