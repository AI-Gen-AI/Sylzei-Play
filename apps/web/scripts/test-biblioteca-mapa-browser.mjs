import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createServer } from 'vite';
import { devToolsPort } from './devtools-port.mjs';

// La Biblioteca tal como la ve quien juega: se entra por el mapa del Nexo y la pantalla lleva
// cabecera y menu. Es donde se escondia «Soltar el carrito».
const delay = ms => new Promise(r => setTimeout(r, ms));
const root = fileURLToPath(new URL('..', import.meta.url));
const server = await createServer({ root, server: { host: '127.0.0.1', port: 0 },
  define: { __SYLZEI_BUILD_SHA__: JSON.stringify('prueba-biblioteca-mapa') } });
await server.listen();
const profile = await mkdtemp(join(tmpdir(), 'syl-biblio-mapa-'));
const chrome = spawn(process.env.CHROME_BIN || 'google-chrome', ['--headless=new', '--disable-background-networking',
  '--autoplay-policy=no-user-gesture-required', '--remote-debugging-port=0', `--user-data-dir=${profile}`]);
let sock;
try {
  const port = await devToolsPort(join(profile, 'DevToolsActivePort'), { alive: () => chrome.exitCode === null });
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p => p.type === 'page');
  sock = new WebSocket(page.webSocketDebuggerUrl); await new Promise(r => sock.addEventListener('open', r, { once: true }));
  let id = 0;
  const call = (method, params = {}) => new Promise((r, j) => { const token = ++id; const fn = e => { const m = JSON.parse(e.data); if (m.id === token) { sock.removeEventListener('message', fn); m.error ? j(Error(JSON.stringify(m.error))) : r(m.result); } }; sock.addEventListener('message', fn); sock.send(JSON.stringify({ id: token, method, params })); });
  const js = async expression => { const r = await call('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw Error(JSON.stringify(r.exceptionDetails)); return r.result.value; };
  async function expect(expr, what) { for (let i = 0; i < 100; i++) { if (await js(`Boolean(${expr})`)) return; await delay(80); } throw Error(what || expr); }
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
  /** Pulsacion de verdad: la que cuenta como gesto de quien juega. */
  async function tap(selector) {
    await js(`document.querySelector(${JSON.stringify(selector)})?.scrollIntoView({block:'center'})`);
    await delay(40);
    const point = await js(`(()=>{const el=document.querySelector(${JSON.stringify(selector)});if(!el)return null;const r=el.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()`);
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
    throw Error(`no aparece el boton «${text}»`);
  };
  const tapText = async text => { for (let a = 0; a < 3; a++) { try { await tap(await probe(text)); await js("delete document.querySelector('[data-probe]')?.dataset.probe"); return; } catch (error) { if (a === 2) { await capture('Sylzei-fallo.png'); throw Error(`no se pudo pulsar «${text}»: ${error.message} | ${(await js('document.body.innerText')).slice(0, 240).replace(/\n/g, ' / ')}`); } } } };

  /** Entra como quien juega: partida nueva, mapa del Nexo y la tarjeta de la Biblioteca. */
  async function enterFromMap() {
    await call('Page.navigate', { url: `http://127.0.0.1:${server.httpServer.address().port}/jugar` });
    await expect("document.querySelector('.choice-card')||document.querySelector('[data-world-slot]')", 'la entrada del juego no cargo');
    if (await js("Boolean(document.querySelector('.choice-card'))")) {
      await expect("([...document.querySelectorAll('button')].some(b=>/Nueva travesia|Nueva travesía/i.test(b.textContent)))", 'no hay partida nueva');
      await js("([...document.querySelectorAll('button')].find(b=>/Nueva travesia|Nueva travesía/i.test(b.textContent))).click()");
    }
    await expect("document.querySelector('[data-nav=\"map\"]:not(:disabled)')", 'no aparece el mapa');
    if (!(await js("Boolean(document.querySelector('[data-ux3-screen=\"map\"]'))"))) {
      await js("document.querySelector('[data-nav=\"map\"]').click()");
    }
    await expect("document.querySelector('[data-ux3-screen=\"map\"]')", 'el mapa no se abrio');
    await expect("document.querySelector('[data-world-place=\"biblioteca\"]')", 'la Biblioteca no tiene entrada en el mapa');
    await tap('[data-world-place="biblioteca"]');
    await expect("document.querySelector('.biblioteca[data-biblioteca-phase]')", 'la Biblioteca no se abrio desde el mapa');
  }
  /** La cabecera tiene que decir donde estas, y el primer bocadillo no puede ser un relleno. */
  async function checkChrome(where) {
    const contexto = await js("document.querySelector('.ux3-context strong')?.textContent ?? ''");
    if (contexto.trim() !== 'Biblioteca') throw Error(`${where}: la cabecera dice «${contexto}» y deberia decir «Biblioteca»`);
    const primero = await js("document.querySelector('.biblioteca__line')?.textContent?.trim() ?? ''");
    if (primero === '…' || primero === '') throw Error(`${where}: el primer bocadillo esta vacio o es un relleno`);
    const menu = await js("(()=>{const n=document.querySelector('[data-nav]')?.closest('nav,footer,div');return n?n.getBoundingClientRect().top:innerHeight;})()");
    return { contexto, primero, menu };
  }
  /** Lo que se mide: nada se sale por abajo ni queda debajo del menu. */
  const measures = [];
  async function fits(where, menuTop) {
    const m = JSON.parse(await js(`JSON.stringify({
      pantalla: innerHeight,
      alto: document.documentElement.scrollHeight,
      run: (()=>{const b=document.querySelector('.orders-paths__run');return b?b.getBoundingClientRect().bottom:0;})(),
      mandos: Math.max(...[...document.querySelectorAll('.orders-paths__actions button')].map(b=>b.getBoundingClientRect().bottom)),
      pista: document.querySelector('[data-route-help]')?document.querySelector('[data-route-help]').getBoundingClientRect().bottom:0,
      altoBoton: (()=>{const h=[...document.querySelectorAll('.orders-paths__actions button')].map(b=>b.getBoundingClientRect().height);return h.length?Math.min(...h):null;})(),
      ancho: document.documentElement.scrollWidth
    })`));
    measures.push({ where, ...m, menuTop: Math.round(menuTop) });
    if (m.ancho > await js('innerWidth')) throw Error(`${where}: se desborda a lo ancho (${m.ancho})`);
    if (m.run > menuTop + 1) {
      const trozos = await js(`JSON.stringify([...document.querySelectorAll('.biblioteca__talk,.biblioteca__goal,.biblioteca__board .orders-paths__board,.biblioteca__board .orders-paths__line,.biblioteca__board .orders-paths__actions,[data-biblioteca-miss],[data-biblioteca-hint],[data-route-help]')].map(el=>({c:el.className.slice(0,28),h:Math.round(el.getBoundingClientRect().height),y:Math.round(el.getBoundingClientRect().top)})))`);
      throw Error(`${where}: «Soltar el carrito» acaba en ${Math.round(m.run)} y el menu empieza en ${Math.round(menuTop)} | ${trozos}`);
    }
    if (m.mandos > menuTop + 1) throw Error(`${where}: los mandos acaban en ${Math.round(m.mandos)} y el menu empieza en ${Math.round(menuTop)}`);
    if (m.pista > menuTop + 1) throw Error(`${where}: la pista acaba en ${Math.round(m.pista)} y el menu empieza en ${Math.round(menuTop)}`);
    if (m.altoBoton !== null && m.altoBoton < 44) throw Error(`${where}: un mando mide ${m.altoBoton.toFixed(1)} px y tiene que llegar a 44`);
  }
  const waitIdle = async () => { for (let i = 0; i < 60; i++) { if (await js("!document.querySelector('.orders-paths__run')?.disabled")) return; await delay(80); } };

  const clickSel = async selector => { await js(`document.querySelector(${JSON.stringify(selector)})?.click()`); await delay(30); };
  const clickText = async text => { await js(`([...document.querySelectorAll('button')].find(b=>b.textContent.trim().includes(${JSON.stringify(text)})))?.click()`); await delay(30); };
  /** La solucion que da la propia familia, pedida a la pagina: la prueba juega, no adivina. */
  const solve = level => js(`(async()=>{const m=await import('/@id/@sylzei/core');return JSON.stringify(m.routeFamily.solve(m.ROUTES[${level} - 1]))})()`);
  /** Deja la fila vacia para que la solucion entre limpia. */
  async function clearLine() {
    for (let i = 0; i < 14 && (await js("document.querySelectorAll('[data-route-order]').length")); i++) {
      await clickSel('[data-route-order="1"]');
      if (await js("Boolean(document.querySelector('[data-route-order=\"1\"][aria-pressed=\"true\"]'))")) await clickSel('[data-route-remove="1"]');
    }
  }
  /** Juega un tablero con las ordenes de la familia, como lo haria quien juega. */
  async function playBoard(level) {
    for (const action of JSON.parse(await solve(level))) {
      if (action.kind === 'remove') { await clearLine(); continue; }
      if (action.kind === 'append') { await clickSel(`[data-route-add="${action.order}"]`); continue; }
      if (action.kind === 'run') {
        for (let i = 0; i < 4 && (await js("Boolean(document.querySelector('.orders-paths__run')?.disabled)")); i++) await delay(120);
        await clickSel('.orders-paths__run');
      }
    }
    for (let i = 0; i < 6 && (await js(`Boolean(document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]'))`)); i++) {
      if (await js("!document.querySelector('.orders-paths__run')?.disabled")) await clickSel('.orders-paths__run');
      await delay(300);
    }
    await expect(`!document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]')`, `${level}: el tablero ${level} no se cerro`);
  }

  const only = process.env.SYLZEI_SIZE;
  const sizes = [[320, 568, true, '320x568'], [390, 844, true, '390x844'], [844, 390, true, '844x390'], [1180, 820, false, '1180x820'], [820, 1180, false, '820x1180']]
    .filter(([, , , name]) => !only || only === name);

  for (const [w, h, mobile, name] of sizes) {
    await size(w, h, mobile);
    await enterFromMap();
    const { primero, menu } = await checkChrome(name);
    // Hasta el primer tablero, por el mismo camino que el cuento.
    await tapText('Seguir');
    await expect("document.querySelectorAll('.biblioteca__spots button').length===3", `${name}: los tres sitios del paseo`);
    await tap('[data-spot="nota"]');
    await expect("document.body.textContent.includes('Esta tarde hay cuento')", `${name}: la nota no se leyo`);
    await tap('[data-spot="carrito"]');
    await tapText('Seguir');
    await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", `${name}: no se abrio el tablero 1`);
    await fits(`${name} tablero 1, recien abierto`, menu);
    // El peor estado: un intento que no llega y las dos pistas a la vista.
    await tap('[data-route-add="F"]');
    await tap('.orders-paths__run');
    await waitIdle();
    await expect("document.querySelector('[data-biblioteca-miss]')", `${name}: al fallar no dice nada`);
    await fits(`${name} tablero 1, con la frase de fallo`, menu);
    await tapText('Pedir pista');
    await expect("document.querySelector('[data-biblioteca-hint=\"1\"]')", `${name}: la primera pista no aparece`);
    await tapText('Dime qué orden va');
    await expect("document.querySelector('[data-biblioteca-hint=\"2\"]')", `${name}: la segunda pista no aparece`);
    await fits(`${name} tablero 1, con las dos pistas`, menu);
    await capture(`Sylzei-3.6.1.02-mapa-tablero1-${name}.png`);
    // Las seis paginas del cuento, con cabecera y menu: es donde se escondia «Soltar el carrito».
    await clearLine();
    await waitIdle();
    await playBoard(1);
    for (const level of [2, 3, 4, 5, 6]) {
      if (level === 5) { await tapText('Seguir'); await expect("document.querySelector('[data-choice=\"1\"]')", `${name}: la eleccion de la pagina 4`); await tap('[data-choice="1"]'); await tapText('Seguir'); }
      await expect(`document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]')`, `${name}: no se abrio el tablero ${level}`);
      await fits(`${name} tablero ${level}, recien abierto`, menu);
      // El peor estado de cada pagina: un fallo y las dos pistas a la vista.
      if (await js("document.querySelector('.orders-paths__run').disabled")) await tap('[data-route-add="F"]');
      await tap('.orders-paths__run');
      await waitIdle();
      await expect("document.querySelector('[data-biblioteca-miss]')", `${name}: el tablero ${level} no dice la frase de fallo`);
      await fits(`${name} tablero ${level}, con la frase de fallo`, menu);
      await tapText('Pedir pista');
      await tapText('Dime qué orden va');
      await expect("document.querySelector('[data-biblioteca-hint=\"2\"]')", `${name}: el tablero ${level} no da la segunda pista`);
      await fits(`${name} tablero ${level}, con las dos pistas`, menu);
      if (level === 3) await capture(`Sylzei-3.6.1.02-mapa-tablero3-${name}.png`);
      await clearLine();
      await waitIdle();
      await playBoard(level);
    }
    await expect("document.querySelector('[data-teach=\"0\"]')", `${name}: la pregunta de la nota`);
    await fits(`${name} pregunta de la nota`, menu);
    await capture(`Sylzei-3.6.1.02-mapa-pregunta-${name}.png`);
    console.log(`Chrome ${name}: cabecera «Biblioteca», primer bocadillo «${primero.slice(0, 28)}…», y las seis paginas con los mandos a la vista: PASS (lo mas bajo: ${Math.round(Math.max(...measures.filter(m => m.where.startsWith(name)).map(m => m.mandos)))} de ${Math.round(menu)})`);
  }
} finally {
  sock?.close(); chrome.kill(); if (chrome.exitCode === null) await once(chrome, 'exit');
  await server.close(); await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
