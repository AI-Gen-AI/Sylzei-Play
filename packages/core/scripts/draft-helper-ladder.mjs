// Genera y comprueba la tabla del tramo 1 de «Explicar a otro» (3.6.7.09) ejecutando los pasos: el ayudante hace
// literalmente lo que se le dice y se para donde no puede seguir.
//
// Revisión del 30/12: las casas cambian de verdad. Una casa tiene una llave y una puerta; otra, dos cerraduras en
// fila; otra, dos puertas y una tiene que quedar abierta; otra, un paso que deshace otro (abrir la ventana para
// encender y volver a cerrarla); otra, dos caminos con un tope de pasos, donde el largo no llega.
//
// Uso: node packages/core/scripts/draft-helper-ladder.mjs [--tabla]

import { checkLevel, checkTable, mundo } from "./ayudante-check.mjs";

const SITIOS = {
  gancho: "al gancho", cobertizo: "al cobertizo", aparador: "al aparador", cocina: "a la cocina",
  cajón: "al cajón", taller: "al taller", caseta: "a la caseta", jardín: "al jardín",
  portal: "al portal", desván: "al desván", huerto: "al huerto",
};

const texto = (paso) => {
  switch (paso.op) {
    case "ir": return `Ve ${SITIOS[paso.a] ?? `a ${paso.a}`}`;
    case "coger": return `Coge ${paso.que}`;
    case "dejar": return `Deja ${paso.que}`;
    case "abrir": return `Abre ${paso.que}`;
    case "cerrar": return `Cierra ${paso.que}`;
    case "encender": return `Enciende ${paso.que}`;
    case "apagar": return `Apaga ${paso.que}`;
    default: return paso.op;
  }
};

const carta = (casa, paso) => ({ id: `${casa.id}-${paso.op}-${paso.que ?? paso.a}`, texto: texto(paso), paso });

/**
 * Cada nivel es una casa distinta, y las casas cambian de verdad: una llave y una puerta, dos cerraduras en fila,
 * dos puertas con una que tiene que quedar abierta, un paso que deshace otro y dos caminos con tope de pasos. De
 * 1 a 10 los pasos no bajan.
 */
