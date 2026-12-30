// Genera y comprueba la tabla de «Ordenar las pruebas» (3.6.7.08) con AC-186, historia por historia.
//
// Seis historias cortas y de casa, cada una con su causa y sus rasgos. Ninguna es la misma cadena con otros
// nombres: en una se derrama un vaso, en otra se acorta una vela, en otra quedan huellas en la nieve, en otra se
// riega una planta, en otra se funde un hielo y en otra se reparte un pastel.
//
// Uso: node packages/core/scripts/draft-order-ladder.mjs [--tabla]

import { checkLevel, checkTable } from "./ordenar-check.mjs";

const carta = (historia, id, texto, ve) => ({ id: `${historia}-${id}`, texto, ve });

/** El vaso que se derrama: se bebe, se vuelca, corre y se seca. */
const derrame = {
  id: "derrame",
  nombre: "el vaso que se derrama",
  rasgos: { vaso: ["lleno", "mediado", "vacio"], servilleta: ["seca", "mojada"], suelo: ["limpio", "charco"] },
  cartas: [
    carta("derrame", "1", "El vaso está lleno y la mesa, limpia", { vaso: "lleno", servilleta: "seca", suelo: "limpio" }),
    carta("derrame", "2", "Beben un trago: el vaso queda a la mitad", { vaso: "mediado", servilleta: "seca", suelo: "limpio" }),
    carta("derrame", "3", "Se vuelca el vaso y la servilleta se moja", { vaso: "mediado", servilleta: "mojada", suelo: "limpio" }),
    carta("derrame", "4", "El agua corre por la mesa", { vaso: "mediado", servilleta: "mojada", suelo: "charco" }),
    carta("derrame", "5", "El vaso acaba vacío", { vaso: "vacio", servilleta: "mojada", suelo: "charco" }),
    carta("derrame", "6", "Secan el charco con la servilleta", { vaso: "vacio", servilleta: "mojada", suelo: "limpio" }),
    carta("derrame", "7", "La servilleta se seca al sol", { vaso: "vacio", servilleta: "seca", suelo: "limpio" }),
  ],
  reglas: [
    (a, b, clave) => {
      const nivel = { lleno: 2, mediado: 1, vacio: 0 };
      if (clave === "vaso" && nivel[b.vaso] > nivel[a.vaso]) return "el vaso no se llena solo";
      if (clave === "vaso" && nivel[b.vaso] < nivel[a.vaso] - 1) return "el vaso no se vacía de golpe";
      if (clave === "servilleta" && b.servilleta === "mojada" && a.suelo === "charco") return "la servilleta no se moja dos veces";
      if (clave === "servilleta" && b.servilleta === "seca" && a.suelo === "charco") return "la servilleta no se seca con el charco en la mesa";
      if (clave === "suelo" && b.suelo === "charco" && b.vaso === "vacio") return "un vaso vacío no hace charco";
      if (clave === "suelo" && b.suelo === "charco" && a.vaso === "lleno") return "el agua del vaso lleno no está en la mesa";
      if (clave === "suelo" && b.suelo === "limpio" && a.vaso !== "vacio") return "el charco no se va con agua en el vaso";
      if (clave === "suelo" && b.suelo === "limpio" && b.servilleta !== "mojada") return "el charco no se va sin secarlo";
      return null;
    },
  ],
};

/** La vela que se acorta: solo mengua mientras arde, y la cera cae en el plato. */
const vela = {
  id: "vela",
  nombre: "la vela que se acorta",
  rasgos: { vela: ["alta", "mediada", "corta"], llama: ["encendida", "apagada"], plato: ["limpio", "manchado"] },
  cartas: [
    carta("vela", "1", "La vela está entera y encendida", { vela: "alta", llama: "encendida", plato: "limpio" }),
    carta("vela", "2", "Arde un rato y baja hasta la mitad", { vela: "mediada", llama: "encendida", plato: "limpio" }),
    carta("vela", "3", "Sigue ardiendo y se queda corta", { vela: "corta", llama: "encendida", plato: "limpio" }),
    carta("vela", "4", "La cera cae y mancha el plato", { vela: "corta", llama: "encendida", plato: "manchado" }),
    carta("vela", "5", "Apagan la vela con los dedos", { vela: "corta", llama: "apagada", plato: "manchado" }),
  ],
  reglas: [
    (a, b, clave) => {
      const altura = { alta: 2, mediada: 1, corta: 0 };
      if (clave === "vela" && altura[b.vela] > altura[a.vela]) return "la vela no vuelve a crecer";
      if (clave === "vela" && b.llama !== "encendida") return "la vela solo se acorta si está encendida";
      if (clave === "llama" && b.llama === "encendida") return "la vela no se enciende sola";
      if (clave === "plato" && b.plato === "manchado" && b.llama !== "encendida") return "la cera solo cae con la vela encendida";
      if (clave === "plato" && b.plato === "limpio") return "el plato no se limpia solo";
      return null;
    },
  ],
};

