// Tabla de los 30 niveles de «Ordenar las pruebas» (WBS 3.6.7.08).
// Genera la tabla y falla si algún punto de AC-181 no se cumple.
// La historia es una propuesta para G2: los momentos y su orden se ratifican antes de programar.
import process from "node:process";

// Momentos de la historia del Gran Árbol (la rama que se apaga). `orden` es el orden verdadero.
const MOMENTS = {
  b1: { orden: 1, destaca: true, text: "El árbol está encendido de noche" },
  b2: { orden: 2, text: "Alguien desenrolla el hilo desde el tronco" },
  b3: { orden: 3, text: "La luz recorre el tronco" },
  b4: { orden: 4, text: "La luz llega a la rama alta" },
  b5: { orden: 5, destaca: true, text: "La rama alta se enciende" },
  b6: { orden: 6, text: "Una mano suelta el hilo de la rama alta" },
  b7: { orden: 7, text: "El hilo queda colgando" },
  b8: { orden: 8, text: "La luz deja de llegar a la rama alta" },
  b9: { orden: 9, text: "La rama alta se apaga" },
  b10: { orden: 10, text: "Alguien ve el hilo colgando" },
  b11: { orden: 11, text: "Alguien sube al árbol" },
  b12: { orden: 12, text: "Ata el hilo a la rama alta" },
  b13: { orden: 13, text: "La luz vuelve a subir por el hilo" },
  b14: { orden: 14, destaca: true, text: "La rama alta se enciende otra vez" },
  b15: { orden: 15, text: "Alguien anota lo que ha visto" },
  d1: { orden: null, text: "Un pájaro se posa en la rama" },
  d2: { orden: null, text: "Empieza a llover sobre el árbol" },
  d3: { orden: null, parecidoA: "b10", text: "Alguien mira la rama desde abajo" },
  d4: { orden: null, parecidoA: "b9", text: "La rama alta se apaga a medias" },
  d5: { orden: null, parecidoA: "b7", text: "El hilo se ve tenso" },
  d6: { orden: null, parecidoA: "b13", text: "La luz llega a medias a la rama" },
  d7: { orden: null, parecidoA: "b14", text: "La rama se enciende un momento y se vuelve a apagar" },
};

