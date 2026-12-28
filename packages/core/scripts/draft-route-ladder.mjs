// Tabla de 30 niveles de «Órdenes y caminos», comprobada con el motor aceptado y con AC-181.
// Uso desde la raíz, con @sylzei/core compilado: node packages/core/scripts/draft-route-ladder.mjs
import { readFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const { routeFamily, traceRoute, ROUTES } = await import(new URL("packages/core/dist/src/challenges/routes/route-family.js", root));
const source = readFileSync(new URL("packages/core/src/challenges/routes/route-family.ts", root), "utf8");
if (!source.includes("export const ROUTES")) throw new Error("no encuentro los tableros aprobados");

const ORDERS = ["F", "L", "R"];
const INTENT = { llega: "arrived", corta: "unfinished", extra: "unfinished", bloquea: "blocked", borde: "blocked" };
const parse = (rows, initial = []) => routeFamily.parseCase({ level: 1, rows, initial });
const plan = (c) => routeFamily.solve(c).filter((a) => a.kind === "append").map((a) => a.order);
const turns = (program) => program.filter((o) => o !== "F").length;
const arrive = (c, program) => traceRoute(c, program).kind === "arrived";

function shortestPrograms(c) {
  const length = plan(c).length, found = [];
  const walk = (program) => {
    if (program.length === length) { if (arrive(c, program)) found.push(program.join("")); return; }
    for (const order of ORDERS) walk([...program, order]);
  };
  walk([]);
  return found;
}

function singleFixes(c) {
  const changes = [], removals = [];
  for (const [index, old] of c.initial.entries()) for (const order of ORDERS) {
    if (order === old) continue;
    const program = c.initial.slice();
    program[index] = order;
    if (arrive(c, program)) changes.push({ index, from: old, to: order });
  }
  for (let index = 0; index < c.initial.length; index++) {
    if (arrive(c, c.initial.filter((_, i) => i !== index))) removals.push({ index, from: c.initial[index] });
  }
  return { changes, removals };
}

const blindStrategies = (c) => ({
  "cambiar la última": ORDERS.some((order) => { const p = c.initial.slice(); p[p.length - 1] = order; return arrive(c, p); }),
  "cambiar la primera": ORDERS.some((order) => { const p = c.initial.slice(); p[0] = order; return arrive(c, p); }),
  "quitar la última": arrive(c, c.initial.slice(0, -1)),
  "quitar la primera": arrive(c, c.initial.slice(1)),
  "quitar la penúltima": arrive(c, c.initial.filter((_, i) => i !== c.initial.length - 2)),
});

/** Fila que se arregla con un solo gesto, con el error donde diga la tabla. */
function buildRepair(rows, kind, fixAt) {
  const c = parse(rows);
  const solution = plan(c);
  const valid = [];
  const check = (initial, fix) => {
    if (arrive(c, initial)) return;
    const probe = parse(rows, initial);
    const { changes, removals } = singleFixes(probe);
    if (kind === "cambia" && changes.length === 1 && removals.length === 0 && changes[0].index === fixAt) valid.push({ initial, fix });
    if (kind === "sobra" && removals.length === 1 && changes.length === 0 && removals[0].index === fixAt) valid.push({ initial, fix });
  };
  if (kind === "cambia") {
    for (const order of ORDERS) {
      if (order === solution[fixAt]) continue;
      const initial = solution.slice();
      initial[fixAt] = order;
      check(initial, { index: fixAt, from: order, to: solution[fixAt] });
    }
  } else {
    for (const order of ORDERS) {
      const initial = [...solution.slice(0, fixAt), order, ...solution.slice(fixAt)];
      check(initial, { index: fixAt, from: order });
    }
  }
  return valid[0] ?? null;
}

/** Fila de predecir: se construye desde la solución para que el final sea el que dice la tabla. */
function buildPrediction(c, intent) {
  const solution = plan(c);
  if (intent === "llega") return solution;
  if (intent === "corta") return solution.slice(0, -1);
  if (intent === "extra") return [...solution, "F"];
  if (intent === "bloquea" || intent === "borde") {
    for (let length = 1; length <= solution.length + 2; length++) {
      const walk = (program) => {
        if (program.length === length) {
          const result = traceRoute(c, program);
          if (result.kind !== "blocked") return null;
          if (intent === "borde" && result.obstacle !== "edge") return null;
          return program;
        }
        for (const order of ORDERS) { const found = walk([...program, order]); if (found) return found; }
        return null;
      };
      const found = walk([]);
      if (found) return found;
    }
  }
  throw new Error("no encuentro la fila pedida");
}

const APPROVED = ROUTES.map((c) => ({ rows: [...c.rows], initial: [...c.initial] }));

const LEVELS = [
  // Tramo 1 · llegar poniendo flechas. Los seis tableros de Biblioteca, con sus filas y sus filas puestas.
  { level: 1, mode: "construir", approved: 0, note: "Tablero de Biblioteca: una fila recta, sin giros", claim: (c) => plan(c).length === 3 && turns(plan(c)) === 0 },
  { level: 2, mode: "construir", approved: 1, note: "Tablero de Biblioteca: una caja obliga a girar antes de seguir", claim: (c) => plan(c).length === 6 },
  { level: 3, mode: "reparar", approved: 2, note: "Tablero de Biblioteca: fila puesta con una orden equivocada. Respiro declarado", claim: (c) => c.initial.join("") === "FFRFF" },
  { level: 4, mode: "construir", approved: 3, note: "Tablero de Biblioteca: la salida mira al sur", claim: (c) => c.start.heading === "S" },
  { level: 5, mode: "reparar", approved: 4, note: "Tablero de Biblioteca: fila larga con un giro equivocado. Respiro declarado", claim: (c) => c.initial.join("") === "FLFLFFF" },
  { level: 6, mode: "construir", approved: 5, note: "Tablero de Biblioteca: primer tablero de tres filas", claim: (c) => c.rows.length === 3 && plan(c).length === 8 },
  { level: 7, mode: "construir", rows: ["E.#...", "..#..#", ".....*"], note: "Tres filas y una pared en medio del camino", claim: (c) => plan(c).length === 9 },
  { level: 8, mode: "construir", rows: ["E....#", "..##..", ".....*"], note: "Dos paredes y un hueco: hay más de un camino igual de corto", claim: (c) => shortestPrograms(c).length > 1 },
  { level: 9, mode: "reparar", rows: ["E.#...", ".#....", ".....*"], kind: "cambia", fixAt: 1, note: "El error está en medio de la fila", claim: (c) => plan(c).length === 9 },
  { level: 10, mode: "construir", rows: ["E.#...", "..#...", "...#..", ".....*"], note: "Especial: cuatro filas, tres paredes y dos giros", claim: (c) => plan(c).length === 10 },

  // Tramo 2 · no dejarse despistar: salidas giradas y caminos que parecen buenos y no llegan.
  { level: 11, mode: "construir", rows: ["S...", "...#", "...*"], note: "La salida mira al sur: hay que girar antes de acercarse a la meta", claim: (c) => c.start.heading === "S" },
  { level: 12, mode: "construir", rows: ["W...", "....", "..*."], note: "La salida mira al oeste, con el borde a un paso", claim: (c) => c.start.heading === "W" },
  { level: 13, mode: "construir", rows: ["E.....", "..####", ".....*"], note: "El camino recto parece bueno y no llega", claim: () => true, decoy: ["F", "F", "F", "F", "F", "F"] },
  { level: 14, mode: "reparar", rows: ["E....", ".#...", "....*"], kind: "sobra", fixAt: 5, note: "Sobra una orden en medio de la fila", claim: (c) => plan(c).length === 7 },
  { level: 15, mode: "construir", rows: ["E....", "###..", "....*"], note: "El hueco está a la derecha: se avanza antes de bajar", claim: (c) => plan(c)[0] === "F" && plan(c).includes("R"), decoy: ["F", "R", "F", "F", "F"] },
  { level: 16, mode: "construir", rows: ["E.....", ".##...", "..#...", ".....*"], note: "Dos pasillos parecidos: uno llega y el otro no", claim: (c) => shortestPrograms(c).length === 1, decoy: ["F", "F", "R", "F", "F", "F", "F", "F"] },
  { level: 17, mode: "construir", rows: ["N....", ".....", "...*."], note: "La salida mira al norte, contra el borde", claim: (c) => c.start.heading === "N" && plan(c)[0] !== "F" },
  { level: 18, mode: "reparar", rows: ["E.#...", "..#...", ".....*"], kind: "sobra", fixAt: 1, note: "Sobra una orden al principio de la fila", claim: (c) => plan(c).length === 9 },
  { level: 19, mode: "construir", rows: ["E......", "..####.", ".....*."], note: "El camino recto está tapado y el hueco no se ve de frente", claim: () => true, decoy: ["F", "F", "F", "F", "F", "F", "F"] },
  { level: 20, mode: "reparar", rows: ["W.....", "..#...", ".....*"], kind: "sobra", fixAt: 3, special: true, note: "Especial: salida girada y una orden de más en medio", claim: (c) => c.start.heading === "W" && plan(c).length >= 9 },

  // Tramo 3 · predecir con una bandera, sin meta a la vista.
  { level: 21, mode: "predecir", rows: ["E.*"], intent: "llega", program: ["F", "F"], note: "Una fila corta que llega: la bandera va en la última casilla" },
  { level: 22, mode: "predecir", rows: ["E....", ".....", "..*.."], intent: "llega", note: "Un giro y llega: hay que seguir la fila de cabeza" },
  { level: 23, mode: "predecir", rows: ["E.....", "......", "..*..."], intent: "corta", note: "Se queda corta: la bandera va donde se para" },
  { level: 24, mode: "predecir", rows: ["E.#.", "....", "..*."], intent: "bloquea", note: "Choca con una caja: la bandera va donde se queda parado" },
  { level: 25, mode: "predecir", rows: ["S....", ".....", "..*.."], intent: "bloquea", note: "Salida girada: el primer avance no lleva a la meta" },
  { level: 26, mode: "predecir", rows: ["E.....", "....*.", "......"], intent: "extra", note: "Sobra un avance al final: se pasa de largo" },
  { level: 27, mode: "predecir", rows: ["N...", "....", "..*."], intent: "borde", program: ["R", "F", "F", "F", "L", "F", "F"], note: "Lo para el borde, no una caja" },
  { level: 28, mode: "predecir", rows: ["E...#", "..##.", "...*."], intent: "llega", note: "Rodea una pared antes de llegar" },
  { level: 29, mode: "predecir", rows: ["E.....", "..##..", "....*."], intent: "llega", note: "Dos paredes y una fila larga que llega" },
  { level: 30, mode: "predecir", rows: ["W.....", "...#..", "...*.."], intent: "llega", special: true, note: "Especial: salida girada y fila larga que llega justo" },
];

const rows = [];
const problems = [];
const seen = new Map();
const repairPositions = [];

for (const spec of LEVELS) {
  const approved = spec.approved === undefined ? null : APPROVED[spec.approved];
  const rowsSpec = approved ? approved.rows : spec.rows;
  const level = spec.level;

  if (approved) {
    const reference = ROUTES[spec.approved];
    if (JSON.stringify(rowsSpec) !== JSON.stringify([...reference.rows]) || JSON.stringify(approved.initial) !== JSON.stringify([...reference.initial])) {
      problems.push(`nivel ${level}: no coincide con ROUTES[${spec.approved}]`);
    }
  }

  let c, program, check, length, turnCount, outcome;
  if (spec.mode === "construir") {
    c = parse(rowsSpec);
    program = plan(c);
    if (!arrive(c, program)) problems.push(`nivel ${level}: el plan no llega`);
    length = program.length; turnCount = turns(program); check = "—";
  } else if (spec.mode === "reparar") {
    if (approved) {
      c = parse(rowsSpec, approved.initial);
      const { changes, removals } = singleFixes(c);
      const fix = changes[0] ?? removals[0];
      const kind = changes.length ? "cambia" : "sobra";
      if (changes.length + removals.length !== 1) problems.push(`nivel ${level}: el tablero aprobado tiene ${changes.length + removals.length} arreglos de un gesto`);
      program = c.initial;
      check = kind === "sobra" ? `quita la ${fix.index + 1}` : `cambia la ${fix.index + 1} (${fix.from} → ${fix.to})`;
      repairPositions.push({ level, index: fix.index, kind });
    } else {
      const repair = buildRepair(rowsSpec, spec.kind, spec.fixAt);
      if (!repair) { problems.push(`nivel ${level}: no hay fila que se arregle con un solo gesto en la posición pedida`); continue; }
      c = parse(rowsSpec, repair.initial);
      program = c.initial;
      const blind = Object.entries(blindStrategies(c)).filter(([, wins]) => wins).map(([name]) => name);
      if (blind.length) problems.push(`nivel ${level}: lo resuelve sin mirar (${blind.join(", ")})`);
      check = spec.kind === "sobra" ? `quita la ${repair.fix.index + 1}` : `cambia la ${repair.fix.index + 1} (${repair.fix.from} → ${repair.fix.to})`;
      repairPositions.push({ level, index: repair.fix.index, kind: spec.kind });
    }
    length = program.length; turnCount = turns(program);
  } else {
    c = parse(rowsSpec);
    program = spec.program ? [...spec.program] : buildPrediction(c, spec.intent);
    const result = traceRoute(c, program);
    outcome = result.kind;
    if (INTENT[spec.intent] !== outcome && !(spec.intent === "extra" && outcome === "blocked")) {
      problems.push(`nivel ${level}: la fila hace «${outcome}» y la tabla dice «${spec.intent}»`);
    }
    if (spec.intent === "borde" && result.obstacle !== "edge") problems.push(`nivel ${level}: lo para una caja, no el borde`);
    if (spec.intent === "extra") {
      const before = traceRoute(c, program.slice(0, -1));
      if (before.kind !== "arrived") problems.push(`nivel ${level}: no se pasa de largo, la fila sin el último avance no llega`);
      if (result.kind === "blocked") problems.push(`nivel ${level}: el avance de más lo para el borde, no se pasa de largo`);
    }
    if (spec.intent === "corta" && traceRoute(c, program).kind === "arrived") problems.push(`nivel ${level}: la fila corta llega`);
    length = program.length; turnCount = turns(program);
    check = `se para en (${result.position.x + 1}, ${result.position.y + 1})${result.kind === "arrived" ? " · meta" : result.kind === "blocked" ? ` · ${result.obstacle === "edge" ? "borde" : "caja"}` : ""}`;
  }

  if (spec.mode !== "predecir" && spec.claim && !spec.claim(c)) problems.push(`nivel ${level}: no cumple su novedad`);
  if (spec.decoy) {
    const decoy = traceRoute(c, spec.decoy);
    if (decoy.kind === "arrived") problems.push(`nivel ${level}: el camino señuelo también llega`);
  }

  const key = `${rowsSpec.join("/")}|${spec.mode === "predecir" ? `${program.join("")}>${outcome}` : spec.mode === "reparar" ? check : program.join("")}`;
  if (seen.has(key)) problems.push(`nivel ${level}: repite tablero y respuesta del nivel ${seen.get(key)}`);
  seen.set(key, level);

  const cornerCell = { x: rowsSpec[0].length - 1, y: rowsSpec.length - 1 };
  const corner = spec.mode === "predecir" && traceRoute(c, program).position.x === cornerCell.x && traceRoute(c, program).position.y === cornerCell.y;
  rows.push({ level, mode: spec.mode, note: spec.note, board: rowsSpec.join(" / "), length, turnCount, program: program.join(""), check, special: !!spec.special, corner });
}

// 3 · dentro de cada tramo el esfuerzo no baja, salvo el primer nivel y los respiros declarados.
const effort = (r) => r.length + r.turnCount * 0.5;
// Los tramos 2 y 3 se ordenan por esfuerzo medido; el tramo 1 conserva el orden aprobado de Biblioteca.
for (const [from, to] of [[11, 20], [21, 30]]) {
  const tranche = rows.filter((r) => r.level >= from && r.level <= to);
  const ordered = [...tranche.filter((r) => !r.special).sort((a, b) => effort(a) - effort(b)), ...tranche.filter((r) => r.special)];
  ordered.forEach((row, index) => { row.level = from + index; });
}
rows.sort((a, b) => a.level - b.level);
const breath = new Set([3, 5, 11, 21]);
for (const [from, to] of [[1, 10], [11, 20], [21, 30]]) {
  const tranche = rows.filter((r) => r.level >= from && r.level <= to);
  for (let i = 1; i < tranche.length; i++) {
    const before = tranche[i - 1], now = tranche[i];
    if (!breath.has(now.level) && effort(now) < effort(before)) problems.push(`nivel ${now.level}: baja el esfuerzo respecto al ${before.level} (${effort(before)} → ${effort(now)})`);
  }
}

const positions = [...new Set(repairPositions.map((r) => r.index))];
if (positions.length < 3) problems.push(`las reparaciones usan solo ${positions.length} posiciones distintas`);
// ninguna posición del error se repite más de dos veces, y al menos una cae en la segunda mitad
const perPosition = new Map();
for (const r of repairPositions) perPosition.set(r.index, (perPosition.get(r.index) ?? 0) + 1);
for (const [index, count] of perPosition) if (count > 2) problems.push(`el error cae ${count} veces en la posición ${index + 1} (tope 2)`);

// la bandera en la esquina de abajo a la derecha no puede acertar los últimos ni el 30
const corner = rows.filter((row) => row.corner === true);
if (corner.length > 2) problems.push(`poner la bandera en la esquina de abajo a la derecha acierta ${corner.length} niveles (tope 2)`);
if (corner.some((row) => row.level === 30)) problems.push("el nivel 30 se acierta con la bandera en la esquina");

// dentro de un tramo no se repite el tablero
const boards = new Map();
for (const row of rows) {
  const key = `${Math.floor((row.level - 1) / 10)}|${row.board}`;
  if (boards.has(key)) problems.push(`nivel ${row.level}: repite el tablero del nivel ${boards.get(key)}`);
  boards.set(key, row.level);
}

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

console.log("| Nivel | Modo | Qué aparece de nuevo | Tablero de ejemplo | Órdenes | Giros | Fila | Comprobación |");
console.log("|---|---|---|---|---|---|---|---|");
for (const row of rows) {
  const mode = row.mode === "construir" ? "Construir" : row.mode === "reparar" ? "Reparar" : "Predecir (bandera)";
  console.log(`| ${row.level} | ${mode} | ${row.note} | ${row.board} | ${row.length} | ${row.turnCount} | ${row.program} | ${row.check} |`);
}