/** Huellas en la nieve: se pisa, se marcan huellas, se derrite y deja charco. */
const nieve = {
  id: "nieve",
  nombre: "huellas en la nieve",
  rasgos: { nieve: ["lisa", "pisada", "derretida"], huellas: ["ninguna", "unas", "muchas"], charco: ["no", "si"] },
  cartas: [
    carta("nieve", "1", "La nieve está lisa, sin huellas", { nieve: "lisa", huellas: "ninguna", charco: "no" }),
    carta("nieve", "2", "Alguien cruza por la nieve", { nieve: "pisada", huellas: "ninguna", charco: "no" }),
    carta("nieve", "3", "Quedan unas huellas marcadas", { nieve: "pisada", huellas: "unas", charco: "no" }),
    carta("nieve", "4", "Pasa más gente y las huellas se juntan", { nieve: "pisada", huellas: "muchas", charco: "no" }),
    carta("nieve", "5", "Sale el sol y la nieve se derrite", { nieve: "derretida", huellas: "muchas", charco: "no" }),
    carta("nieve", "6", "El agua de la nieve forma un charco", { nieve: "derretida", huellas: "muchas", charco: "si" }),
  ],
  reglas: [
    (a, b, clave) => {
      const cuantas = { ninguna: 0, unas: 1, muchas: 2 };
      if (clave === "huellas" && cuantas[b.huellas] < cuantas[a.huellas]) return "las huellas no se borran solas";
      if (clave === "huellas" && a.nieve === "lisa") return "no hay huellas sobre nieve lisa";
      if (clave === "huellas" && b.nieve === "derretida") return "sobre la nieve derretida ya no se marcan huellas";
      if (clave === "nieve" && b.nieve === "lisa") return "la nieve no se alisa otra vez";
      if (clave === "nieve" && b.nieve === "derretida" && b.huellas === "ninguna") return "la nieve no se derrite sin que nadie pase";
      if (clave === "charco" && b.charco === "si" && b.nieve !== "derretida") return "el charco no sale de nieve sin derretir";
      if (clave === "charco" && b.charco === "no") return "el charco no se seca solo";
      return null;
    },
  ],
};

/** La planta que se riega: la tierra se moja, la hoja se levanta y sale la flor. */
const planta = {
  id: "planta",
  nombre: "la planta que se riega",
  rasgos: { tierra: ["seca", "humeda"], hoja: ["caida", "levantada"], flor: ["cerrada", "abierta"] },
  cartas: [
    carta("planta", "1", "La tierra está seca y la hoja, caída", { tierra: "seca", hoja: "caida", flor: "cerrada" }),
    carta("planta", "2", "Riegan y la tierra queda húmeda", { tierra: "humeda", hoja: "caida", flor: "cerrada" }),
    carta("planta", "3", "Al rato la hoja se levanta", { tierra: "humeda", hoja: "levantada", flor: "cerrada" }),
    carta("planta", "4", "La flor se abre", { tierra: "humeda", hoja: "levantada", flor: "abierta" }),
    carta("planta", "5", "La tierra se vuelve a secar", { tierra: "seca", hoja: "levantada", flor: "abierta" }),
  ],
  reglas: [
    (a, b, clave) => {
      if (clave === "tierra" && b.tierra === "humeda" && a.tierra === "humeda") return "la tierra ya está húmeda";
      if (clave === "hoja" && b.hoja === "levantada" && b.tierra !== "humeda") return "la hoja no se levanta con la tierra seca";
      if (clave === "hoja" && b.hoja === "caida" && a.tierra === "humeda" && b.tierra === "humeda") return "la hoja no se cae con la tierra recién regada";
      if (clave === "flor" && b.flor === "abierta" && b.hoja !== "levantada") return "la flor no se abre con la hoja caída";
      if (clave === "flor" && b.flor === "cerrada") return "la flor no se cierra otra vez";
      return null;
    },
  ],
};

