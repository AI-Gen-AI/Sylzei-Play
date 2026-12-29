// Genera y comprueba la tabla de 30 niveles de «Explicar a otro» (3.6.7.09) ejecutando los pasos: el ayudante hace
// literalmente lo que se le dice y se para donde no puede seguir.
//
// Seis historias cortas y de casa. En cada una hay que ir a por una llave, abrir una puerta y coger lo que está
// detrás. Los pasos son órdenes cortas; una orden que no se puede dar para al ayudante en ese paso.
//
// Uso: node packages/core/scripts/draft-helper-ladder.mjs [--tabla]

import { checkLevel, checkPredict, checkTable, mundo } from "./ayudante-check.mjs";

const HISTORIAS = [
  {
    id: "patio",
    nombre: "el patio",
    sitio: "patio",
    cosas: [
      { id: "llave", sitio: "gancho" },
      { id: "puerta", sitio: "cobertizo", llave: "llave" },
      { id: "fusible", sitio: "cobertizo", tras: "puerta" },
      { id: "luz", sitio: "cobertizo", tras: "puerta", llave: "fusible" },
    ],
    meta: [{ que: "fusible", enMano: true }, { que: "luz", encendida: true }],
  },
  {
    id: "cocina",
    nombre: "la cocina",
    sitio: "cocina",
    cosas: [
      { id: "llave", sitio: "aparador" },
      { id: "despensa", sitio: "cocina", llave: "llave" },
      { id: "bombilla", sitio: "cocina", tras: "despensa" },
      { id: "luz", sitio: "cocina", tras: "despensa", llave: "bombilla" },
    ],
    meta: [{ que: "bombilla", enMano: true }, { que: "luz", encendida: true }],
  },
  {
    id: "taller",
    nombre: "el taller",
    sitio: "taller",
    cosas: [
      { id: "llave", sitio: "cajón" },
      { id: "armario", sitio: "taller", llave: "llave" },
      { id: "bombilla", sitio: "taller", tras: "armario" },
      { id: "luz", sitio: "taller", tras: "armario", llave: "bombilla" },
    ],
    meta: [{ que: "bombilla", enMano: true }, { que: "luz", encendida: true }],
  },
  {
    id: "jardin",
    nombre: "el jardín",
    sitio: "jardín",
    cosas: [
      { id: "llave", sitio: "caseta" },
      { id: "verja", sitio: "jardín", llave: "llave" },
      { id: "bombilla", sitio: "jardín", tras: "verja" },
      { id: "luz", sitio: "jardín", tras: "verja", llave: "bombilla" },
    ],
    meta: [{ que: "bombilla", enMano: true }, { que: "luz", encendida: true }],
  },
  {
    id: "desvan",
    nombre: "el desván",
    sitio: "desván",
    cosas: [
      { id: "llave", sitio: "cómoda" },
      { id: "baúl", sitio: "desván", llave: "llave" },
      { id: "fusible", sitio: "desván", tras: "baúl" },
      { id: "bombilla", sitio: "desván", tras: "baúl", llave: "fusible" },
    ],
    meta: [{ que: "fusible", enMano: true }, { que: "bombilla", encendida: true }],
  },
  {
    id: "caseta",
    nombre: "la caseta",
    sitio: "caseta",
    cosas: [
      { id: "llave", sitio: "estante" },
      { id: "taquilla", sitio: "caseta", llave: "llave" },
      { id: "pilas", sitio: "caseta", tras: "taquilla" },
      { id: "linterna", sitio: "caseta", tras: "taquilla", llave: "pilas" },
    ],
    meta: [{ que: "pilas", enMano: true }, { que: "linterna", encendida: true }],
  },
];

/** Los pasos que hay que dar, en orden, en cada historia. */
function pasos(historia) {
  const llave = historia.cosas.find((c) => c.id === "llave");
  const puerta = historia.cosas.find((c) => c.llave);
  const tras = historia.cosas.filter((c) => c.tras);
  const coger = tras.find((c) => historia.meta.some((m) => m.que === c.id && m.enMano));
  const encender = tras.find((c) => historia.meta.some((m) => m.que === c.id && m.encendida));
  const out = [
    { op: "ir", a: llave.sitio },
    { op: "coger", que: llave.id },
    { op: "ir", a: puerta.sitio },
    { op: "abrir", que: puerta.id },
    { op: "coger", que: coger.id },
  ];
  if (encender) out.push({ op: "encender", que: encender.id });
  return out;
}

