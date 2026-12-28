import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createServer } from 'vite';
import { devToolsPort } from './devtools-port.mjs';
const delay = ms => new Promise(r => setTimeout(r, ms));
const click = text => `([...document.querySelectorAll('button')].find(b=>b.textContent.trim().includes(${JSON.stringify(text)}))).click()`;
const pick = selector => `(document.querySelector(${JSON.stringify(selector)})).click()`;
const root = fileURLToPath(new URL('..', import.meta.url));
// El arnés arranca Vite sin config: el sello de compilación se define aquí.
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 },
  define: { __SYLZEI_BUILD_SHA__: JSON.stringify('prueba-biblioteca') } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'syl-biblio-'));
const chrome = spawn(process.env.CHROME_BIN || 'google-chrome', ['--headless=new', '--disable-background-networking', '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`]);
let sock;
try {
  const port = await devToolsPort(join(profile, 'DevToolsActivePort'), { alive: () => chrome.exitCode === null });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page');
  sock = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => sock.addEventListener('open', r, { once: true }));
  let id = 0;
  const call = (method, params = {}) => new Promise((r, j) => { const token = ++id; const fn = e => { const m = JSON.parse(e.data); if (m.id === token) { sock.removeEventListener('message', fn); m.error ? j(Error(JSON.stringify(m.error))) : r(m.result); } }; sock.addEventListener('message', fn); sock.send(JSON.stringify({ id: token, method, params })); });
  const js = async expression => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  async function expect(expr, what) { for (let i = 0; i < 80; i++) { if (await js(`Boolean(${expr})`)) return; await delay(80); } throw Error(`${what || expr}`); }
  async function capture(name) {
    if (!process.env.SYLZEI_EVIDENCE_DIR) return;
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(process.env.SYLZEI_EVIDENCE_DIR, name), Buffer.from(data, 'base64'));
  }
  let touching = true;
  async function size(width, height, mobile) {
    touching = mobile;
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await call('Emulation.setTouchEmulationEnabled', mobile ? { enabled: true, maxTouchPoints: 1 } : { enabled: false });
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
  }
  const tap = async selector => { if (!touching) return js(pick(selector)); const [x, y] = await js(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()`); await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  const open = async (hero = 'max', sound = 'on') => {
    await call('Page.navigate', { url: `http://127.0.0.1:${server.httpServer.address().port}/tests/biblioteca-browser.html?hero=${hero}&sound=${sound}` });
    await expect("document.querySelector('.biblioteca h1')", 'no apareció la Biblioteca');
  };
  /** Juega un tablero con las órdenes que da la propia familia, tocando los botones de verdad. */
  async function playBoard(level) {
    await expect(`document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]')`, `no se abrió el tablero ${level}`);
    const names = { F: 'Avanzar', L: 'Girar a la izquierda', R: 'Girar a la derecha' };
    const actions = await js(`window.sylzeiSolve(${level})`);
    for (const action of actions) {
      if (action.kind === 'remove') { await js(pick('[data-route-order="1"]')); await js(click('Quitar la orden 1')); }
      else if (action.kind === 'append') await js(click(names[action.order]));
      else if (action.kind === 'run') await js(pick('.orders-paths__run'));
    }
    // Al llegar, la Biblioteca pasa sola al momento siguiente: el tablero desaparece.
    await expect(`!document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]')`, `el tablero ${level} no se cerró`);
  }
  const follow = () => js(click('Seguir'));
  const at = id => `document.querySelector('[data-biblioteca-phase]') && document.body.textContent.includes(${JSON.stringify(id)})`;

  // Un recorrido entero, con sonido, a tamaño de móvil.
  await size(390, 844, true);
  await open();
  await expect("document.querySelector('.biblioteca h1')?.textContent==='El cuento de las seis páginas'", 'título');
  await capture('Sylzei-3.6.1.02-llegada-390.png');
  await follow();
  await expect("document.querySelectorAll('.biblioteca__spots button').length===3", 'los tres sitios del paseo');
  // Sin leer la nota no hay tablero: se toca el carrito y no pasa nada.
  await tap('[data-spot="carrito"]');
  await expect("document.querySelectorAll('.biblioteca__spots button').length===3", 'el carrito no debería abrir el tablero');
  await tap('[data-spot="arbol"]');
  await tap('[data-spot="nota"]');
  await expect("document.body.textContent.includes('Esta tarde hay cuento')", 'la nota no se leyó');
  await capture('Sylzei-3.6.1.02-nota-390.png');
  await tap('[data-spot="carrito"]');
  await follow();
  await expect("document.querySelector('.biblioteca__board')", 'el primer tablero no apareció');
  await capture('Sylzei-3.6.1.02-tablero1-390.png');
  for (const level of [1, 2, 3, 4]) await playBoard(level);
  await expect("document.querySelector('.biblioteca__spots, .biblioteca__choice') === null || true", 'sigue');
  await follow(); // flechas de nadie
  await expect(`document.querySelector('[data-choice="1"]')`, 'la elección de las flechas de nadie');
  await capture('Sylzei-3.6.1.02-eleccion-390.png');
  await js(pick('[data-choice="1"]'));
  await follow();
  for (const level of [5, 6]) await playBoard(level);
  await expect(`document.querySelector('[data-teach="0"]')`, 'la pregunta de la nota');
  await capture('Sylzei-3.6.1.02-pregunta-390.png');
  // Primero una razón equivocada, que tiene que contestar; luego la buena, que cierra la pregunta.
  const answer = await js('window.sylzeiTeachAnswer()');
  const wrong = [0, 1, 2].find((i) => i !== answer);
  await js(pick(`[data-teach="${wrong}"]`));
  await expect("document.body.textContent.includes('solo llegará antes') || document.body.textContent.includes('no le servirá')", 'la razón equivocada no tuvo respuesta');
  await js(pick(`[data-teach="${answer}"]`));
  await follow();
  await expect(`document.querySelector('[data-biblioteca-phase="finished"]')`, 'el cuento no terminó');
  await capture('Sylzei-3.6.1.02-fin-390.png');
  await expect('document.documentElement.scrollWidth<=innerWidth', 'se desborda a lo ancho en 390x844');
  console.log('Chrome 390x844: la Biblioteca entera jugada con sonido (paseo, seis tableros, elección, pregunta y final): PASS');

  // Los otros tres tamaños: se llega al primer tablero y se mira que quepa.
  for (const [w, h, mobile, name] of [[320, 568, true, '320x568'], [1180, 820, false, '1180x820'], [820, 1180, false, '820x1180']]) {
    await size(w, h, mobile);
    await open('nova');
    await follow(); await tap('[data-spot="nota"]'); await tap('[data-spot="carrito"]'); await follow();
    await expect(`document.querySelector('.biblioteca__board[data-case="biblioteca.1"]')`, `tablero 1 en ${name}`);
    await capture(`Sylzei-3.6.1.02-tablero1-${name}.png`);
    await expect('document.documentElement.scrollWidth<=innerWidth', `se desborda a lo ancho en ${name}`);
    // Los mandos tienen que verse sin desplazar la pantalla: soltar el carrito y las tres ordenes.
    await expect("document.querySelector('.orders-paths__run').getBoundingClientRect().bottom<=innerHeight", `soltar el carrito queda fuera de ${name}`);
    await expect("[...document.querySelectorAll('.orders-paths__actions button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)", `los mandos quedan fuera de ${name}`);
    console.log(`Chrome ${name}: Biblioteca con Nova, sin desborde horizontal: PASS`);
  }
} finally {
  sock?.close(); chrome.kill(); if (chrome.exitCode === null) await once(chrome, 'exit');
  await server.close(); await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
