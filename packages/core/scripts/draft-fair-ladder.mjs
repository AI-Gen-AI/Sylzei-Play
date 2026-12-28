// Borrador de la tabla de 30 niveles de «Experimento justo», comprobado con el comparador aceptado.
// Uso desde la raíz, con @sylzei/core compilado: node packages/core/scripts/draft-fair-ladder.mjs
import { readFileSync } from "node:fs";

const root = new URL("../../../", import.meta.url);
const source = readFileSync(new URL("packages/core/src/challenges/fair-experiment/compare-conditions.ts", root), "utf8");
if (!source.includes("export function compareConditions")) throw new Error("no encuentro el comparador");
const { compareConditions } = await import(new URL("packages/core/dist/src/challenges/fair-experiment/compare-conditions.js", root));

// Palancas y valores. Cuáles influyen es la decisión que se pide a G2; aquí solo sirve para comprobar la coherencia.
const CONDITIONS = [
  { id: "agua", options: ["poco", "mucho"] },
  { id: "luz", options: ["sombra", "sol"] },
  { id: "maceta", options: ["roja", "azul"] },
  { id: "sitio", options: ["ventana", "estante"] },
];
const INFLUENTIAL = ["agua", "luz"];
const PUSH = { agua: { poco: "A", mucho: "B" }, luz: { sombra: "A", sol: "B" } };
const BASE = { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" };
const swap = (id) => ({ ...BASE, [id]: CONDITIONS.find((c) => c.id === id).options[1] });
const both = (a, b) => ({ a, b });

/** Qué se puede concluir del par: cómo crecerán y a qué se puede atribuir. Sin magnitudes, dos causas opuestas no se resuelven. */
function answer({ a, b }) {
  const pushes = new Set(), causes = [];
  for (const id of INFLUENTIAL) {
    if (a[id] === b[id]) continue;
    causes.push(id);
    pushes.add(PUSH[id][b[id]] === "B" ? "B" : "A");
  }
  const growth = pushes.size === 0 ? "iguales" : pushes.size === 1 ? [...pushes][0] : "no se sabe";
  const attribution = causes.length === 0 ? "nada" : causes.length === 1 ? causes[0] : "no se sabe";
  return { growth, attribution };
}

const LEVELS = [
  // Tramo 1 · cambiar una sola cosa. Solo agua y luz.
  { level: 1, mode: "construir", available: ["agua"], ask: "Que solo cambie el agua", b: swap("agua"), kind: "one-difference", changed: ["agua"], growth: "B", attribution: "agua" },
  { level: 2, mode: "construir", available: ["agua", "luz"], ask: "Que solo cambie la luz", b: swap("luz"), kind: "one-difference", changed: ["luz"], growth: "B", attribution: "luz" },
  { level: 3, mode: "construir", available: ["agua"], ask: "Que las dos macetas sean iguales", b: { ...BASE }, start: both(BASE, swap("agua")), kind: "unchanged", changed: [], growth: "iguales", attribution: "nada", breath: true },
  { level: 4, mode: "construir", available: ["agua", "luz"], ask: "Que solo cambie el agua y crezca más la A", a: { ...BASE, agua: "mucho" }, b: { ...BASE }, kind: "one-difference", changed: ["agua"], growth: "A", attribution: "agua" },
  { level: 5, mode: "construir", available: ["agua", "luz"], ask: "Que solo cambie la luz y crezca más la A", a: { ...BASE, luz: "sol" }, b: { ...BASE }, kind: "one-difference", changed: ["luz"], growth: "A", attribution: "luz" },
  { level: 6, mode: "construir", available: ["agua", "luz"], ask: "Que las dos macetas sean iguales", a: { ...BASE, agua: "mucho" }, b: { ...BASE, agua: "mucho" }, start: both({ ...BASE, agua: "mucho" }, { ...BASE }), kind: "unchanged", changed: [], growth: "iguales", attribution: "nada" },
  { level: 7, mode: "construir", available: ["agua", "luz"], ask: "Que no se pueda saber si fue el agua o la luz", b: { ...swap("agua"), luz: "sol" }, kind: "confounded", changed: ["agua", "luz"], growth: "B", attribution: "no se sabe" },
  { level: 8, mode: "construir", available: ["agua", "luz"], ask: "Que no se pueda saber cuál crecerá más", a: { ...BASE, agua: "mucho" }, b: { ...BASE, luz: "sol" }, kind: "confounded", changed: ["agua", "luz"], growth: "no se sabe", attribution: "no se sabe" },
  { level: 9, mode: "construir", available: ["agua", "luz"], ask: "Que no se pueda saber cuál crecerá más, con la A al sol", a: { ...BASE, luz: "sol" }, b: { ...BASE, agua: "mucho" }, kind: "confounded", changed: ["agua", "luz"], growth: "no se sabe", attribution: "no se sabe" },
  { level: 10, mode: "construir", available: ["agua", "luz"], ask: "Que crezca más la A y no se sepa por cuál", a: { ...BASE, agua: "mucho", luz: "sol" }, b: { ...BASE }, kind: "confounded", changed: ["agua", "luz"], growth: "A", attribution: "no se sabe", special: true },

  // Tramo 2 · condiciones que no influyen.
  { level: 11, mode: "construir", available: ["agua", "luz", "maceta"], ask: "Cambia solo la maceta y mira qué pasa", b: swap("maceta"), kind: "one-difference", changed: ["maceta"], growth: "iguales", attribution: "nada" },
  { level: 12, mode: "construir", available: ["agua", "luz", "maceta"], ask: "Que se sepa que fue la luz, con la maceta distinta", a: { ...BASE, sitio: "estante" }, b: { ...BASE, sitio: "estante", luz: "sol", maceta: "azul" }, kind: "confounded", changed: ["luz", "maceta"], growth: "B", attribution: "luz" },
  { level: 13, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Que crezca más la A y se sepa que fue el agua", a: { ...BASE, agua: "mucho", sitio: "estante" }, b: { ...BASE, sitio: "estante" }, kind: "one-difference", changed: ["agua"], growth: "A", attribution: "agua" },
  { level: 14, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Que crezcan igual aunque cambies algo", b: swap("sitio"), kind: "one-difference", changed: ["sitio"], growth: "iguales", attribution: "nada" },
  { level: 15, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Que crezca más la A aunque cambies también la maceta", a: { ...BASE, agua: "mucho", maceta: "azul" }, b: { ...BASE }, kind: "confounded", changed: ["agua", "maceta"], growth: "A", attribution: "agua" },
  { level: 16, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Cambia dos cosas que no influyan", b: { ...swap("maceta"), sitio: "estante" }, kind: "confounded", changed: ["maceta", "sitio"], growth: "iguales", attribution: "nada" },
  { level: 17, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Que crezca más la B y no se sepa si fue el agua o la luz", a: { ...BASE, sitio: "estante" }, b: { ...BASE, sitio: "estante", agua: "mucho", luz: "sol" }, kind: "confounded", changed: ["agua", "luz"], growth: "B", attribution: "no se sabe" },
  { level: 18, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Que no se pueda saber cuál crecerá más", a: { ...BASE, agua: "mucho", maceta: "azul" }, b: { ...BASE, maceta: "azul", luz: "sol" }, kind: "confounded", changed: ["agua", "luz"], growth: "no se sabe", attribution: "no se sabe" },
  { level: 19, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Que no se pueda saber cuál crecerá más, con tres cosas cambiadas", a: { ...BASE, agua: "mucho" }, b: { ...BASE, luz: "sol", maceta: "azul" }, kind: "confounded", changed: ["agua", "luz", "maceta"], growth: "no se sabe", attribution: "no se sabe" },
  { level: 20, mode: "construir", available: ["agua", "luz", "maceta", "sitio"], ask: "Especial: que crezca más la A y se sepa que fue la luz", a: { ...BASE, agua: "mucho", luz: "sol" }, b: { ...BASE, agua: "mucho" }, kind: "one-difference", changed: ["luz"], growth: "A", attribution: "luz", special: true },

  // Tramo 3 · predecir antes de mirar. Se pueden repetir macetas del tramo 1 y 2, nunca con la misma ganadora.
  { level: 21, mode: "predecir", pair: both({ ...BASE, agua: "mucho", maceta: "azul" }, { ...BASE, maceta: "azul" }), ask: "¿Cuál crecerá más?", kind: "one-difference", changed: ["agua"], growth: "A", attribution: "agua" },
  { level: 22, mode: "predecir", pair: both({ ...BASE, maceta: "azul" }, { ...BASE, maceta: "azul", luz: "sol" }), ask: "¿Cuál crecerá más?", kind: "one-difference", changed: ["luz"], growth: "B", attribution: "luz" },
  { level: 23, mode: "predecir", pair: both({ ...BASE, sitio: "estante" }, { ...BASE, sitio: "estante", luz: "sol" }), ask: "¿Cuál crecerá más y por qué?", kind: "one-difference", changed: ["luz"], growth: "B", attribution: "luz" },
  { level: 24, mode: "predecir", pair: both({ ...BASE, sitio: "estante" }, { ...BASE, sitio: "estante", maceta: "azul" }), ask: "¿Cuál crecerá más y por qué?", kind: "one-difference", changed: ["maceta"], growth: "iguales", attribution: "nada" },
  { level: 25, mode: "predecir", pair: both({ ...BASE, maceta: "azul" }, { ...BASE }), ask: "¿Cuál crecerá más y por qué?", kind: "one-difference", changed: ["maceta"], growth: "iguales", attribution: "nada" },
  { level: 26, mode: "predecir", pair: both({ ...BASE, agua: "mucho" }, { ...BASE, sitio: "estante" }), ask: "¿Cuál crecerá más y por qué?", kind: "confounded", changed: ["agua", "sitio"], growth: "A", attribution: "agua" },
  { level: 27, mode: "predecir", pair: both({ ...BASE, sitio: "estante", maceta: "azul" }, { ...BASE, maceta: "azul", luz: "sol" }), ask: "¿Cuál crecerá más y por qué?", kind: "confounded", changed: ["luz", "sitio"], growth: "B", attribution: "luz" },
  { level: 28, mode: "predecir", pair: both({ ...BASE, agua: "mucho", luz: "sol", maceta: "azul" }, { ...BASE, maceta: "azul" }), ask: "¿Cuál crecerá más y por qué?", kind: "confounded", changed: ["agua", "luz"], growth: "A", attribution: "no se sabe" },
  { level: 29, mode: "predecir", pair: both({ ...BASE, agua: "mucho", sitio: "estante" }, { ...BASE, sitio: "estante", luz: "sol" }), ask: "¿Cuál crecerá más?", kind: "confounded", changed: ["agua", "luz"], growth: "no se sabe", attribution: "no se sabe" },
  { level: 30, mode: "predecir", pair: both({ ...BASE, agua: "mucho", maceta: "azul", sitio: "estante" }, { ...BASE, maceta: "azul", sitio: "estante", luz: "sol" }), ask: "¿Cuál crecerá más y por qué?", kind: "confounded", changed: ["agua", "luz"], growth: "no se sabe", attribution: "no se sabe", special: true },
];


const NOVELTY = {
  4: (c) => c.growth === "A",
  5: (c) => c.growth === "A",
  11: (c) => c.changed.every((id) => !INFLUENTIAL.includes(id)),
  14: (c) => c.changed.every((id) => !INFLUENTIAL.includes(id)) && c.growth === "iguales",
  15: (c) => c.growth === "A" && c.attribution === "agua",
  16: (c) => c.changed.length === 2 && c.changed.every((id) => !INFLUENTIAL.includes(id)),
  19: (c) => c.changed.length === 3,
  24: (c) => c.growth === "iguales" && c.changed.every((id) => !INFLUENTIAL.includes(id)),
  28: (c) => c.growth === "A" && c.attribution === "no se sabe",
  30: (c) => c.growth === "no se sabe" && c.attribution === "no se sabe",
};

const rows = [];
const problems = [];
const construction = [];
for (const spec of LEVELS) {
  const settings = spec.mode === "construir" ? { a: spec.a ?? BASE, b: spec.b } : spec.pair;
  let result;
  try {
    result = compareConditions(CONDITIONS, settings.a, settings.b);
  } catch (error) {
    problems.push(`nivel ${spec.level}: el comparador rechaza el par (${error.message})`);
    continue;
  }
  const changed = [...result.changed];
  if (result.kind !== spec.kind) problems.push(`nivel ${spec.level}: se esperaba ${spec.kind} y da ${result.kind}`);
  if (changed.join(",") !== spec.changed.join(",")) problems.push(`nivel ${spec.level}: cambia [${changed}] y se esperaba [${spec.changed}]`);
  const said = answer(settings);
  if (said.growth !== spec.growth) problems.push(`nivel ${spec.level}: el crecimiento sería «${said.growth}» y se esperaba «${spec.growth}»`);
  if (said.attribution !== spec.attribution) problems.push(`nivel ${spec.level}: la atribución sería «${said.attribution}» y se esperaba «${spec.attribution}»`);
  const describe = (s) => CONDITIONS.map((c) => `${c.id}=${s[c.id]}`).join(" ");
  const novelty = NOVELTY[spec.level];
  if (novelty && !novelty({ kind: result.kind, changed, growth: said.growth, attribution: said.attribution })) {
    problems.push(`nivel ${spec.level}: no cumple la novedad que declara su fila`);
  }
  if (spec.mode === "construir") construction.push({ level: spec.level, a: settings.a, kind: result.kind, changed });
  const growthText = spec.growth === "iguales" ? "crecen igual" : spec.growth === "no se sabe" ? "no se puede saber cuál" : `crece más la ${spec.growth}`;
  const attributionText = spec.attribution === "nada" ? "no hay diferencia que explicar" : spec.attribution === "no se sabe" ? "no se sabe por cuál" : `se sabe que fue ${spec.attribution}`;
  const opening = spec.mode === "construir" ? (spec.start ?? both(BASE, BASE)) : null;
  rows.push([
    spec.level,
    spec.mode === "construir" ? "Construir" : "Predecir",
    spec.ask,
    spec.mode === "construir" ? spec.available.join(", ") : "—",
    opening ? `${describe(opening.a)} / ${describe(opening.b)}` : "—",
    describe(settings.a),
    describe(settings.b),
    changed.length ? changed.join(" + ") : "nada",
    `${growthText}; ${attributionText}`,
  ]);
}

// Estado inicial, niveles repetidos, macetas reutilizadas y esfuerzo.
const settingsOf = (spec) => (spec.mode === "construir" ? { a: spec.a ?? BASE, b: spec.b } : spec.pair);
const describeCfg = (s) => CONDITIONS.map((c) => `${c.id}=${s[c.id]}`).join(" ");
const keyOf = (pair, growth, attribution) => `${describeCfg(pair.a)}|${describeCfg(pair.b)}|${growth}|${attribution}`;

const seenCases = new Map();
const constructions = [];
for (const spec of LEVELS) {
  const pair = settingsOf(spec);
  if (spec.mode === "construir") {
    const opening = spec.start ?? both(BASE, BASE);
    if (keyOf(opening, spec.growth, spec.attribution) === keyOf(pair, spec.growth, spec.attribution)) {
      problems.push(`nivel ${spec.level}: el nivel ya está resuelto al abrirlo`);
    }
    constructions.push({ level: spec.level, pair, growth: spec.growth, attribution: spec.attribution, changed: spec.changed, kind: spec.kind, available: spec.available });
  }
  const key = keyOf(pair, spec.growth, spec.attribution);
  if (spec.mode === "construir") {
    if (seenCases.has(key)) problems.push(`nivel ${spec.level}: repite las macetas y la conclusión del nivel ${seenCases.get(key)}`);
    seenCases.set(key, spec.level);
  }
}

// En predecir se pueden repetir las macetas de construir, pero no con la misma ganadora.
for (const spec of LEVELS.filter((l) => l.mode === "predecir")) {
  const pair = settingsOf(spec);
  for (const other of constructions) {
    if (describeCfg(pair.a) === describeCfg(other.pair.a) && describeCfg(pair.b) === describeCfg(other.pair.b) && spec.growth === other.growth) {
      problems.push(`nivel ${spec.level}: repite las macetas del nivel ${other.level} con la misma ganadora`);
    }
  }
}

// El esfuerzo no baja dentro de un tramo, salvo el primer nivel y los respiros declarados.
const effort = (spec) =>
  (spec.mode === "construir" ? spec.available.length : 4) +
  spec.changed.length +
  (spec.attribution === "no se sabe" ? 1 : 0) +
  (spec.growth === "no se sabe" ? 1 : 0) +
  (spec.kind === "unchanged" ? 1 : 0);
for (const [from, to] of [[1, 10], [11, 20], [21, 30]]) {
  const tranche = LEVELS.filter((l) => l.level >= from && l.level <= to);
  for (let i = 1; i < tranche.length; i++) {
    const now = tranche[i], before = tranche[i - 1];
    if (now.breath || now.special) continue;
    if (effort(now) < effort(before)) problems.push(`nivel ${now.level}: baja el esfuerzo respecto al ${before.level} (${effort(before)} → ${effort(now)})`);
  }
}

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

// Estrategias ciegas de palanca y de respuesta, con la regla de Dirección del 27/12:
// por tramo, entre niveles con las mismas k opciones, ninguna opción fija acierta más de ⌈n/k⌉ ni tres seguidos.
const K = 4;
const blind = {};
for (const id of CONDITIONS.map((c) => c.id)) blind[`cambiar solo ${id}`] = [];
blind["no cambiar nada"] = [];
for (const item of construction) {
  const same = compareConditions(CONDITIONS, item.a, item.a);
  if (same.kind === item.kind && [...same.changed].join() === item.changed.join()) blind["no cambiar nada"].push(item.level);
  for (const id of CONDITIONS.map((c) => c.id)) {
    const one = compareConditions(CONDITIONS, item.a, { ...item.a, [id]: CONDITIONS.find((c) => c.id === id).options.find((o) => o !== item.a[id]) });
    if (one.kind === item.kind && [...one.changed].join() === item.changed.join()) blind[`cambiar solo ${id}`].push(item.level);
  }
}
const inTranche = (level, from, to) => level >= from && level <= to;
for (const [from, to] of [[1, 10], [11, 20], [21, 30]]) {
  const levels = construction.filter((c) => inTranche(c.level, from, to)).map((c) => c.level);
  const limit = Math.ceil(levels.length / K);
  for (const [name, wins] of Object.entries(blind)) {
    const here = wins.filter((level) => inTranche(level, from, to));
    if (here.length > limit) problems.push(`tramo ${from}-${to}: «${name}» gana ${here.length} de ${levels.length} (tope ${limit})`);
    for (let i = 2; i < here.length; i++) if (here[i] === here[i - 1] + 1 && here[i - 1] === here[i - 2] + 1) problems.push(`tramo ${from}-${to}: «${name}» gana tres niveles seguidos`);
  }
  const answers = rows.filter((r) => inTranche(r[0], from, to)).map((r) => r[8].split(";")[0].trim());
  const answerLimit = Math.ceil(answers.length / K);
  const counts = answers.reduce((map, a) => map.set(a, (map.get(a) ?? 0) + 1), new Map());
  for (const [answer, wins] of counts) if (wins > answerLimit) problems.push(`tramo ${from}-${to}: «${answer}» acierta ${wins} de ${answers.length} (tope ${answerLimit})`);
  for (let i = 2; i < answers.length; i++) if (answers[i] === answers[i - 1] && answers[i] === answers[i - 2]) problems.push(`tramo ${from}-${to}: «${answers[i]}» sale tres veces seguidas`);
}

if (problems.length) { console.error(problems.join("\n")); process.exit(1); }

console.log("| Nivel | Modo | Lo que se pide | Palancas | Al abrir (A / B) | Maceta A | Maceta B | Cambia | Lo que se puede concluir |");
console.log("|---|---|---|---|---|---|---|---|---|");
for (const row of rows) console.log(`| ${row.join(" | ")} |`);
console.error("Ciegas:", Object.entries(blind).map(([k, v]) => `${k}=${v.length}/20`).join(", "));