/** El hielo que se funde: mengua, moja el vaso y rebosa al plato. */
const hielo = {
  id: "hielo",
  nombre: "el hielo que se funde",
  rasgos: { hielo: ["entero", "medio", "agua"], vaso: ["seco", "mojado"], plato: ["seco", "mojado"] },
  cartas: [
    carta("hielo", "1", "El cubo está entero y el vaso, seco", { hielo: "entero", vaso: "seco", plato: "seco" }),
    carta("hielo", "2", "El cubo mengua hasta la mitad", { hielo: "medio", vaso: "seco", plato: "seco" }),
    carta("hielo", "3", "Aparecen las primeras gotas en el vaso", { hielo: "medio", vaso: "mojado", plato: "seco" }),
    carta("hielo", "4", "El cubo acaba siendo agua", { hielo: "agua", vaso: "mojado", plato: "seco" }),
    carta("hielo", "5", "El agua rebosa y moja el plato", { hielo: "agua", vaso: "mojado", plato: "mojado" }),
  ],
  reglas: [
    (a, b, clave) => {
      const cuanto = { entero: 2, medio: 1, agua: 0 };
      if (clave === "hielo" && cuanto[b.hielo] > cuanto[a.hielo]) return "el hielo no vuelve a cuajar";
      if (clave === "hielo" && b.hielo === "agua" && b.vaso === "seco") return "no hay agua sin vaso mojado";
      if (clave === "vaso" && b.vaso === "seco") return "el agua no desaparece del vaso";
      if (clave === "vaso" && b.vaso === "mojado" && b.hielo === "entero") return "el vaso no se moja con el cubo entero";
      if (clave === "plato" && b.plato === "mojado" && b.vaso !== "mojado") return "el plato no se moja sin agua en el vaso";
      if (clave === "plato" && b.plato === "seco") return "el plato no se seca solo";
      return null;
    },
  ],
};

/** El pastel que se reparte: se corta, se mancha el cuchillo, se pone el trozo y se reparte. */
const pastel = {
  id: "pastel",
  nombre: "el pastel que se reparte",
  rasgos: { pastel: ["entero", "cortado", "repartido"], plato: ["vacio", "trozo"], cuchillo: ["limpio", "sucio"] },
  cartas: [
    carta("pastel", "1", "El pastel está entero y el plato, vacío", { pastel: "entero", plato: "vacio", cuchillo: "limpio" }),
    carta("pastel", "2", "Cortan el pastel en porciones", { pastel: "cortado", plato: "vacio", cuchillo: "limpio" }),
    carta("pastel", "3", "El cuchillo queda lleno de crema", { pastel: "cortado", plato: "vacio", cuchillo: "sucio" }),
    carta("pastel", "4", "Ponen un trozo en el plato", { pastel: "cortado", plato: "trozo", cuchillo: "sucio" }),
    carta("pastel", "5", "Reparten el resto entre los demás", { pastel: "repartido", plato: "trozo", cuchillo: "sucio" }),
    carta("pastel", "6", "Lavan el cuchillo", { pastel: "repartido", plato: "trozo", cuchillo: "limpio" }),
  ],
  reglas: [
    (a, b, clave) => {
      const cuanto = { entero: 2, cortado: 1, repartido: 0 };
      if (clave === "pastel" && cuanto[b.pastel] > cuanto[a.pastel]) return "el pastel no se vuelve a juntar";
      if (clave === "pastel" && b.pastel === "repartido" && b.plato === "vacio") return "no se reparte sin poner un trozo";
      if (clave === "plato" && b.plato === "vacio") return "el trozo no se va del plato";
      if (clave === "plato" && b.plato === "trozo" && b.pastel === "entero") return "no hay trozo sin cortar el pastel";
      if (clave === "cuchillo" && b.cuchillo === "sucio" && b.pastel === "entero") return "el cuchillo no se ensucia sin cortar";
      if (clave === "cuchillo" && b.cuchillo === "limpio" && b.pastel !== "repartido") return "el cuchillo no se lava a mitad";
      return null;
    },
  ],
};