const texto = (paso) => {
  switch (paso.op) {
    case "ir": return `Ve a ${paso.a}`;
    case "coger": return `Coge ${paso.que}`;
    case "abrir": return `Abre ${paso.que}`;
    case "encender": return `Enciende ${paso.que}`;
    case "dejar": return `Deja ${paso.que}`;
    default: return paso.op;
  }
};

const carta = (historia, paso, sufijo = "") => ({
  id: `${historia.id}-${paso.op}-${paso.que ?? paso.a}${sufijo}`,
  texto: texto(paso),
  paso,
});

/**
 * Cartas que no sirven: piden algo que en esa casa no hay, asi que el ayudante se para en cuanto las hace. Repetir
 * un paso no vale como carta de mas: seria intercambiable con el original y el nivel admitiria dos ordenes.
 */
const SOBRANTES = [
  { op: "coger", que: "escalera" },
  { op: "abrir", que: "ventana" },
  { op: "coger", que: "martillo" },
  { op: "encender", que: "radio" },
  { op: "abrir", que: "caja" },
  { op: "coger", que: "cubo" },
];

function sobrantes(historia, level) {
  return [
    carta(historia, SOBRANTES[level % SOBRANTES.length]),
    carta(historia, SOBRANTES[(level + 3) % SOBRANTES.length]),
  ];
}

const inicioDe = (historia) => mundo({ sitio: historia.sitio, cosas: historia.cosas });