// tramo 1: la historia en orden, sin cartas de más.
// tramo 2: imágenes que sobran o que se parecen.
// tramo 3: qué se verá después, entre cuatro cartas.
const LEVELS = [
  // Tramo 1 · poner la historia en orden
  { level: 1, mode: "ordenar", deal: ["b2", "b3", "b1"], novelty: "Tres cartas del encendido: el hilo se tiende antes de que llegue la luz" },
  { level: 2, mode: "ordenar", deal: ["b8", "b6", "b7"], novelty: "Tres cartas de la rotura: se suelta, cuelga y se va la luz" },
  { level: 3, mode: "ordenar", deal: ["b5", "b6", "b4"], novelty: "Encender antes de soltar: la carta del medio no se ve al principio" },
  { level: 4, mode: "ordenar", deal: ["b12", "b10", "b11"], novelty: "La historia empieza cuando la rama ya está apagada" },
  { level: 5, mode: "ordenar", deal: ["b3", "b5", "b4", "b2"], novelty: "Cuatro cartas: el tronco antes que la rama" },
  { level: 6, mode: "ordenar", deal: ["b10", "b9", "b7", "b8"], novelty: "Cuatro cartas: el hilo antes que la luz que se va" },
  { level: 7, mode: "ordenar", deal: ["b14", "b12", "b15", "b13"], novelty: "Cuatro cartas: la vuelta de la luz y lo que se anota después" },
  { level: 8, mode: "ordenar", deal: ["b3", "b5", "b4", "b2", "b1"], novelty: "Cinco cartas: el encendido entero, del tronco a la rama" },
  { level: 9, mode: "ordenar", deal: ["b8", "b10", "b9", "b6", "b7"], novelty: "Cinco cartas: la rama se apaga mientras alguien lo ve" },
  { level: 10, mode: "ordenar", deal: ["b13", "b15", "b11", "b12", "b14"], novelty: "Cinco cartas: la reparación entera, con lo que se anota al final" },

  // Tramo 2 · imágenes que sobran o que se parecen
  { level: 11, mode: "sobra", deal: ["b2", "b1", "b3", "d1"], novelty: "Una carta que no encaja en ningún sitio: el pájaro" },
  { level: 12, mode: "sobra", deal: ["d2", "b7", "b8", "b6"], novelty: "La lluvia no cambia la historia de la rama" },
  { level: 13, mode: "sobra", deal: ["b8", "b9", "d4", "b7"], novelty: "Dos apagones que se parecen: solo uno es el de esta historia" },
  { level: 14, mode: "sobra", deal: ["b6", "d5", "b7", "b5"], novelty: "Un hilo tenso y un hilo colgando: la carta que se parece no vale" },
  { level: 15, mode: "sobra", deal: ["b13", "d6", "b14", "b12"], novelty: "La luz que llega a medias no es la luz que vuelve" },
  { level: 16, mode: "sobra", deal: ["b5", "b6", "b4", "d1"], novelty: "La historia acaba de encender la rama: el sobrante no tiene que ver con eso" },
  { level: 17, mode: "sobra", deal: ["b14", "b15", "d7", "b13"], novelty: "Se enciende un momento y se apaga: no es la rama que vuelve" },
  { level: 18, mode: "sobra", deal: ["b8", "b9", "b10", "d1", "b7"], novelty: "Cinco cartas con un sobrante: la cadena se lee entera" },
  { level: 19, mode: "sobra", deal: ["d3", "b10", "b11", "b9", "d1"], novelty: "Dos sobran a la vez: uno se parece a una carta que sí vale" },
  { level: 20, mode: "sobra", special: true, deal: ["b11", "d2", "d3", "b12", "b10"], novelty: "Especial: seis cartas, dos sobran y una se parece a la que abre la cadena" },

  // Tramo 3 · qué se verá después
  { level: 21, mode: "predecir", rope: ["b1"], candidates: ["b2", "b3", "d1", "d2"], novelty: "Con una carta en la cuerda: lo que va justo después" },
  { level: 22, mode: "predecir", rope: ["b6", "b7"], candidates: ["b5", "b8", "d5", "d1"], novelty: "Una carta que se parece al hilo colgando, y una que ya pasó" },
  { level: 23, mode: "predecir", rope: ["b10", "b11"], candidates: ["b9", "d3", "b12", "d2"], novelty: "El que mira y el que sube: la carta que se parece ya está en la cuerda" },
  { level: 24, mode: "predecir", rope: ["b3", "b4"], candidates: ["b2", "d1", "d4", "b5"], novelty: "La luz llega y la rama se enciende: lo de antes no vale" },
  { level: 25, mode: "predecir", rope: ["b4", "b5"], candidates: ["b6", "b3", "b7", "d2"], novelty: "La rama encendida y la mano que suelta: el salto no es el siguiente" },
  { level: 26, mode: "predecir", rope: ["b7", "b8", "b9"], candidates: ["b6", "b10", "d4", "d3"], novelty: "Con tres cartas: dos se parecen a las de la cuerda" },
  { level: 27, mode: "predecir", rope: ["b12", "b13", "b14"], candidates: ["d6", "d7", "b15", "b11"], novelty: "La reparación está hecha: lo que queda es lo que se anota" },
  { level: 28, mode: "predecir", rope: ["b8", "b9", "b10", "b11"], candidates: ["b7", "d3", "d2", "b12"], novelty: "Cuatro cartas: el que sube y el que ata" },
  { level: 29, mode: "predecir", rope: ["b11", "b12", "b13", "b14"], candidates: ["d7", "b15", "b10", "d6"], novelty: "Cuatro cartas y dos que se parecen a las de la cuerda" },
  { level: 30, mode: "predecir", special: true, rope: ["b1", "b2", "b3", "b4", "b5"], candidates: ["d5", "b7", "b6", "d1"], novelty: "Especial: cinco cartas, y el que se parece al hilo colgando no es el siguiente" },
];

const TRANCHE = (l) => (l <= 10 ? 1 : l <= 20 ? 2 : 3);
const label = (id) => MOMENTS[id].text;
const ord = (id) => MOMENTS[id].orden;

function fail(msg) {
  console.error(msg);
  process.exitCode = 1;
}

// Respuesta calculada: lo que se puede defender de cada nivel.
function answerOf(level) {
  if (level.mode === "predecir") {
    const last = ord(level.rope[level.rope.length - 1]);
    const next = level.candidates.filter((c) => ord(c) === last + 1);
    return { next: next[0], unique: next.length === 1 };
  }
  const kept = level.deal.filter((c) => ord(c) !== null).sort((a, b) => ord(a) - ord(b));
  const spare = level.deal.filter((c) => ord(c) === null);
  return { kept, spare };
}