const CASAS = [
  {
    id: "patio-1",
    nombre: "el patio",
    sitio: "patio",
    cosas: [
      { id: "llave", sitio: "gancho" },
      { id: "puerta", sitio: "cobertizo", llave: "llave" },
      { id: "regadera", sitio: "cobertizo", tras: "puerta" },
    ],
    meta: [{ que: "regadera", enMano: true }],
    pasos: [
      { op: "ir", a: "gancho" }, { op: "coger", que: "llave" }, { op: "ir", a: "cobertizo" },
      { op: "abrir", que: "puerta" }, { op: "coger", que: "regadera" },
    ],
  },
  {
    id: "desvan-1",
    nombre: "el desván",
    sitio: "desván",
    cosas: [
      { id: "llave", sitio: "portal" },
      { id: "puerta", sitio: "desván", llave: "llave" },
      { id: "bombilla", sitio: "desván", tras: "puerta" },
    ],
    meta: [{ que: "bombilla", encendida: true }],
    pasos: [
      { op: "ir", a: "portal" }, { op: "coger", que: "llave" }, { op: "ir", a: "desván" },
      { op: "abrir", que: "puerta" }, { op: "encender", que: "bombilla" },
    ],
    // Dos caminos: por el portal se llega en cinco pasos; dando un rodeo, en más. El tope deja fuera el rodeo.
    pasosMax: 5,
  },
  {
    id: "patio-2",
    nombre: "el patio, al salir",
    sitio: "patio",
    cosas: [
      { id: "llave", sitio: "gancho" },
      { id: "puerta", sitio: "cobertizo", llave: "llave" },
      { id: "regadera", sitio: "cobertizo", tras: "puerta" },
    ],
    // Un paso que deshace otro: lo que se abrió para entrar se cierra al salir.
    meta: [{ que: "regadera", enMano: true }, { que: "puerta", abierta: false }],
    pasos: [
      { op: "ir", a: "gancho" }, { op: "coger", que: "llave" }, { op: "ir", a: "cobertizo" },
      { op: "abrir", que: "puerta" }, { op: "coger", que: "regadera" }, { op: "cerrar", que: "puerta" },
    ],
  },
  {
    id: "jardin-1",
    nombre: "el jardín",
    sitio: "jardín",
    cosas: [
      { id: "llave", sitio: "caseta" },
      { id: "ventana", sitio: "jardín", llave: "llave" },
      { id: "luz", sitio: "jardín", tras: "ventana" },
    ],
    meta: [{ que: "ventana", abierta: false }, { que: "luz", encendida: true }],
    pasos: [
      { op: "ir", a: "caseta" }, { op: "coger", que: "llave" }, { op: "ir", a: "jardín" },
      { op: "abrir", que: "ventana" }, { op: "encender", que: "luz" }, { op: "cerrar", que: "ventana" },
    ],
  },
  {
    id: "desvan-2",
    nombre: "el desván, con la puerta cerrada",
    sitio: "desván",
    cosas: [
      { id: "llave", sitio: "portal" },
      { id: "puerta", sitio: "desván", llave: "llave" },
      { id: "bombilla", sitio: "desván", tras: "puerta" },
    ],
    meta: [{ que: "bombilla", encendida: true }, { que: "puerta", abierta: false }],
    pasos: [
      { op: "ir", a: "portal" }, { op: "coger", que: "llave" }, { op: "ir", a: "desván" },
      { op: "abrir", que: "puerta" }, { op: "encender", que: "bombilla" }, { op: "cerrar", que: "puerta" },
    ],
  },
  {
    id: "cocina-1",
    nombre: "la cocina",
    sitio: "cocina",
    cosas: [
      { id: "llave", sitio: "aparador" },
      { id: "armario", sitio: "cocina", llave: "llave" },
      { id: "llave2", sitio: "cocina", tras: "armario" },
      { id: "despensa", sitio: "cocina", llave: "llave2" },
      { id: "harina", sitio: "cocina", tras: "despensa" },
    ],
    meta: [{ que: "harina", enMano: true }],
    pasos: [
      { op: "ir", a: "aparador" }, { op: "coger", que: "llave" }, { op: "ir", a: "cocina" },
      { op: "abrir", que: "armario" }, { op: "coger", que: "llave2" }, { op: "abrir", que: "despensa" },
      { op: "coger", que: "harina" },
    ],
  },
  {
    id: "taller-1",
    nombre: "el taller",
    sitio: "taller",
    cosas: [
      { id: "llave", sitio: "cajón" },
      { id: "puerta", sitio: "taller", llave: "llave" },
      { id: "llave2", sitio: "taller", tras: "puerta" },
      { id: "armario", sitio: "taller", llave: "llave2" },
      { id: "luz", sitio: "taller", tras: "armario" },
    ],
    // Dos puertas y una tiene que quedar abierta: cerrarla deja la casa sin luz para el que venga.
    meta: [{ que: "puerta", abierta: true }, { que: "luz", encendida: true }],
    pasos: [
      { op: "ir", a: "cajón" }, { op: "coger", que: "llave" }, { op: "ir", a: "taller" },
      { op: "abrir", que: "puerta" }, { op: "coger", que: "llave2" }, { op: "abrir", que: "armario" },
      { op: "encender", que: "luz" },
    ],
  },
  {
    id: "jardin-2",
    nombre: "el jardín, dejando la llave",
    sitio: "jardín",
    cosas: [
      { id: "llave", sitio: "caseta" },
      { id: "ventana", sitio: "jardín", llave: "llave" },
      { id: "luz", sitio: "jardín", tras: "ventana" },
    ],
    meta: [{ que: "ventana", abierta: false }, { que: "luz", encendida: true }, { que: "llave", sitio: "caseta" }],
    pasos: [
      { op: "ir", a: "caseta" }, { op: "coger", que: "llave" }, { op: "ir", a: "jardín" },
      { op: "abrir", que: "ventana" }, { op: "encender", que: "luz" }, { op: "cerrar", que: "ventana" },
      { op: "ir", a: "caseta" }, { op: "dejar", que: "llave" },
    ],
  },
  {
    id: "cocina-2",
    nombre: "la cocina, con la despensa cerrada",
    sitio: "cocina",
    cosas: [
      { id: "llave", sitio: "aparador" },
      { id: "armario", sitio: "cocina", llave: "llave" },
      { id: "llave2", sitio: "cocina", tras: "armario" },
      { id: "despensa", sitio: "cocina", llave: "llave2" },
      { id: "harina", sitio: "cocina", tras: "despensa" },
    ],
    meta: [{ que: "harina", enMano: true }, { que: "despensa", abierta: false }],
    pasos: [
      { op: "ir", a: "aparador" }, { op: "coger", que: "llave" }, { op: "ir", a: "cocina" },
      { op: "abrir", que: "armario" }, { op: "coger", que: "llave2" }, { op: "abrir", que: "despensa" },
      { op: "coger", que: "harina" }, { op: "cerrar", que: "despensa" },
    ],
  },
  {
    id: "taller-2",
    nombre: "el taller, con el armario cerrado",
    sitio: "taller",
    cosas: [
      { id: "llave", sitio: "cajón" },
      { id: "puerta", sitio: "taller", llave: "llave" },
      { id: "llave2", sitio: "taller", tras: "puerta" },
      { id: "armario", sitio: "taller", llave: "llave2" },
      { id: "luz", sitio: "taller", tras: "armario" },
    ],
    meta: [{ que: "puerta", abierta: true }, { que: "luz", encendida: true }, { que: "armario", abierta: false }],
    pasos: [
      { op: "ir", a: "cajón" }, { op: "coger", que: "llave" }, { op: "ir", a: "taller" },
      { op: "abrir", que: "puerta" }, { op: "coger", que: "llave2" }, { op: "abrir", que: "armario" },
      { op: "encender", que: "luz" }, { op: "cerrar", que: "armario" },
    ],
  },
];