/** Baraja fija por nivel. */
function barajar(cartas, semilla) {
  const out = [...cartas];
  let x = (semilla * 2654435761) % 4294967296;
  for (let i = out.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const CARTAS_POR_NIVEL = [3, 3, 4, 4, 5, 5, 5, 6, 6, 6];
const SITIOS = [1, 3, 2, 4, 1, 3, 4, 2, 3, 1];

const niveles = [];
const faltan = [];

for (let level = 1; level <= 20; level++) {
  const historia = HISTORIAS[(level - 1) % HISTORIAS.length];
  const p = pasos(historia);
  const cuantas = level <= 10 ? CARTAS_POR_NIVEL[level - 1] : p.length;
  const buenas = p.slice(0, cuantas).map((x) => carta(historia, x));
  const sobran = level <= 10 ? [] : sobrantes(historia, level).slice(0, level <= 16 ? 1 : 2);
  const nivel = {
    level,
    historia: historia.nombre,
    inicio: inicioDe(historia),
    cartas: [...buenas, ...sobran],
    meta: historia.meta,
    respuesta: buenas.map((c) => c.id),
  };
  // La meta de un trozo corto es lo que consigue su ultimo paso: coger algo, abrir algo o llegar a un sitio.
  const ultimo = buenas[buenas.length - 1].paso;
  if (ultimo.op === "coger") nivel.meta = [{ que: ultimo.que, enMano: true }];
  else if (ultimo.op === "abrir") nivel.meta = [{ que: ultimo.que, abierta: true }];
  else if (ultimo.op === "ir") nivel.meta = [{ helperAt: ultimo.a }];
  else if (ultimo.op === "encender") nivel.meta = [{ que: ultimo.que, encendida: true }];
  // Las cartas se ponen en la mesa barajadas: dejar el orden en que vienen no puede ser la respuesta.
  nivel.cartas = barajar(nivel.cartas, level);
  if (checkLevel(nivel).ok) niveles.push(nivel);
  else faltan.push(level);
}

// Tramo 3: dónde se para el ayudante. Se le da una tirada con un paso fuera de sitio y hay que decir dónde se para.
// La tirada se estropea de varias maneras; se elige la que deja la respuesta en el sitio que toca.
function estropeadas(p) {
  const salidas = [];
  const mover = (de, a) => {
    const copia = [...p];
    const [x] = copia.splice(de, 1);
    copia.splice(Math.max(0, Math.min(a, copia.length)), 0, x);
    return copia;
  };
  salidas.push(mover(3, 1)); // abre la puerta antes de coger la llave
  salidas.push(mover(5, 3)); // enciende antes de coger el fusible
  salidas.push(mover(4, 2)); // coge el fusible antes de abrir
  salidas.push(mover(2, 0)); // llega antes de coger la llave
  salidas.push(p.filter((_, i) => i !== 1)); // se olvida de coger la llave
  salidas.push(mover(0, 4)); // se va a por la llave después de abrir
  return salidas;
}

const predicciones = [];
for (let level = 21; level <= 30; level++) {
  const historia = HISTORIAS[(level - 21) % HISTORIAS.length];
  const p = pasos(historia);
  const inicio = inicioDe(historia);
  const sitio = SITIOS[level - 21];
  let elegida = null;
  for (const tirada of estropeadas(p)) {
    const cartas = tirada.map((x) => carta(historia, x));
    const tanteo = checkPredict({ level, inicio, pasos: cartas, opciones: [], respuesta: "" });
    if (tanteo.para === null || tanteo.para === undefined) continue;
    let desde = tanteo.para - (sitio - 1);
    desde = Math.max(0, Math.min(desde, cartas.length - 4));
    if (tanteo.para - desde !== sitio - 1) continue;
    const ventana = cartas.slice(desde, desde + 4);
    const opciones = ventana.map((c, i) => ({ id: `${c.id}-sitio-${desde + i + 1}`, texto: `${desde + i + 1}. ${c.texto}`, para: desde + i }));
    const correcta = opciones.find((o) => o.para === tanteo.para);
    if (!correcta) continue;
    const pregunta = { level, historia: historia.nombre, inicio, pasos: cartas, opciones, respuesta: correcta.id };
    if (checkPredict(pregunta).ok) { elegida = pregunta; break; }
  }
  if (elegida) predicciones.push(elegida);
  else faltan.push(level);
}

const resultado = checkTable(niveles, predicciones);
const esPrincipal = process.argv[1]?.endsWith("draft-helper-ladder.mjs");

if (esPrincipal && process.argv.includes("--tabla")) {
  console.log("| Nivel | Historia | Cartas | Respuesta |");
  console.log("|---|---|---|---|");
  for (const n of niveles) {
    const orden = n.respuesta.map((id) => n.cartas.find((c) => c.id === id).texto).join(" → ");
    console.log(`| ${n.level} | ${n.historia} | ${n.cartas.length} | ${orden} |`);
  }
  for (const n of predicciones) {
    const para = n.pasos.findIndex((c) => n.respuesta.startsWith(c.id)) + 1;
    console.log(`| ${n.level} | ${n.historia} | tirada de ${n.pasos.length} y cuatro respuestas | se para en el paso ${para} |`);
  }
}

// Estrategias ciegas.
const tope = (n, k) => Math.ceil(n / k);
const problemas = [];
const comoVienen = niveles.filter((n) => n.cartas.map((c) => c.id).join() === n.respuesta.join()).length;
const alReves = niveles.filter((n) => [...n.cartas].reverse().map((c) => c.id).join() === n.respuesta.join()).length;
if (comoVienen > 0) problemas.push(`dejar las cartas como vienen acierta ${comoVienen} niveles`);
if (alReves > 0) problemas.push(`darles la vuelta acierta ${alReves} niveles`);
const sitios = predicciones.map((p) => p.opciones.findIndex((o) => o.id === p.respuesta) + 1);
for (let s = 1; s <= 4; s++) {
  const aciertos = sitios.filter((x) => x === s).length;
  if (aciertos > tope(predicciones.length, 4)) problemas.push(`predecir con el sitio ${s} acierta ${aciertos} de ${predicciones.length}`);
}
let seguidas = 0;
let peor = 0;
for (let i = 1; i < sitios.length; i++) {
  if (sitios[i] === sitios[i - 1]) { seguidas++; peor = Math.max(peor, seguidas + 1); } else seguidas = 0;
}
if (peor >= 3) problemas.push(`repetir el sitio anterior acierta ${peor} seguidas`);

// Ningun nivel repite el tablero y la respuesta de otro.
const vistos = new Set();
for (const n of niveles) {
  const key = `${n.cartas.map((c) => c.id).sort().join()}|${n.respuesta.join()}`;
  if (vistos.has(key)) problemas.push(`el nivel ${n.level} repite el tablero y la respuesta de otro`);
  vistos.add(key);
}

// La dificultad no baja dentro de un tramo.
for (let i = 1; i < niveles.length; i++) {
  if (niveles[i].cartas.length < niveles[i - 1].cartas.length) problemas.push(`el nivel ${niveles[i].level} trae menos cartas que el anterior`);
}

const resumen = {
  niveles: resultado.total,
  ok: resultado.ok && faltan.length === 0 && problemas.length === 0,
  faltan,
  filasMal: resultado.bad.map((b) => b.level),
  problemas,
  sitios,
  comoVienen,
};

export { resumen, niveles, predicciones };

if (esPrincipal) {
  console.log(JSON.stringify(resumen, null, 2));
  if (!resumen.ok) process.exitCode = 1;
}
