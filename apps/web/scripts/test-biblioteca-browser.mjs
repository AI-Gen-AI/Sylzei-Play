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
    // La captura se toma con la pantalla ya pintada: si no, salen restos del botón anterior.
    await js('new Promise((r)=>requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(r,180))))');
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    await writeFile(join(process.env.SYLZEI_EVIDENCE_DIR, name), Buffer.from(data, 'base64'));
  }
  let touching = true;
  async function size(width, height, mobile, fast = false) {
    touching = mobile;
    await call('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
    await call('Emulation.setTouchEmulationEnabled', mobile ? { enabled: true, maxTouchPoints: 1 } : { enabled: false });
    // Sin reducir el movimiento a proposito: el sonido de la casa se calla cuando hay reduccion.
    await call('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: fast ? 'reduce' : 'no-preference' }] });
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
      const found = await js(`(()=>{const t=${JSON.stringify(text)};const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().includes(t))||[...document.querySelectorAll('button:not([data-route-order])')].find(b=>(b.getAttribute('aria-label')||'').includes(t));if(!b)return null;b.dataset.probe='1';return true;})()`);
      if (found) return '[data-probe="1"]';
      await delay(50);
    }
    throw Error(`no aparece el botón «${text}»`);
  };
  // Si la pantalla se repinta entre mirar y tocar, el boton se busca otra vez.
  const tapText = async text => {
    for (let attempt = 0; attempt < 3; attempt++) {
      const selector = await probe(text);
      try { await tap(selector); await js("delete document.querySelector('[data-probe]')?.dataset.probe"); return; }
      catch { if (attempt === 2) throw Error(`no se pudo pulsar «${text}»`); }
    }
  };
  const clickText = async text => { await js(`(()=>{const t=${JSON.stringify(text)};const b=[...document.querySelectorAll('button')].find(b=>b.textContent.trim().includes(t))||[...document.querySelectorAll('button:not([data-route-order])')].find(b=>(b.getAttribute('aria-label')||'').includes(t));b.click();})()`); await delay(30); };
  const clickSelector = async selector => { await js(`document.querySelector(${JSON.stringify(selector)})?.click()`); await delay(30); };
  const cues = () => js('window.__sylzeiCues()');
  /** Las grabaciones que la pantalla ha pedido hasta ahora, en su orden. */
  const heard = async () => JSON.parse(await js("JSON.stringify(performance.getEntriesByType('resource').map(r=>r.name.match(/assets\\/voice\\/biblioteca\\/(.+)\\.mp3/)?.[1]).filter(Boolean))"));
  const speaks = async (id, what) => { for (let i = 0; i < 100; i++) { if ((await heard()).includes(id)) return; await delay(80); } throw Error(`${what}: no se pidió ${id}; se oyó ${await heard()}`); };
  const open = async (hero = 'max', sound = 'on', beat = null) => {
    await call('Page.navigate', { url: `http://127.0.0.1:${server.httpServer.address().port}/tests/biblioteca-browser.html?hero=${hero}&sound=${sound}${beat ? `&beat=${beat}` : ''}` });
    await expect("document.querySelector('.biblioteca h1')", 'no apareció la Biblioteca');
  };
  const follow = () => tapText('Seguir');

  /**
   * Juega un tablero con las órdenes que da la propia familia.
   * `tap` usa pulsaciones reales de CDP (lo que hace falta para el sonido); `click` es el camino
   * de siempre para los tableros con fila de partida, donde hay que quitar órdenes.
   */
  async function playBoard(level, mode = 'click', esperadas = null) {
    const caseId = `biblioteca.${level}`;
    await expect(`document.querySelector('.biblioteca__board[data-case="${caseId}"]')`, `no se abrió el tablero ${level}`);
    const names = { F: 'Avanzar', L: 'Girar a la izquierda', R: 'Girar a la derecha' };
    for (const action of await js(`window.sylzeiSolve(${level})`)) {
      if (action.kind === 'remove') {
        // Si la fila ya se vacio al probar el peor estado, no hay nada que quitar.
        if (!(await js("document.querySelectorAll('[data-route-order]').length"))) continue;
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
    await expect(`!document.querySelector('.biblioteca__board[data-case="${caseId}"]')`, `el tablero ${level} no se cerro`);
    // Lo que paga la tabla provisional: el ejemplo no paga y las paginas 2 a 6 si, una vez.
    const chispas = esperadas ?? { 1: 0, 2: 25, 3: 30, 4: 25, 5: 30, 6: 25 }[level];
    const visto = await js("document.querySelector('[data-biblioteca-award]')?.dataset.bibliotecaAward ?? ''");
    if (chispas === 0 ? visto !== '' : visto !== String(chispas)) throw Error(`el tablero ${level} dijo ${visto || 'nada'} de puntos y tocaban ${chispas}`);
  }

  /** La hoja de la Biblioteca llega aparte: medir antes de que se aplique es medir otra pantalla. */
  async function waitStyles() {
    for (let i = 0; i < 100; i++) {
      const ready = await js("(()=>{const el=document.querySelector('.biblioteca');if(!el)return false;return getComputedStyle(el).backgroundImage!=='none';})()");
      if (ready) return;
      await delay(50);
    }
    throw Error('la hoja de estilos de la Biblioteca no llego a aplicarse');
  }

  /** Todo lo que se toca mide 44x44 o más (respuesta 3 de la revisión del 30/12). */
  async function touchTargets(where) {
    const small = JSON.parse(await js(`JSON.stringify([...document.querySelectorAll('.biblioteca button')].filter(b=>{const r=b.getBoundingClientRect();return r.width<43.5||r.height<43.5;}).map(b=>{const r=b.getBoundingClientRect();return b.textContent.trim().slice(0,24)+' '+Math.round(r.width)+'x'+Math.round(r.height);}))`));
    if (small.length) throw Error(`${where}: hay botones por debajo de 44x44: ${small.join(' | ')}`);
  }

  /** Revisión del 30/12, punto 2 y punto 5: el tablero se lleva el ancho y no se apilan frases
      ni se llena de botones con texto. */
  async function boardRules(where) {
    const out = JSON.parse(await js(`(()=>{
      const box=document.querySelector('.biblioteca__board'); if(!box) return JSON.stringify({missing:true});
      const board=box.querySelector('.orders-paths__board'); if(!board) return JSON.stringify({missing:true});
      const r=board.getBoundingClientRect();
      const letters=b=>/[a-záéíóúñ]/i.test(b.textContent);
      const textButtons=[...box.querySelectorAll('button')].filter(b=>{const q=b.getBoundingClientRect();return q.width>0&&q.height>0&&letters(b);}).map(b=>b.textContent.trim().slice(0,20));
      const phrases=[...box.querySelectorAll('.biblioteca__goal, .biblioteca__said, [data-route-feedback], [data-route-help]')]
        .filter(p=>{const q=p.getBoundingClientRect();return q.height>0&&q.width>0&&p.textContent.trim().length>0;}).map(p=>p.textContent.trim().slice(0,26));
      const zona=document.querySelector('.biblioteca').getBoundingClientRect();
      return JSON.stringify({share:r.width/innerWidth, dentro:r.width/zona.width, ancho:Math.round(r.width), pantalla:innerWidth, textButtons, phrases});
    })()`));
    if (out.missing) throw Error(`${where}: no hay tablero que medir`);
    // En el móvil, el tablero se lleva la mitad de la pantalla; en pantalla grande, casi toda la zona.
    const minimo = 0.5;
    // La mitad de la pantalla se pide en el móvil; en pantalla ancha manda el ancho de la zona.
    if (out.pantalla <= 480 && out.share < minimo) throw Error(`${where}: el tablero mide ${out.ancho} px y es el ${Math.round(out.share*100)}% del ancho, menos de la mitad`);
    if (out.textButtons.length > 2) throw Error(`${where}: ${out.textButtons.length} botones con texto en el tablero: ${out.textButtons.join(' | ')}`);
    if (out.phrases.length > 1) throw Error(`${where}: ${out.phrases.length} frases a la vista: ${out.phrases.join(' | ')}`);
  }

  /** Los mandos, a la vista sin desplazar la pantalla. */
  const measures = [];
  async function fits(where) {
    const { alto, pantalla, run, mandos, pista } = JSON.parse(await js("JSON.stringify({alto:document.documentElement.scrollHeight,pantalla:innerHeight,run:document.querySelector('.orders-paths__run').getBoundingClientRect().bottom,mandos:Math.max(...[...document.querySelectorAll('.orders-paths__actions button')].map(b=>b.getBoundingClientRect().bottom)),pista:document.querySelector('[data-route-help]')?document.querySelector('[data-route-help]').getBoundingClientRect().bottom:0})"));
    if (alto > pantalla + 1) throw Error(`${where}: la página mide ${alto} y la pantalla ${pantalla}`);
    if (run > pantalla + 1) throw Error(`${where}: soltar el carrito acaba en ${run} de ${pantalla}`);
    if (mandos > pantalla + 1) throw Error(`${where}: los mandos acaban en ${mandos} de ${pantalla}`);
    if (pista > pantalla + 1) throw Error(`${where}: la pista acaba en ${pista} de ${pantalla}`);
    measures.push({ where, alto, pantalla, run: Math.round(run), mandos: Math.round(mandos) });
  }
  const waitIdle = async () => { for (let i = 0; i < 60; i++) { if (await js("!document.querySelector('.orders-paths__run')?.disabled")) return; await delay(80); } };
  /** Deja la fila vacía para que la solución de la familia entre limpia. */
  async function clearLine() {
    for (let i = 0; i < 14 && (await js("document.querySelectorAll('[data-route-order]').length")); i++) {
      await clickSelector('[data-route-order="1"]');
      if (await js("Boolean(document.querySelector('[data-route-order=\"1\"][aria-pressed=\"true\"]'))")) await clickText('Quitar la orden 1');
    }
  }

  /** El peor estado de la pantalla: el fallo y las dos pistas del guion, todo a la vista. */
  async function worstState(where, shot, level) {
    const script = await js(`window.sylzeiScript(${level})`);
    if (!script) throw Error(`${where}: el guion no tiene frases para este tablero`);
    // Un intento que no llega, para que la pantalla diga la frase de fallo del guion.
    if (await js("document.querySelector('.orders-paths__run').disabled")) await tapText('Avanzar');
    await tap('.orders-paths__run');
    await waitIdle();
    await expect(`document.querySelector('[data-biblioteca-miss]')?.textContent.includes(${JSON.stringify(script.miss)})`, `${where}: al fallar no dice la frase del guion`);
    await expect("/^(Max|Nova)\\s/.test(document.querySelector('[data-biblioteca-miss]')?.textContent.trim() ?? '')", `${where}: la frase de fallo no dice quien la dice`);
    await fits(`${where}, con la frase de fallo a la vista`);
    // Y las pistas: la primera y la segunda, con sus frases.
    await tapText('Pedir pista');
    await expect(`document.querySelector('[data-biblioteca-hint="1"]')?.textContent.includes(${JSON.stringify(script.hints[0])})`, `${where}: la primera pista no dice la frase del guion`);
    await tapText('Dime qué orden va');
    const segunda = script.hints[Math.min(1, script.hints.length - 1)];
    await expect(`document.querySelector('[data-biblioteca-hint="2"]')?.textContent.includes(${JSON.stringify(segunda)})`, `${where}: la segunda pista no dice la frase del guion`);
    // La segunda pista ya no manda mirar: dice qué orden va en el primer sitio donde se aparta.
    await expect("document.querySelector('[data-route-help]')?.textContent.includes('va «')", `${where}: la segunda pista no dice que orden va`);
    // Quien la dice tiene que verse, tambien en el movil pequeno.
    await expect("/^(Max|Nova)\\s/.test(document.querySelector('[data-biblioteca-hint=\"2\"]')?.textContent.trim() ?? '')", `${where}: la pista no dice quien la dice`);

    await fits(`${where}, con la pista y el aviso a la vista`);
    await boardRules(`${where}, con la pista pedida`);
    if (shot) await capture(shot);
    await clearLine();
    await waitIdle();
  }
  /** El cuento entero, con un tablero detrás de otro, comprobando los mandos en cada uno. */
  async function playAll(where, hero, sound) {
    await open(hero, sound ? 'on' : 'off');
    await waitStyles();
    await follow();
    await expect("document.querySelectorAll('.biblioteca__spots button').length===3", `${where}: los tres sitios del paseo`);
    await tap('[data-spot="carrito"]');
    await expect("document.querySelectorAll('.biblioteca__spots button').length===3", `${where}: el carrito no debería abrir el tablero sin la nota`);
    await tap('[data-spot="arbol"]');
    await tap('[data-spot="nota"]');
    await expect("document.body.textContent.includes('Esta tarde hay cuento')", `${where}: la nota no se leyó`);
    // La nota del atril paga descubrir: 5.
    if (await js("document.querySelector('[data-biblioteca-award]')?.dataset.bibliotecaAward ?? ''") !== '5') throw Error(`${where}: la nota no dijo sus 5 chispas`);
    if (where === '390x844') await capture('Sylzei-3.6.1.02-nota-390.png');
    await tap('[data-spot="carrito"]');
    await follow();
    for (const level of [1, 2, 3, 4, 5, 6]) {
      await expect(`document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]')`, `${where}: no se abrió el tablero ${level}`);
      if (where === '390x844' && level === 1) await capture('Sylzei-3.6.1.02-tablero1-390.png');
      if (where !== '390x844') await capture(`Sylzei-3.6.1.02-tablero${level}-${where}.png`);
      await fits(`${where} tablero ${level}, recién abierto`);
      await touchTargets(`${where} tablero ${level}`);
      await boardRules(`${where} tablero ${level}, recién abierto`);
      await worstState(`${where} tablero ${level}`, level === 5 ? `Sylzei-3.6.1.02-tablero5-peor-${where}.png` : null, level);
      await playBoard(level, sound && level <= 2 ? 'tap' : 'click');
      if (level === 4) {
        await follow();
        await expect("document.querySelector('[data-choice=\"1\"]')", `${where}: la elección de las flechas de nadie`);
        if (where === '390x844') await capture('Sylzei-3.6.1.02-eleccion-390.png');
        await tap('[data-choice="1"]');
        // Seguir las flechas con el dedo paga descubrir: 5.
        if (await js("document.querySelector('[data-biblioteca-award]')?.dataset.bibliotecaAward ?? ''") !== '5') throw Error(`${where}: la elección no dijo sus 5 chispas`);
        await follow();
      }
    }
    await expect("document.querySelector('[data-teach=\"0\"]')", `${where}: la pregunta de la nota`);
    if (where === '390x844') await capture('Sylzei-3.6.1.02-pregunta-390.png');
    const answer = await js('window.sylzeiTeachAnswer()');
    await tap(`[data-teach="${[0, 1, 2].find(i => i !== answer)}"]`);
    await expect("document.body.textContent.includes('solo llegará antes') || document.body.textContent.includes('no le servirá')", `${where}: la razón equivocada no tuvo respuesta`);
    await tap(`[data-teach="${answer}"]`);
    // La pregunta paga enseñar: 5 y 10, o sea 15.
    if (await js("document.querySelector('[data-biblioteca-award]')?.dataset.bibliotecaAward ?? ''") !== '15') throw Error(`${where}: la pregunta no dijo sus 15 chispas`);
    await follow();
    await expect("document.querySelector('[data-biblioteca-phase=\"finished\"]')", `${where}: el cuento no terminó`);
    if (where === '390x844') await capture('Sylzei-3.6.1.02-fin-390.png');
    if (await js('document.documentElement.scrollWidth') > await js('innerWidth')) throw Error(`${where}: se desborda a lo ancho`);
  }

  const only = process.env.SYLZEI_SIZE;
  const sizes = [[390, 844, true, '390x844'], [320, 568, true, '320x568'], [1180, 820, false, '1180x820'], [820, 1180, false, '820x1180']]
    .filter(([, , , name]) => !only || only === name);

  let opened = false;
  /** Abre la zona directamente en un tablero y lo mide en su peor estado. */
  async function checkBoard(where, level) {
    if (!opened) { await open(where === '390x844' ? 'max' : 'nova', 'off', `pagina-${level}`); opened = true; }
    else await js(`window.__sylzeiGoTo('pagina-${level}')`);
    await waitStyles();
    await expect(`document.querySelector('.biblioteca__board[data-case="biblioteca.${level}"]')`, `${where}: no se abrio el tablero ${level}`);
    await fits(`${where} tablero ${level}, recien abierto`);
    await worstState(`${where} tablero ${level}`, `Sylzei-3.6.1.02-tablero${level}-peor-${where}.png`, level);
  }

  for (const [w, h, mobile, name] of process.env.SYLZEI_SKIP_SIZES ? [] : sizes) {
    await size(w, h, mobile, name !== '390x844');
    if (name === '390x844') {
      // Un solo recorrido entero, el que prueba la historia de principio a fin y el sonido.
      await playAll(name, 'max', true);
      if (await cues() < 4) throw Error(`solo se pidieron ${await cues()} efectos con sonido`);
      // Y el silencio del aparato: ni un efecto aunque se pulse lo mismo.
      await open('max', 'off');
      await follow(); await tap('[data-spot="nota"]'); await tap('[data-spot="carrito"]'); await follow();
      await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", 'tablero 1 en silencio');
      await tapText('Avanzar'); await tap('.orders-paths__run');
      await delay(250);
      const enSilencio = await cues();
      if (enSilencio !== 0) throw Error(`con el aparato en silencio se pidieron ${enSilencio} efectos`);
    } else {
      // En los demas tamanos no se repite el recorrido: se abre cada tablero que toca medir.
      opened = false;
      for (const level of name === '320x568' ? [1, 2, 3, 4, 5, 6] : [3, 5]) await checkBoard(name, level);
    }
    const peor = measures.filter(m => m.where.startsWith(name)).sort((a, b) => b.mandos - a.mandos)[0];
    const cuantos = name === '320x568' || name === '390x844' ? 'los seis tableros' : 'los tableros 3 y 5';
    console.log(`Chrome ${name}: ${name === '390x844' ? 'recorrido entero con sonido y ' : ''}mandos a la vista en ${cuantos}: PASS (lo peor: ${peor.mandos} de ${peor.pantalla}, ${peor.where})`);
  }

  // ---- Las voces: cada momento se oye, con la voz de quien habla, y en silencio no se pide ninguna ----
  await size(390, 844, true);
  await open('nova', 'on');
  await speaks('nova_n401', 'la llegada'); await speaks('max_m404', 'la segunda frase de la llegada');
  await follow();
  await expect("document.querySelector('.biblioteca__goal')?.textContent.includes('Toca la nota')", 'el paseo no dice adónde ir');
  await speaks('nova_n405', 'adónde ir');
  await tap('[data-spot="nota"]'); await speaks('nova_n407', 'la nota'); await speaks('nova_n409', 'adónde ir después');
  await tap('[data-spot="carrito"]'); await follow();
  await speaks('nova_n417', 'lo que hay que hacer en el tablero 1');
  await tapText('Avanzar'); await tap('.orders-paths__run'); await speaks('nova_n419', 'al fallar');
  await waitIdle(); await tapText('Pedir pista'); await speaks('max_m422', 'la primera pista');
  const otras = (await heard()).filter(id => id.startsWith('max_') && !['max_m404', 'max_m414', 'max_m422'].includes(id));
  if (otras.length) throw Error(`con Nova sonaron frases de Max que no tocaban: ${otras}`);
  await open('nova', 'off'); await follow(); await tap('[data-spot="nota"]'); await delay(300);
  if ((await heard()).length) throw Error('en silencio se pidieron voces');
  console.log('Chrome 390x844: voces de cada momento, del fallo y de la pista, y ninguna en silencio: PASS');

  // ---- Con el guardado de verdad (en memoria): jugar, salir y volver tiene que retomar ----
  await size(390, 844, true);
  await call('Page.navigate', { url: `http://127.0.0.1:${server.httpServer.address().port}/tests/biblioteca-browser.html?run=1&sound=off&hero=max` });
  await expect("document.querySelector('.biblioteca h1')", 'la Biblioteca con guardado no abrio');
  await waitStyles();
  await follow(); await tap('[data-spot="nota"]'); await tap('[data-spot="carrito"]'); await follow();
  await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", 'no llego al tablero 1 con guardado');
  // Salir y volver: se monta otra vez y tiene que abrir donde se dejo, no por el principio.
  await js('window.__sylzeiRemount()');
  await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.1\"]')", 'al volver no retomo el tablero 1');
  if (await js("document.body.textContent.includes('La Biblioteca! Y ese es su arbol pequeno')")) throw Error('al volver empezo por el principio');
  // El tablero 1 es el ejemplo y no paga; se resuelve y se llega al 2, que sí paga.
  await playBoard(1, 'tap');
  await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.2\"]')", 'no llego al tablero 2');
  // Con una pista pedida, el premio del tablero 2 tiene que guardarse como ayuda A1, no como A0.
  await tapText('Pedir pista');
  await playBoard(2, 'tap', 15);
  // Con una pista, la página 2 no suma 25: suma el 60 %, que son 15.
  const dicho = await js("document.querySelector('[data-biblioteca-award]')?.dataset.bibliotecaAward ?? 'nada'");
  if (dicho !== '15') throw Error(`con una pista la pantalla dijo ${dicho} chispas y el motor suma 15`);
  const momento = await js('window.__sylzeiLastMoment()');
  if (!momento) throw Error('no se guardo ningun premio');
  if (momento.meritKey !== 'merit.biblioteca.pagina_2') throw Error(`el premio guardado no es el de la pagina 2: ${momento.meritKey}`);
  if (momento.assistance !== 'A1') throw Error(`el premio se guardo como ${momento.assistance} y tocaba A1`);
  // Y al volver, sigue donde se dejo.
  await js('window.__sylzeiRemount()');
  await expect("document.querySelector('.biblioteca__board[data-case=\"biblioteca.3\"]')", 'al volver no retomo el tablero 3');
  console.log('Chrome 390x844: con guardado, jugar, salir y volver retoma donde se dejo: PASS');
} finally {
  sock?.close(); chrome.kill(); if (chrome.exitCode === null) await once(chrome, 'exit');
  await server.close(); await rm(profile, { recursive: true, force: true, maxRetries: 8, retryDelay: 200 });
}