const inicioDe = (casa) => mundo({ sitio: casa.sitio, cosas: casa.cosas });

const niveles = [];
const faltan = [];
for (let level = 1; level <= 10; level++) {
  const casa = CASAS[(level - 1) % CASAS.length];
  const buenas = casa.pasos.map((p) => carta(casa, p));
  // Las cartas se ponen en la mesa barajadas: dejarlas como vienen no puede ser la respuesta.
  const cartas = [...buenas];
  let x = (level * 2654435761) % 4294967296;
  for (let i = cartas.length - 1; i > 0; i--) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const j = x % (i + 1);
    [cartas[i], cartas[j]] = [cartas[j], cartas[i]];
  }
  const nivel = {
    level,
    casa: casa.nombre,
    inicio: inicioDe(casa),
    cartas,
    meta: casa.meta,
    respuesta: buenas.map((c) => c.id),
    ...(casa.pasosMax ? { pasosMax: casa.pasosMax } : {}),
  };
  const resultado = checkLevel(nivel);
  if (resultado.ok) niveles.push(nivel);
  else faltan.push({ level, validos: resultado.validos.length, largos: resultado.largos.length });
}

const resultado = checkTable(niveles);
const esPrincipal = process.argv[1]?.endsWith("draft-helper-ladder.mjs");

if (esPrincipal && process.argv.includes("--tabla")) {
  console.log("| Nivel | Casa | Cartas | Respuesta |");
  console.log("|---|---|---|---|");
  for (const n of niveles) {
    const orden = n.respuesta.map((id) => n.cartas.find((c) => c.id === id).texto).join(" → ");
    console.log(`| ${n.level} | ${n.casa} | ${n.cartas.length} | ${orden} |`);
  }
}

// Estrategias ciegas y comprobaciones.
const problemas = [];
const comoVienen = niveles.filter((n) => n.cartas.map((c) => c.id).join() === n.respuesta.join()).length;
const alReves = niveles.filter((n) => [...n.cartas].reverse().map((c) => c.id).join() === n.respuesta.join()).length;
if (comoVienen > 0) problemas.push(`dejar las cartas como vienen acierta ${comoVienen} niveles`);
if (alReves > 0) problemas.push(`darles la vuelta acierta ${alReves} niveles`);
const estructuras = new Set(CASAS.map((c) => c.id));
if (estructuras.size !== CASAS.length) problemas.push("dos casas son la misma");
const vistos = new Set();
for (const n of niveles) {
  const clave = `${n.cartas.map((c) => c.id).sort().join()}|${n.respuesta.join()}`;
  if (vistos.has(clave)) problemas.push(`el nivel ${n.level} repite el tablero y la respuesta de otro`);
  vistos.add(clave);
}
for (let i = 1; i < niveles.length; i++) {
  if (niveles[i].cartas.length < niveles[i - 1].cartas.length) problemas.push(`el nivel ${niveles[i].level} trae menos cartas que el anterior`);
}

const resumen = {
  niveles: resultado.total,
  ok: resultado.ok && faltan.length === 0 && problemas.length === 0,
  faltan,
  filasMal: resultado.bad.map((b) => b.level),
  problemas,
  casas: CASAS.map((c) => ({ id: c.id, nombre: c.nombre, pasos: c.pasos.length, tope: c.pasosMax ?? null })),
};

export { resumen, niveles };

if (esPrincipal) {
  console.log(JSON.stringify(resumen, null, 2));
  if (!resumen.ok) process.exitCode = 1;
}