export const HISTORIAS = [derrame, vela, nieve, planta, hielo, pastel];

// Tramo 1: poner la historia en orden. Un caso por nivel, de tres a seis cartas, sin bajar dentro del tramo.
const CARTAS = [3, 3, 3, 4, 4, 4, 5, 5, 5, 5];

const niveles = [];
const faltan = [];
const usadas = new Set();

/** Baraja fija por nivel: la mesa nunca queda igual que la respuesta. */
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

for (let level = 1; level <= 10; level++) {
  const cuantas = CARTAS[level - 1];
  let elegido = null;
  // Se prueban las historias en orden, empezando por la que toca a este nivel, y dentro de cada una sus ventanas.
  for (let salto = 0; salto < HISTORIAS.length && !elegido; salto++) {
    const historia = HISTORIAS[(level - 1 + salto) % HISTORIAS.length];
    if (historia.cartas.length < cuantas) continue;
    for (let desde = 0; desde + cuantas <= historia.cartas.length && !elegido; desde++) {
      const clave = `${historia.id}:${desde}:${cuantas}`;
      if (usadas.has(clave)) continue;
      const buenas = historia.cartas.slice(desde, desde + cuantas);
      for (let intento = 0; intento < 8 && !elegido; intento++) {
        const cartas = barajar(buenas, level * 37 + intento);
        const respuesta = buenas.map((c) => c.id);
        const nivel = { level, historia, cartas, respuesta };
        if (checkLevel(nivel).ok) {
          usadas.add(clave);
          elegido = { ...nivel, nombre: historia.nombre, historiaId: historia.id };
        }
      }
    }
  }
  if (elegido) niveles.push(elegido);
  else faltan.push(level);
}

const resultado = checkTable(niveles);
const esPrincipal = process.argv[1]?.endsWith("draft-order-ladder.mjs");

if (esPrincipal && process.argv.includes("--tabla")) {
  console.log("| Nivel | Historia | Cartas | Respuesta |");
  console.log("|---|---|---|---|");
  for (const n of niveles) {
    const orden = n.respuesta.map((id) => n.cartas.find((c) => c.id === id).texto).join(" → ");
    console.log(`| ${n.level} | ${n.nombre} | ${n.cartas.length} | ${orden} |`);
  }
}

// Estrategias ciegas y comprobaciones de la revisión.
const problemas = [];
const comoVienen = niveles.filter((n) => n.cartas.map((c) => c.id).join() === n.respuesta.join()).length;
const alReves = niveles.filter((n) => [...n.cartas].reverse().map((c) => c.id).join() === n.respuesta.join()).length;
if (comoVienen > 0) problemas.push(`dejar las cartas como vienen acierta ${comoVienen} niveles`);
if (alReves > 0) problemas.push(`darles la vuelta acierta ${alReves} niveles`);

// Cada historia con su causa: ni los rasgos ni las cartas se repiten entre historias.
const formas = new Set(HISTORIAS.map((h) => Object.keys(h.rasgos).sort().join(",")));
if (formas.size !== HISTORIAS.length) problemas.push("dos historias comparten los mismos rasgos");

// Ningún nivel repite tablero y respuesta de otro.
const vistos = new Set();
for (const n of niveles) {
  const clave = `${n.cartas.map((c) => c.id).sort().join()}|${n.respuesta.join()}`;
  if (vistos.has(clave)) problemas.push(`el nivel ${n.level} repite el tablero y la respuesta de otro`);
  vistos.add(clave);
}

// La dificultad no baja dentro del tramo.
for (let i = 1; i < niveles.length; i++) {
  if (niveles[i].cartas.length < niveles[i - 1].cartas.length) problemas.push(`el nivel ${niveles[i].level} trae menos cartas que el anterior`);
}

const resumen = {
  niveles: resultado.total,
  ok: resultado.ok && faltan.length === 0 && problemas.length === 0,
  faltan,
  malas: resultado.malas.map((f) => f.level),
  problemas,
  historias: HISTORIAS.map((h) => ({ id: h.id, nombre: h.nombre, momentos: h.cartas.length, rasgos: Object.keys(h.rasgos) })),
};

export { resumen, niveles };

if (esPrincipal) {
  console.log(JSON.stringify(resumen, null, 2));
  if (!resumen.ok) process.exitCode = 1;
}
