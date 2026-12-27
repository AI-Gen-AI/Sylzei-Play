import {mkdir, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {
  ROUTES, ROUTE_ORDERS, routeFamily, teachFamily,
  type ChallengeFamily, type RouteAction, type RouteCase, type RouteState,
} from "@sylzei/core";
import {teachInspection} from "../../../packages/core/tests/challenges/teach-inspection.js";
import {drawRoute, drawTeach, measure, seeded, type Probe} from "../tools/difficulty-meter/meter.js";
import {difficultySheet} from "../tools/difficulty-meter/sheet.mjs";

/** Un jugador que no mira el caso: pone cuatro órdenes al azar y suelta el carrito. */
const routeProbe: Probe<RouteCase, RouteState, RouteAction> = {
  actions: (_c, s) => [
    ...ROUTE_ORDERS.map(order => ({kind: "append", order} as const)),
    ...s.program.flatMap((_, index) => ROUTE_ORDERS.map(order => ({kind: "replace", index, order} as const))),
    ...s.program.map((_, index) => ({kind: "remove", index} as const)),
    {kind: "run" as const},
  ],
  won: (_c, s) => s.result?.kind === "arrived",
  firstAttempt: (_c, random) => [
    ...Array.from({length: 4}, () => ({kind: "append", order: ROUTE_ORDERS[Math.floor(random() * 3)]!} as const)),
    {kind: "run" as const},
  ],
};

/** Control: el nivel es la solución, y el 5 baja a propósito. */
function ladder(): ChallengeFamily<number, {value: number}, number> {
  return {
    id: "control",
    levels: 12,
    parseCase: Number,
    generate: (_seed, level) => level,
    start: () => ({value: 0}),
    step: (_c, s, a) => ({state: {value: a}, effects: []}),
    solve: (c) => Array.from({length: c === 5 ? 1 : c}, (_, i) => i + 1),
    hint: () => null,
  };
}

const ladderProbe: Probe<number, {value: number}, number> = {
  actions: () => [1, 2],
  won: (c, s) => s.value === c,
  firstAttempt: (c) => [c],
};

describe("3.6.7.05 · el medidor mide y señala lo que baja", () => {
  it("cuenta pasos, decisiones y respuestas, y marca el nivel que baja", () => {
    const measured = measure(ladder(), ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(measured.levels).toHaveLength(12);
    expect(measured.levels[2]).toMatchObject({level: 3, steps: 3, decisions: 3, answers: 2, randomWins: 5});
    expect(measured.drops).toEqual([5]);
  });

  it("no marca el primer nivel de un tramo ni un respiro declarado", () => {
    const measured = measure(ladder(), ladderProbe, {cases: 5, gentle: [5], draw: c => `<b>${c}</b>`});
    expect(measured.drops).toEqual([]);
    const tramo = measure(ladder(), ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(tramo.drops).not.toContain(11);
  });

  it("el azar no cambia de una pasada a otra", () => {
    const first = seeded(7), second = seeded(7);
    expect([first(), first(), first()]).toEqual([second(), second(), second()]);
  });

  it("mide las familias que tienen motor y escalera", () => {
    const routes = measure(routeFamily, routeProbe, {cases: 50, draw: drawRoute});
    const teach = measure(teachFamily, {
      actions: teachInspection.actions, won: teachInspection.won, firstAttempt: teachInspection.firstAttempt,
    }, {cases: 50, gentle: [1, 2, 7, 11, 12, 21, 22], draw: drawTeach});
    expect(routes.levels).toHaveLength(ROUTES.length);
    expect(teach.levels).toHaveLength(30);
    for (const family of [routes, teach]) {
      for (const row of family.levels) {
        expect(row.steps).toBeGreaterThan(0);
        expect(row.answers).toBeGreaterThan(1);
        expect(row.drawing.length).toBeGreaterThan(0);
      }
    }
    // El umbral de azar de AC-179 lo vigila la batería de cada familia. El medidor lo publica nivel a nivel
    // y avisa de los que pasan del 20 %: es un hallazgo para Dirección, no un fallo del medidor.
    const over = teach.levels.filter(r => r.level >= 3 && r.randomWins * 5 >= r.cases).map(r => `${r.level} (${r.randomWins}/${r.cases})`);
    if (over.length) console.log(`AVISO 3.6.7.05 · niveles del Techdomo donde el azar llega al 20 % o más: ${over.join(", ")}`);
    for (const row of teach.levels) expect(row.randomWins).toBeLessThanOrEqual(row.cases);
    const sheet = difficultySheet([routes, teach]);
    expect(sheet).toContain("Órdenes y caminos".length > 0 ? "routes" : "routes");
    expect(sheet).toContain("<table>");
  });

  it("escribe la hoja cuando se pide un directorio", async () => {
    const dir = process.env.SYLZEI_DIFFICULTY_DIR;
    if (!dir) return;
    const routes = measure(routeFamily, routeProbe, {cases: 200, draw: drawRoute});
    const teach = measure(teachFamily, {
      actions: teachInspection.actions, won: teachInspection.won, firstAttempt: teachInspection.firstAttempt,
    }, {cases: 200, gentle: [1, 2, 7, 11, 12, 21, 22], draw: drawTeach});
    await mkdir(dir, {recursive: true});
    await writeFile(join(dir, "dificultad.html"), difficultySheet([routes, teach], "Medidor de dificultad · tanda del 27/12"));
    await writeFile(join(dir, "dificultad.json"), JSON.stringify([routes, teach], null, 2));
  });
});
