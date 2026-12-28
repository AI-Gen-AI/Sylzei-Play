import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createServer } from 'vite';
import { devToolsPort } from './devtools-port.mjs';
const delay = ms => new Promise(r => setTimeout(r, ms));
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
  async function expect(expr, what) { for (let i = 0; i < 80; i++) { if (await js(`Boolean(${expr})`)) return; await delay(80); } throw Error(what || expr); }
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
    // Sin reducir el movimiento a proposito: el sonido de la casa se calla cuando hay reduccion.
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'no-preference' }] });
  }
  /** Centro del elemento, llevándolo antes a la vista como haría quien va a tocarlo. */
  async function centre(selector) {
    await js(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'center'})`);
    await delay(40);
    return js(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()`);
  }
  /** Pulsación real por CDP: es la que cuenta como gesto del niño y la que deja sonar el audio. */
  async function tap(selector) {
    const point = await centre(selector);
    if (!point) throw Error(`no existe ${selector}`);
    const [x, y] = point;
    if (touching) {
      await call('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
      await call('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await call('Input.dispatchMouseEvent', { type: 'mousePressed', x, y, button: 'left', clickCount: 1 });
      await call('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y, button: 'left', clickCount: 1 });
    }
  }
  const probe = async text => {
    for (let i = 0; i < 40; i++) {
      const found = await js(`(()=>{const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().includes(${JSON.stringify(text)}));if(!b)return null;b.dataset.probe='1';return true;})()`);
      if (found) return '[data-probe="1"]';
      await delay(50);
    }
    throw Error(`no aparece el botón «${text}»`);
  };
  const tapText = async text => { await tap(await probe(text)); await js("delete document.querySelector('[data-probe]')?.dataset.probe"); };
  const clickText = async text => { await js(`([...document.querySelectorAll('button')].find(b=>b.textContent.trim().includes(${JSON.stringify(text)}))).click()`); await delay(60); };
  const clickSelector = async selector => { await js(`document.querySelector(${JSON.stringify(selector)}).click()`); await delay(60); };
  const cues = () => js('window.__sylzeiCues()');
  const open = async (hero = 'max', sound = 'on') => {
    await call('Page.navigate', { url: `http://127.0.0.1:${server.httpServer.address().port}/tests/biblioteca-browser.html?hero=${hero}&sound=${sound}` });
    await expect("document.querySelector('.biblioteca h1')", 'no apareció la Biblioteca');
  };
  const follow = () => tapText('Seguir');

  /**
   * Juega un tablero con las órdenes que da la propia familia.
   * `tap` usa pulsaciones reales de CDP (lo que hace falta para el sonido); `click` es el camino
   * de siempre para los tableros con fila de partida, donde hay que quitar órdenes.
   */
  async function playBoard(level, mode = 'click') {
    const caseId = `biblioteca.${level}`;
    await expect(`document.querySelector('.biblioteca__board[data-case="${caseId}"]')`, `no se abrió el tablero ${level}`);
    const names = { F: 'Avanzar', L: 'Girar a la izquierda', R: 'Girar a la derecha' };
    for (const action of await js(`window.sylzeiSolve(${level})`)) {
      if (action.kind === 'remove') {
        const before = await js("document.querySelectorAll('[data-route-order]').length");
        for (let attempt = 0; attempt < 4; attempt++) {
          if ((await js("document.querySelectorAll('[data-route-order]').length")) < before) break;
          await clickSelector('[data-route-order="1"]');
          if (await js("Boolean(document.querySelector('[data-route-order=\"1\"][aria-pressed=\"true\"]'))")) await clickText('Quitar la orden 1');
        }
        if ((await js("document.querySelectorAll('[data-route-order]').length")) >= before) throw Error(`no se pudo quitar una orden en el tablero ${level}`);
      } else if (action.kind === 'append') {
        if (mode === 'tap') await tapText(names[action.order]); else await clickText(names[action.order]);
      } else if (action.kind === 'run') {
        for (let i = 0; i < 4 && !(await js("!document.querySelector('.orders-paths__run')?.disabled")); i++) await delay(120);
        if (mode === 'tap') await tap('.orders-paths__run'); else await clickSelector('.orders-paths__run');
      }
    }
    for (let i = 0; i < 4 && (await js(`Boolean(document.querySelector('.biblioteca__board[data-case="${caseId}"]'))`)); i++) {
      if (await js("!document.querySelector('.orders-paths__run')?.disabled")) await clickSelector('.orders-paths__run');
      await delay(350);
    }
    await expect(`!document.querySelector('.biblioteca__board[data-case="${caseId}"]')`, `el tablero ${level} no se cerró`);
  }

  // ---- Recorrido entero, con sonido, a tamaño de móvil y con pulsaciones reales ----
  await size(390, 844, true);
  await open();
  await expect("document.querySelector('.biblioteca h1')?.textContent==='El cuento de las seis páginas'", 'título');
  await capture('Sylzei-3.6.1.02-llegada-390.png');
  await follow();
  await expect("document.querySelectorAll('.biblioteca__spots button').length===3", 'los tres sitios del paseo');
  await tap('[data-spot="carrito"]');
  await expect("document.querySelectorAll('.biblioteca__spots button').length===3", 'el carrito no debería abrir el tablero sin la nota');
  await tap('[data-spot="arbol"]');
  await tap('[data-spot="nota"]');
  await expect("document.body.textContent.includes('Esta tarde hay cuento')", 'la nota no se leyó');
  await capture('Sylzei-3.6.1.02-nota-390.png');
  await tap('[data-spot="carrito"]');
  await follow();
  await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", 'el primer tablero no apareció');
  await capture('Sylzei-3.6.1.02-tablero1-390.png');
  if (await cues() !== 0) throw Error('sonó antes de tocar el tablero');
  await playBoard(1, 'tap');
  const trasTablero1 = await cues();
  if (trasTablero1 < 4) throw Error(`el tablero 1 solo pidió ${trasTablero1} efectos`);
  await playBoard(2, 'tap');
  if ((await cues()) <= trasTablero1) throw Error('el tablero 2 no pidió ningún efecto');
  for (const level of [3, 4]) await playBoard(level);
  await follow(); // flechas de nadie
  await expect("document.querySelector('[data-choice=\"1\"]')", 'la elección de las flechas de nadie');
  await capture('Sylzei-3.6.1.02-eleccion-390.png');
  await tap('[data-choice="1"]');
  await follow();
  for (const level of [5, 6]) await playBoard(level);
  await expect("document.querySelector('[data-teach=\"0\"]')", 'la pregunta de la nota');
  await capture('Sylzei-3.6.1.02-pregunta-390.png');
  const answer = await js('window.sylzeiTeachAnswer()');
  const wrong = [0, 1, 2].find(i => i !== answer);
  await tap(`[data-teach="${wrong}"]`);
  await expect("document.body.textContent.includes('solo llegará antes') || document.body.textContent.includes('no le servirá')", 'la razón equivocada no tuvo respuesta');
  await tap(`[data-teach="${answer}"]`);
  await follow();
  await expect("document.querySelector('[data-biblioteca-phase=\"finished\"]')", 'el cuento no terminó');
  await capture('Sylzei-3.6.1.02-fin-390.png');
  await expect('document.documentElement.scrollWidth<=innerWidth', 'se desborda a lo ancho en 390x844');
  console.log('Chrome 390x844: la Biblioteca entera jugada con pulsaciones reales y sonido (paseo, seis tableros, elección, pregunta y final): PASS');

  // ---- Con el silencio del aparato no se pide ni un efecto ----
  await open('max', 'off');
  await follow(); await tap('[data-spot="nota"]'); await tap('[data-spot="carrito"]'); await follow();
  await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", 'tablero 1 en silencio');
  await tapText('Avanzar'); await tap('.orders-paths__run');
  await delay(250);
  const enSilencio = await cues();
  if (enSilencio !== 0) throw Error(`con el aparato en silencio se pidieron ${enSilencio} efectos`);
  console.log('Chrome 390x844: con el silencio del aparato, ni un efecto: PASS');

  // ---- Los otros tres tamaños: se llega al primer tablero y se mira que quepa y se pueda jugar ----
  for (const [w, h, mobile, name] of [[320, 568, true, '320x568'], [1180, 820, false, '1180x820'], [820, 1180, false, '820x1180']]) {
    await size(w, h, mobile);
    await open('nova');
    await follow(); await tap('[data-spot="nota"]'); await tap('[data-spot="carrito"]'); await follow();
    await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", `tablero 1 en ${name}`);
    await capture(`Sylzei-3.6.1.02-tablero1-${name}.png`);
    await expect('document.documentElement.scrollWidth<=innerWidth', `se desborda a lo ancho en ${name}`);
    // Los mandos se ven sin desplazar la pantalla en el primer tablero, que es el que se abre solo.
    await expect("document.querySelector('.orders-paths__run').getBoundingClientRect().bottom<=innerHeight", `soltar el carrito queda fuera de ${name}`);
    await expect("[...document.querySelectorAll('.orders-paths__actions button')].every(b=>b.getBoundingClientRect().bottom<=innerHeight)", `los mandos quedan fuera de ${name}`);
    await playBoard(1, 'tap');
    console.log(`Chrome ${name}: Biblioteca con Nova, jugada y sin desbordes: PASS`);
  }
} finally {
  sock?.close(); chrome.kill(); if (chrome.exitCode === null) await once(chrome, 'exit');
  await server.close(); await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
