// Genera y comprueba la tabla de 30 niveles de «Ordenar las pruebas» con AC-186.
//
// Seis historias cortas y cotidianas, sin nombres ni sucesos de la serie. Cada historia declara seis momentos con
// los tres rasgos de AC-186: el hilo (atado, suelto, colgando), la rama o la luz (encendida, apagada) y quién está
// arriba. Los momentos de una historia se encadenan: entre dos seguidos cambia una sola cosa.
//
// Uso: node packages/core/scripts/draft-order-ladder.mjs [--tabla]

import { checkTable } from "./ordenar-check.mjs";

// Los seis momentos, en orden, con los rasgos que se ven. `who` va siempre arriba en la tabla provisional: con la
// regla tal cual (nadie sube ni baja sin tocar el hilo) es el único valor que encadena más de tres momentos.
const MOMENTOS = [
  { thread: "tied", branch: "on" },
  { thread: "loose", branch: "on" },
  { thread: "hanging", branch: "on" },
  { thread: "hanging", branch: "off" },
  { thread: "tied", branch: "off" },
  { thread: "loose", branch: "off" },
];

// Cada historia pone sus palabras a los mismos seis momentos. Cortas y de casa: nada de la serie.
const HISTORIAS = [
  {
    id: "nogal",
    nombre: "la rama del nogal",
    dice: [
      "El hilo está atado y la rama encendida",
      "Una mano suelta el hilo",
      "El hilo queda colgando de la rama",
      "La rama se apaga",
      "Atan el hilo otra vez",
      "El hilo vuelve a estar suelto",
    ],
  },
  {
    id: "farol",
    nombre: "el farol del muelle",
    dice: [
      "El cable está atado y el farol encendido",
      "Aflojan el cable",
      "El cable queda colgando",
      "El farol se apaga",
      "Atan el cable de nuevo",
      "El cable queda flojo",
    ],
  },
  {
    id: "guirnalda",
    nombre: "la guirnalda del patio",
    dice: [
      "La guirnalda está atada y encendida",
      "Sueltan la guirnalda de un tirón",
      "La guirnalda cuelga de un clavo",
      "La guirnalda se apaga",
      "Atan la guirnalda al clavo",
      "La guirnalda queda suelta",
    ],
  },
  {
    id: "pozo",
    nombre: "la cuerda del pozo",
    dice: [
      "La cuerda está atada y la luz del pozo encendida",
      "Sueltan la cuerda",
      "La cuerda cuelga dentro del pozo",
      "La luz del pozo se apaga",
      "Atan la cuerda al gancho",
      "La cuerda queda suelta",
    ],
  },
  {
    id: "taller",
    nombre: "la lámpara del taller",
    dice: [
      "El hilo de la lámpara está atado y la lámpara encendida",
      "Sueltan el hilo de la lámpara",
      "El hilo de la lámpara cuelga",
      "La lámpara se apaga",
      "Atan el hilo a la viga",
      "El hilo queda suelto",
    ],
  },
  {
    id: "portal",
    nombre: "la luz del portal",
    dice: [
      "El hilo del portal está atado y la luz encendida",
      "Sueltan el hilo del portal",
      "El hilo del portal cuelga",
      "La luz del portal se apaga",
      "Atan el hilo a la argolla",
      "El hilo queda suelto",
    ],
  },
];

const carta = (historia, momento) => ({
  id: `${historia.id}-${momento + 1}`,
  text: historia.dice[momento],
  sees: { ...MOMENTOS[momento], who: "above" },
});

// Las filas se buscan, no se escriben a mano: para cada nivel se prueban las tiradas de una historia y las cartas
// que pueden sobrar, y se queda la primera que el comprobador acepta (un solo orden, y que sea el de la historia).
// Lo que pide la revisión: de 1 a 20, un caso; de 21 a 30, dos distintos. El 20 lleva seis cartas. Las cartas en la
// mesa no bajan dentro de un tramo.

import { checkLevel, checkPredict } from "./ordenar-check.mjs";