// ---------- comprobaciones ----------
const seen = new Map();
for (const level of LEVELS) {
  const a = answerOf(level);
  const t = TRANCHE(level.level);

  if (level.mode === "predecir") {
    if (level.candidates.length !== 4) fail(`nivel ${level.level}: hacen falta cuatro cartas que elegir`);
    if (!a.unique) fail(`nivel ${level.level}: la carta siguiente no es única`);
    if (!level.candidates.includes(a.next)) fail(`nivel ${level.level}: la respuesta no está entre las cartas`);
    // ninguna carta de la cuerda puede estar entre las que se eligen
    for (const c of level.candidates) if (level.rope.includes(c)) fail(`nivel ${level.level}: ${c} está en la cuerda y también se elige`);
    // la cuerda tiene que ser una cadena seguida de la historia: así la carta siguiente
    // es siempre la que va justo después y no hay dos respuestas posibles
    const rs = level.rope.map(ord);
    for (let i = 1; i < rs.length; i += 1) if (rs[i] !== rs[i - 1] + 1) fail(`nivel ${level.level}: la cuerda se salta momentos`);
    const key = `predecir:${level.rope.join(",")}>${a.next}`;
    if (seen.has(key)) fail(`nivel ${level.level}: repite el tablero y la respuesta del nivel ${seen.get(key)}`);
    seen.set(key, level.level);
  } else {
    if (a.spare.length > 2) fail(`nivel ${level.level}: más de dos cartas de más`);
    if (level.mode === "ordenar" && a.spare.length !== 0) fail(`nivel ${level.level}: el tramo 1 no lleva cartas de más`);
    if (level.mode === "sobra" && a.spare.length === 0) fail(`nivel ${level.level}: el tramo 2 pide al menos una carta de más`);
    if (a.kept.length < 3) fail(`nivel ${level.level}: menos de tres cartas de historia`);
    // la primera y la última carta repartidas no pueden ser las de la respuesta:
    // así «dejarlas como vienen» y «darles la vuelta» fallan siempre
    if (level.deal[0] === a.kept[0]) fail(`nivel ${level.level}: la primera carta repartida ya es la primera de la historia`);
    if (level.deal[level.deal.length - 1] === a.kept[a.kept.length - 1]) fail(`nivel ${level.level}: la última carta repartida ya es la última de la historia`);
    // si el nivel va de cartas que se parecen, la gemela tiene que estar
    for (const s of a.spare) {
      const twin = MOMENTS[s].parecidoA;
      if (twin && !level.deal.includes(twin)) fail(`nivel ${level.level}: ${s} se parece a ${twin} y no está`);
    }
    const key = `orden:${a.kept.join(",")}|${a.spare.join(",")}`;
    if (seen.has(key)) fail(`nivel ${level.level}: repite el tablero y la respuesta del nivel ${seen.get(key)}`);
    seen.set(key, level.level);
  }
  void t;
}

// dificultad: no baja dentro del tramo salvo el primer nivel y los respiros declarados
const difficulty = (level) =>
  level.mode === "predecir" ? level.rope.length : level.deal.length;
for (const t of [1, 2, 3]) {
  const levels = LEVELS.filter((l) => TRANCHE(l.level) === t);
  for (let i = 1; i < levels.length; i += 1) {
    const prev = levels[i - 1];
    const cur = levels[i];
    if (difficulty(cur) < difficulty(prev)) fail(`tramo ${t}: el nivel ${cur.level} es más fácil que el ${prev.level}`);
  }
}

// estrategias ciegas: por tramo, sin pasar de ⌈n/k⌉ ni tres seguidas
function cap(n, k) {
  return Math.ceil(n / k);
}
function checkStreak(values, name, limit) {
  const counts = new Map();
  let run = 1;
  for (let i = 0; i < values.length; i += 1) {
    const v = values[i];
    counts.set(v, (counts.get(v) ?? 0) + 1);
    if (i > 0 && values[i - 1] === v) run += 1;
    else run = 1;
    if (run >= 3) fail(`${name}: «${v}» sale tres veces seguidas`);
  }
  for (const [v, c] of counts) if (c > limit) fail(`${name}: «${v}» acierta ${c} de ${values.length} (tope ${limit})`);
}

// Estrategias ciegas, por tramo y entre niveles con las mismas k respuestas posibles.
// k = sitios donde puede caer lo que se elige: la posición de la carta que va primero
// (tramo 1), el sitio del sobrante (tramo 2) o las cuatro cartas que se ofrecen (tramo 3).
function groupBySize(levels) {
  const groups = new Map();
  for (const l of levels) {
    const k = l.mode === "predecir" ? l.candidates.length : l.deal.length;
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(l);
  }
  return groups;
}

function checkBlind(name, values, k) {
  const limit = cap(values.length, k);
  checkStreak(values, name, limit);
  return limit;
}