const CARTAS_POR_NIVEL = [
  3, 3, 3, 4, 4, 5, 5, 6, 6, 6, // 1 a 10: poner en orden
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, // 11 a 20: con cartas de más, seis en la mesa
];
const CUERDA_POR_NIVEL = [1, 1, 2, 2, 3, 3, 4, 4, 5, 5];

const historiaPor = (id) => HISTORIAS.find((h) => h.id === id);

/** Baraja fija por nivel: la mesa nunca queda igual que la respuesta. */
function presenta(cards, semilla) {
  const out = [...cards];
  let x = semilla * 2654435761 % 4294967296;
  for (let i = out.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Busca una tirada de una historia que el comprobador acepte para el nivel, con las cartas que pide. */
function buscarOrdenar(level, cuantas, cuantasSobran, usadas, sitioPrevio, sitiosUsados = {}) {
  for (let h = 0; h < HISTORIAS.length; h++) {
    const historia = HISTORIAS[(level + h) % HISTORIAS.length];
    for (let desde = 0; desde + cuantas <= MOMENTOS.length; desde++) {
      const buenas = Array.from({ length: cuantas }, (_, i) => carta(historia, desde + i));
      // Cartas de más: un momento que no encaja en ningún sitio, o un momento que ya está en la mesa.
      const candidatas = [];
      for (let m = 0; m < MOMENTOS.length; m++) {
        if (m >= desde && m < desde + cuantas) continue;
        candidatas.push(carta(historia, m));
      }
      const extra = [...candidatas, ...buenas.slice(0, 2).map((c) => ({ ...c, id: `${c.id}-otra` }))];
      const necesarias = cuantasSobran;
      const combinaciones = [];
      const combinar = (i, acc) => {
        if (acc.length === necesarias) { combinaciones.push(acc); return; }
        for (let j = i; j < extra.length; j++) combinar(j + 1, [...acc, extra[j]]);
      };
      combinar(0, []);
      for (const sobran of combinaciones) {
        for (let intento = 0; intento < 12; intento++) {
          const cards = presenta([...buenas, ...sobran], level * 31 + desde + intento);
          const nivel = { level, historia: historia.nombre, cards, answer: buenas.map((c) => c.id), opening: buenas[0].id };
          const key = `${historia.id}:${desde}:${cuantas}`;
          if (usadas.has(key)) continue;
          if (!checkLevel(nivel).ok) continue;
          const sitioSobrante = cards.findIndex((c) => !nivel.answer.includes(c.id)) + 1;
          if (sitioPrevio && sitioSobrante === sitioPrevio) continue;
          if ((sitiosUsados[sitioSobrante] ?? 0) >= 2) continue;
          usadas.add(key);
          return { ...nivel, sobran: sobran.map((c) => c.id), sitioSobrante };
        }
      }
    }
  }
  return null;
}

/** Busca una pregunta de predecir con cuatro cartas de las que solo una puede seguir. */
function buscarPredecir(level, cuantas, sitio, usadas) {
  for (let h = 0; h < HISTORIAS.length; h++) {
    const historia = HISTORIAS[(level + h) % HISTORIAS.length];
    for (let desde = 0; desde + cuantas + 1 <= MOMENTOS.length; desde++) {
      const prefix = Array.from({ length: cuantas }, (_, i) => carta(historia, desde + i));
      const buena = carta(historia, desde + cuantas);
      const malas = [];
      for (let m = 0; m < MOMENTOS.length; m++) {
        if (m >= desde && m <= desde + cuantas) continue;
        malas.push(carta(historia, m));
      }
      // Una carta que repite un momento que ya esta en la cuerda: encaja con la ultima y solo se descarta mirando antes.
      for (let i = 0; i < prefix.length; i++) {
        malas.unshift({ ...prefix[i], id: `${prefix[i].id}-repetida` });
      }
      const key = `${historia.id}:${desde}:${cuantas}`;
      if (usadas.has(key)) continue;
      for (const par of malas) {
        const options = [];
        for (const otra of malas) {
          if (otra.id === par.id) continue;
          options.push(otra);
          if (options.length === 3) break;
        }
        if (options.length < 3) continue;
        const conBuena = [...options];
        conBuena.splice(sitio - 1, 0, buena);
        const pregunta = { level, historia: historia.nombre, prefix, options: conBuena, answer: buena.id, sitio };
        if (checkPredict(pregunta).ok) {
          usadas.add(key);
          return pregunta;
        }
      }
    }
  }
  return null;
}

const usadas = new Set();
const niveles = [];
const predicciones = [];
const faltan = [];
let sitioPrevio = 0;
const sitiosUsados = {};
for (let level = 1; level <= 20; level++) {
  const total = CARTAS_POR_NIVEL[level - 1];
  const sobran = level <= 10 ? 0 : level <= 16 ? 1 : 2;
  const fila = buscarOrdenar(level, total - sobran, sobran, usadas, sitioPrevio, sitiosUsados);
  if (fila) {
    niveles.push(fila);
    if (fila.sitioSobrante) { sitioPrevio = fila.sitioSobrante; sitiosUsados[fila.sitioSobrante] = (sitiosUsados[fila.sitioSobrante] ?? 0) + 1; }
  } else faltan.push(level);
}
const SITIOS = [2, 4, 1, 3, 2, 4, 3, 1, 4, 2];
for (let level = 21; level <= 30; level++) {
  const fila = buscarPredecir(level, CUERDA_POR_NIVEL[level - 21], SITIOS[level - 21], usadas);
  if (fila) predicciones.push(fila); else faltan.push(level);
}

const resultado = checkTable(niveles, predicciones);

const esPrincipal = process.argv[1]?.endsWith("draft-order-ladder.mjs");

if (esPrincipal && process.argv.includes("--tabla")) {
  console.log("| Nivel | Historia | Cartas en la mesa | Respuesta |");
  console.log("|---|---|---|---|");
  for (const row of resultado.rows) {
    const source = niveles.find((n) => n.level === row.level) ?? predicciones.find((p) => p.level === row.level);
    if (niveles.includes(source)) {
      const order = row.wanted.split(",").map((id) => source.cards.find((c) => c.id === id).text);
      console.log(`| ${row.level} | ${source.historia} | ${source.cards.length} | ${order.join(" → ")} |`);
    } else {
      const buena = source.options.find((c) => c.id === row.answer).text;
      console.log(`| ${row.level} | ${source.historia} | cuerda de ${source.prefix.length} + 4 | ${buena} (sitio ${source.sitio}) |`);
    }
  }
}

// Estrategias ciegas: ninguna respuesta fija puede pasar de ⌈n/k⌉ en su tramo, ni acertar tres seguidas.
const tope = (n, k) => Math.ceil(n / k);
const problemas = [];

// 1. Ordenar: dejar las cartas como vienen, o darles la vuelta.
const comoVienen = niveles.filter((n) => n.cards.map((c) => c.id).join() === n.answer.join()).length;
const alReves = niveles.filter((n) => [...n.cards].reverse().map((c) => c.id).join() === n.answer.join()).length;
if (comoVienen > 0) problemas.push(`dejar las cartas como vienen acierta ${comoVienen} niveles de 1 a 20`);
if (alReves > 0) problemas.push(`darles la vuelta acierta ${alReves} niveles de 1 a 20`);

// 2. Ordenar: el sitio donde va la carta que sobra (la primera que no está en la respuesta), y repetirlo.
for (const k of [4, 5, 6]) {
  // Solo los niveles que de verdad traen cartas de mas: en los demas no hay sitio que buscar.
  const grupo = niveles.filter((n) => n.cards.length === k && n.cards.some((c) => !n.answer.includes(c.id)));
  if (grupo.length === 0) continue;
  const sitios = grupo.map((n) => n.cards.findIndex((c) => !n.answer.includes(c.id)) + 1);
  for (let s = 1; s <= k; s++) {
    const aciertos = sitios.filter((x) => x === s).length;
    if (aciertos > tope(grupo.length, k)) problemas.push(`con ${k} cartas, «la que sobra está en el sitio ${s}» acierta ${aciertos} de ${grupo.length}`);
  }
  let seguidas = 0;
  let peor = 0;
  for (let i = 1; i < sitios.length; i++) {
    if (sitios[i] === sitios[i - 1]) { seguidas++; peor = Math.max(peor, seguidas + 1); } else seguidas = 0;
  }
  if (peor >= 3) problemas.push(`con ${k} cartas, repetir el sitio de la que sobra acierta ${peor} seguidas`);
}

// 3. Predecir: cada sitio fijo, repetir el sitio anterior y el paso «avanza un sitio cada vez».
const sitiosPredecir = predicciones.map((p) => p.sitio);
for (let s = 1; s <= 4; s++) {
  const aciertos = sitiosPredecir.filter((x) => x === s).length;
  if (aciertos > tope(predicciones.length, 4)) problemas.push(`predecir con el sitio ${s} acierta ${aciertos} de ${predicciones.length}`);
}
let seguidas = 0;
let peor = 0;
for (let i = 1; i < sitiosPredecir.length; i++) {
  if (sitiosPredecir[i] === sitiosPredecir[i - 1]) { seguidas++; peor = Math.max(peor, seguidas + 1); } else seguidas = 0;
}
if (peor >= 3) problemas.push(`predecir repitiendo el sitio anterior acierta ${peor} seguidas`);
const paso = [1, 2, 3, 4, 1, 2, 3, 4, 2, 3];
const aciertosPaso = paso.filter((s, i) => s === sitiosPredecir[i]).length;
if (aciertosPaso > tope(predicciones.length, 4)) problemas.push(`el paso «avanza un sitio cada vez» acierta ${aciertosPaso} de ${predicciones.length}`);

// 4. La dificultad no baja dentro de un tramo.
for (let i = 1; i < niveles.length; i++) {
  if (niveles[i].cards.length < niveles[i - 1].cards.length) problemas.push(`el nivel ${niveles[i].level} trae menos cartas que el ${niveles[i - 1].level}`);
}
for (let i = 1; i < predicciones.length; i++) {
  if (predicciones[i].prefix.length < predicciones[i - 1].prefix.length) problemas.push(`el nivel ${predicciones[i].level} trae una cuerda más corta que el ${predicciones[i - 1].level}`);
}

// 5. Ningún caso repite el tablero y la respuesta de otro nivel.
const vistos = new Set();
for (const n of niveles) {
  const key = `${n.cards.map((c) => c.id).sort().join()}|${n.answer.join()}`;
  if (vistos.has(key)) problemas.push(`el nivel ${n.level} repite el tablero y la respuesta de otro`);
  vistos.add(key);
}
for (const p of predicciones) {
  const key = `p|${p.prefix.map((c) => c.id).join()}|${p.answer}`;
  if (vistos.has(key)) problemas.push(`el nivel ${p.level} repite la pregunta de otro`);
  vistos.add(key);
}

// 6. Predecir: al menos la mitad de los niveles necesita algo que se vio antes de la última carta.
const necesitaAntes = predicciones.filter((p) => {
  const last = p.prefix[p.prefix.length - 1];
  const earlier = p.prefix.slice(0, -1).map((c) => JSON.stringify(c.sees));
  // Una carta que encaja con la última pero repite un momento anterior: solo se descarta mirando la cuerda entera.
  return p.options.some((o) => {
    if (o.id === p.answer) return false;
    const sees = JSON.stringify(o.sees);
    return !earlier.includes(sees) ? false : true;
  });
}).length;
if (necesitaAntes < Math.ceil(predicciones.length / 2)) problemas.push(`solo ${necesitaAntes} niveles de predecir necesitan mirar antes de la última carta`);

const resumen = {
  niveles: resultado.total,
  ok: resultado.ok && problemas.length === 0,
  filasMal: resultado.bad.map((b) => b.level),
  problemas,
  sitiosPredecir,
  aciertosPaso,
  faltan,
  necesitaAntes,
  sitiosSobrante: niveles.filter((n) => n.sitioSobrante).map((n) => n.sitioSobrante),
};
export { resumen, niveles, predicciones };

if (esPrincipal) {
  console.log(JSON.stringify(resumen, null, 2));
  if (!resumen.ok) process.exitCode = 1;
}