// tramo 1 · qué carta va primero y en qué sitio está repartida
{
  const levels = LEVELS.filter((l) => TRANCHE(l.level) === 1);
  for (const [k, group] of groupBySize(levels)) {
    const firsts = group.map((l) => answerOf(l).kept[0]);
    const slots = group.map((l) => l.deal.indexOf(answerOf(l).kept[0]) + 1);
    checkBlind(`tramo 1-10 (${k} cartas), siempre la misma primera carta`, firsts, k);
    checkBlind(`tramo 1-10 (${k} cartas), siempre la carta del mismo sitio`, slots, k);
    const striking = group.filter((l) => MOMENTS[answerOf(l).kept[0]].destaca).length;
    if (striking > cap(group.length, k)) fail(`tramo 1-10 (${k} cartas): empezar por la carta que más destaca acierta ${striking} de ${group.length}`);
    const dealOrder = group.filter((l) => answerOf(l).kept.every((c, i) => l.deal[i] === c)).length;
    if (dealOrder > 0) fail(`tramo 1-10 (${k} cartas): dejarlas como vienen acierta algún nivel`);
    const reversed = group.filter((l) => {
      const a = answerOf(l).kept;
      return a.every((c, i) => l.deal[l.deal.length - 1 - i] === c);
    }).length;
    if (reversed > 0) fail(`tramo 1-10 (${k} cartas): darles la vuelta acierta algún nivel`);
  }
}

// tramo 2 · dónde está el sobrante
{
  const levels = LEVELS.filter((l) => TRANCHE(l.level) === 2);
  for (const [k, group] of groupBySize(levels)) {
    const sparePos = group.map((l) => {
      const spare = answerOf(l).spare;
      return l.deal.findIndex((c) => spare.includes(c)) + 1;
    });
    checkBlind(`tramo 11-20 (${k} cartas), siempre el sobrante en el mismo sitio`, sparePos, k);
    const last = group.filter((l, i) => sparePos[i] === l.deal.length).length;
    if (last > cap(group.length, k)) fail(`tramo 11-20 (${k} cartas): «el sobrante es la última carta» acierta ${last} de ${group.length}`);
    const sameAsPrev = sparePos.filter((pos, i) => i > 0 && pos === sparePos[i - 1]).length;
    if (sameAsPrev > cap(group.length, k)) fail(`tramo 11-20 (${k} cartas): repetir el sitio del sobrante del nivel anterior acierta demasiado`);
  }
}

// tramo 3 · cuál de las cuatro cartas se elige y en qué sitio está
{
  const levels = LEVELS.filter((l) => TRANCHE(l.level) === 3);
  const answers = levels.map((l) => answerOf(l).next);
  const positions = levels.map((l) => l.candidates.indexOf(answerOf(l).next) + 1);
  const k = 4;
  checkBlind("tramo 21-30, siempre la misma carta", answers, k);
  checkBlind("tramo 21-30, siempre la carta del mismo sitio", positions, k);
  const prevAnswer = answers.filter((a, i) => i > 0 && answers[i - 1] === a).length;
  if (prevAnswer > cap(levels.length, k)) fail("tramo 21-30: repetir la respuesta del nivel anterior acierta demasiado");
  const striking = levels.filter((l) => MOMENTS[answerOf(l).next].destaca).length;
  if (striking > cap(levels.length, k)) fail("tramo 21-30: la carta que más destaca acierta demasiado");
}

// ---------- la tabla ----------
const rows = [];
rows.push("| Nivel | Tramo | Qué se pide | Lo que ve el niño | La respuesta que se puede defender | Qué se comprueba en ese nivel |");
rows.push("|---|---|---|---|---|---|");
for (const level of LEVELS) {
  const a = answerOf(level);
  const t = TRANCHE(level.level);
  if (level.mode === "predecir") {
    rows.push(
      `| ${level.level} | 3 · Qué se verá después | Elegir la carta que va después | Cuerda: ${level.rope.map(label).join(" → ")}. Cartas para elegir: ${level.candidates.map(label).join("; ")} | «${label(a.next)}» | ${level.novelty} |`,
    );
  } else if (level.mode === "ordenar") {
    rows.push(
      `| ${level.level} | 1 · Poner la historia en orden | Poner las cartas en orden en la cuerda | ${level.deal.map(label).join("; ")} | ${a.kept.map(label).join(" → ")} | ${level.novelty} |`,
    );
  } else {
    const spare = a.spare.map((s) => `«${label(s)}» (sobra)`).join(", ");
    rows.push(
      `| ${level.level} | 2 · Imágenes que sobran o se parecen | Ordenar y apartar lo que no encaja | ${level.deal.map(label).join("; ")} | ${a.kept.map(label).join(" → ")}; ${spare} | ${level.novelty} |`,
    );
  }
  void t;
}
console.log(rows.join("\n"));

const t1 = LEVELS.filter((l) => TRANCHE(l.level) === 1);
const t2 = LEVELS.filter((l) => TRANCHE(l.level) === 2);
const t3 = LEVELS.filter((l) => TRANCHE(l.level) === 3);
console.error(
  `niveles: ${LEVELS.length} (${t1.length} + ${t2.length} + ${t3.length}); sin repetir tablero ni respuesta; dificultad no decreciente por tramo`,
);
if (process.exitCode) console.error("LA TABLA NO CUMPLE AC-181");
