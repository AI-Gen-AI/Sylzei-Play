import {mkdir, writeFile} from "node:fs/promises";
import {join} from "node:path";
import {describe, expect, it} from "vitest";
import {
  CLAIMS, FAIR_CONDITIONS, ROUTES, ROUTE_ORDERS, createSongLadder, fairExperimentFamily, routeFamily, teachFamily,
  type ChallengeFamily, type FairAction, type FairCase, type FairState, type LadderAction, type LadderCase, type LadderState,
  type RouteAction, type RouteCase, type RouteState,
} from "@sylzei/core";
import {teachInspection} from "../../../packages/core/tests/challenges/teach-inspection.js";
import {ideaInspection} from "../../../packages/core/tests/challenges/idea-inspection.js";
import {songInspection} from "../../../packages/core/tests/challenges/song-inspection.js";
import {TORRE_SONGS} from "../src/content/torre/canciones.js";
import {drawFair, drawIdeas, drawRoute, drawSong, drawTeach, drawTeachPiece, measure, routeGestures, seeded, type Probe} from "../tools/difficulty-meter/meter.js";
import {difficultySheet} from "../tools/difficulty-meter/sheet.mjs";

/** Un jugador que no mira el caso: pone cuatro órdenes al azar y suelta el carrito. */
const routeProbe: Probe<RouteCase, RouteState, RouteAction> = {
  actions: (c, s) => c.mode === "predict"
    ? [
      ...c.rows.flatMap((row, y) => [...row].flatMap((cell, x) => cell === "#" ? [] : [{kind: "flag" as const, point: {x, y}}])),
      {kind: "run" as const},
    ]
    : [
      ...ROUTE_ORDERS.map(order => ({kind: "append", order} as const)),
      ...s.program.flatMap((_, index) => ROUTE_ORDERS.map(order => ({kind: "replace", index, order} as const))),
      ...s.program.map((_, index) => ({kind: "remove", index} as const)),
      {kind: "run" as const},
    ],
  // En predecir se gana poniendo la bandera donde el carrito se para, no llegando a la meta.
  won: (c, s) => c.mode === "predict"
    ? !!s.result && !!s.flag && s.flag.x === s.result.position.x && s.flag.y === s.result.position.y
    : s.result?.kind === "arrived",
  firstAttempt: (c, random) => c.mode === "predict"
    ? [{kind: "run" as const}]
    : [
      ...Array.from({length: 4}, () => ({kind: "append", order: ROUTE_ORDERS[Math.floor(random() * 3)]!} as const)),
      {kind: "run" as const},
    ],
  gestures: routeGestures,
  hintStep: (c, s) => routeFamily.step(c, s, {kind: "hint"}).state,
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

const songs = createSongLadder(TORRE_SONGS.map(song => song.song));
const songProbe: Probe<LadderCase, LadderState, LadderAction> = {
  actions: (c, s) => ("cards" in c ? ideaInspection : songInspection).actions(c as never, s as never) as readonly LadderAction[],
  won: (c, s) => ("cards" in c ? ideaInspection : songInspection).won(c as never, s as never),
  firstAttempt: (c, random) => ("cards" in c ? ideaInspection : songInspection).firstAttempt(c as never, random) as readonly LadderAction[],
};

const drawLadder = (c: unknown) => ("cards" in (c as object) ? drawIdeas(c as never) : drawSong(c as never));

/** El Experimento justo: montar el par que cumple la ronda o responder lo que se defiende. */
const fairProbe: Probe<FairCase, FairState, FairAction> = {
  actions: (c) => c.predict
    ? [...CLAIMS.map(claim => ({kind: "claim", claim} as const)), {kind: "run" as const}]
    : [
        ...c.available.flatMap(id => FAIR_CONDITIONS.find(x => x.id === id)!.options.flatMap(value => [
          {kind: "set", pot: "a", id, value} as const,
          {kind: "set", pot: "b", id, value} as const,
        ])),
        {kind: "run" as const},
      ],
  won: (_c, s) => s.done,
  firstAttempt: (c, random) => c.predict
    ? [{kind: "claim", claim: CLAIMS[Math.floor(random() * CLAIMS.length)]!} as const, {kind: "run" as const}]
    : [{kind: "run" as const}],
};

describe("3.6.7.05 · el medidor mide y señala lo que baja", () => {
  it("cuenta gestos y alternativas, y marca el nivel que baja", () => {
    const measured = measure(ladder(), ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(measured.levels).toHaveLength(12);
    expect(measured.levels[2]).toMatchObject({level: 3, steps: 3, repairs: 0, decisions: 3, answers: 2, randomWins: 5});
    expect(measured.drops).toEqual([5]);
    expect(measured.lucky).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  });

  it("no marca el primer nivel de un tramo ni un respiro declarado", () => {
    expect(measure(ladder(), ladderProbe, {cases: 5, gentle: [5], draw: c => `<b>${c}</b>`}).drops).toEqual([]);
    expect(measure(ladder(), ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`}).drops).not.toContain(11);
  });

  it("reparar una orden es un gesto, no vaciar la fila", () => {
    // El nivel 3 de Órdenes trae una fila puesta: se arregla cambiando una orden.
    const repaired = ROUTES[2]!;
    expect(routeGestures(repaired)).toEqual({gestures: 1, repairs: 1});
    // Y sin fila puesta, los gestos son las órdenes que se ponen.
    expect(routeGestures(ROUTES[0]!)).toEqual({gestures: 3, repairs: 0});
  });

  it("el azar no cambia de una pasada a otra", () => {
    const first = seeded(7), second = seeded(7);
    expect([first(), first(), first()]).toEqual([second(), second(), second()]);
  });

  it("dibuja las piezas del Techdomo como son, no todas iguales", () => {
    const round = drawTeachPiece({shape: 0, color: 0, hole: 0, size: 0, mark: 0});
    const square = drawTeachPiece({shape: 1, color: 1, hole: 1, size: 1, mark: 1});
    const triangle = drawTeachPiece({shape: 2, color: 2, hole: 0, size: 0, mark: 0});
    expect(new Set([round, square, triangle]).size).toBe(3);
    expect(round).toContain("#2f66d6");
    expect(square).toContain("#e89422");
    expect(triangle).toContain("#f49ac4");
    expect(square).toContain("<rect");
    expect(triangle).toContain("<polygon");
    expect(round).not.toContain("<polygon");
  });

  it("AC-191: comprobar sin haber tocado nada nunca gana, y el medidor lo señala", () => {
    // Control: un motor que da el nivel por resuelto al empezar se caza en el nivel 7.
    const tragon: ChallengeFamily<number, {value: number}, number> = {...ladder(), id: "control-sin-tocar", start: () => ({value: 7})};
    const measured = measure(tragon, ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(measured.withoutTouching).toEqual([7]);
    expect(measured.levels[6]).toMatchObject({level: 7, emptyWins: 5});
    expect(measured.levels[6]!.emptyWins).toBe(measured.levels[6]!.cases);
    // Y el Experimento justo v2 no se gana sin tocar en ningún nivel.
    const fair = measure(fairExperimentFamily, fairProbe, {cases: 8, draw: drawFair});
    expect(fair.withoutTouching).toEqual([]);
    for (const row of fair.levels) expect(row.emptyWins).toBe(0);
  });

  it("mide las familias que tienen motor y escalera", () => {
    const routes = measure(routeFamily, routeProbe, {cases: 50, gentle: [3, 5], draw: drawRoute});
    const teach = measure(teachFamily, {
      actions: teachInspection.actions, won: teachInspection.won, firstAttempt: teachInspection.firstAttempt,
    }, {cases: 50, gentle: [1, 2, 7, 11, 12, 21, 22], draw: drawTeach});
    const songsMeasure = measure(songs, songProbe, {cases: 50, gentle: [1, 2, 11, 12, 14, 21, 22], draw: drawLadder});
    const fair = measure(fairExperimentFamily, fairProbe, {cases: 8, draw: drawFair});
    expect(fair.levels).toHaveLength(30);
    expect(fair.withoutTouching).toEqual([]);
    expect(routes.levels).toHaveLength(ROUTES.length);
    expect(teach.levels).toHaveLength(30);
    expect(songsMeasure.levels).toHaveLength(30);
    for (const family of [routes, teach, songsMeasure]) {
      for (const row of family.levels) {
        expect(row.steps).toBeGreaterThan(0);
        expect(row.answers).toBeGreaterThan(1);
        expect(row.drawing.length).toBeGreaterThan(0);
        expect(row.randomWins).toBeLessThanOrEqual(row.cases);
      }
    }
    // Los dos respiros declarados de Órdenes no son una bajada: son un gesto nuevo. (El medidor
    // ahora ve los 30 niveles y señala sus propias bajadas; aquí solo se comprueba lo declarado.)
    expect(routes.drops).not.toContain(3);
    expect(routes.drops).not.toContain(5);
    expect(routes.levels[2]).toMatchObject({level: 3, steps: 1, repairs: 1});
    const sheet = difficultySheet([routes, teach, songsMeasure, fair], undefined, [
      "Órdenes: en los niveles 7 a 20 las filas se miran hasta dos órdenes más que la solución corta, sin pasar del tope de 50.000 estados (decisión del 29/12).",
    ]);
    expect(sheet).toContain("<table>");
    expect(sheet).toContain("Comprobar sin tocar");
    expect(sheet).toContain("fair-experiment");
    expect(sheet).toContain("fácil a propósito");
    expect(sheet).toContain("hasta dos órdenes más que la solución corta");
    expect(sheet).toContain("de reparar");
  });

  it("AC-193: señala la pista que toca de más y la que calla con trabajo por delante", () => {
    // Control: una pista que habla siempre, incluso con el nivel ya resuelto.
    const charlatana: ChallengeFamily<number, {value: number}, number> = {
      ...ladder(), id: "control-pista-de-mas", hint: () => ({level: 1, target: "lo que sea"}),
    };
    const habladora = measure(charlatana, ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(habladora.hintsOver).toEqual(Array.from({length: 12}, (_, i) => i + 1));
    expect(habladora.levels[2]).toMatchObject({level: 3, hintGestures: 3, hintExtra: 1, hintSilent: 0});

    // Control: una pista que nunca habla teniendo trabajo por delante.
    const muda = measure(ladder(), ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(muda.hintsSilent).toEqual(Array.from({length: 12}, (_, i) => i + 1));
    expect(muda.levels[2]).toMatchObject({level: 3, hintGestures: 0, hintSilent: 3});

    // Las familias de verdad traen las dos listas, aunque estén vacías.
    const routes = measure(routeFamily, routeProbe, {cases: 20, gentle: [3, 5], draw: drawRoute});
    expect(Array.isArray(routes.hintsOver)).toBe(true);
    expect(Array.isArray(routes.hintsSilent)).toBe(true);
    expect(Array.isArray(routes.twins)).toBe(true);
  });

  it("Órdenes responde la pista con o sin el paso de pedirla, y el medidor no la marca muda", () => {
    // La familia contesta ya con el nivel 1 mientras no se haya ganado (decisión provisional del 28/12),
    // así que ni pidiéndola ni sin pedirla hay niveles mudos: el paso de pista sigue ahí para las
    // familias que sí lo necesitan.
    const sinPedir = measure(routeFamily, {...routeProbe, hintStep: undefined}, {cases: 20, gentle: [3, 5], draw: drawRoute});
    expect(sinPedir.hintsSilent).toEqual([]);
    for (const row of sinPedir.levels) expect(row.hintGestures).toBeGreaterThan(0);
    const pidiendo = measure(routeFamily, routeProbe, {cases: 20, gentle: [3, 5], draw: drawRoute});
    expect(pidiendo.hintsSilent).toEqual([]);
    for (const row of pidiendo.levels) expect(row.hintGestures).toBeGreaterThan(0);
  });

  it("el umbral del azar es el que enseña la hoja", () => {
    // Un motor de mentira donde gana quien no mira exactamente 21 de cada 100 casos.
    const acierta = (gana: number): ChallengeFamily<number, {value: number}, number> => ({
      ...ladder(),
      id: `control-azar-${gana}`,
      generate: (seed) => (seed < gana ? 1 : 0),
      start: () => ({value: 0}),
      solve: () => [1],
    });
    const sondeo = {...ladderProbe, firstAttempt: () => [1] as const};
    const veintiuno = measure(acierta(21), sondeo, {cases: 100, draw: c => `<b>${c}</b>`});
    const diecinueve = measure(acierta(19), sondeo, {cases: 100, draw: c => `<b>${c}</b>`});
    expect(veintiuno.levels[2]!.randomWins).toBe(21);
    expect(Math.round(veintiuno.levels[2]!.randomWins * 100 / veintiuno.levels[2]!.cases)).toBe(21);
    // La hoja pinta 21 % y el nivel va marcado; con 19 % no.
    expect(veintiuno.lucky).toContain(3);
    expect(diecinueve.lucky).not.toContain(3);
  });

  it("señala el nivel que repite el anterior", () => {
    // Control: del 2 en adelante todos los niveles son el mismo caso.
    const repetido: ChallengeFamily<number, {value: number}, number> = {
      ...ladder(), id: "control-gemelos", generate: (_seed, level) => Math.min(level, 2),
    };
    const measured = measure(repetido, ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(measured.twins).toContain(3);
    expect(measured.twins).toContain(4);
    // El primero de tramo no se marca: es el que estrena.
    expect(measured.twins).not.toContain(11);
    expect(measured.levels[2]!.twin).toBe(1);
    expect(measured.levels[1]!.twin).toBe(0);

    // Y un nivel distinto del anterior no se marca.
    const distinto = measure(ladder(), ladderProbe, {cases: 5, draw: c => `<b>${c}</b>`});
    expect(distinto.twins).toEqual([]);
    expect(distinto.levels[2]!.twin).toBe(0);
  });

  it("escribe la hoja cuando se pide un directorio", async () => {
    const dir = process.env.SYLZEI_DIFFICULTY_DIR;
    if (!dir) return;
    const routes = measure(routeFamily, routeProbe, {cases: 200, gentle: [3, 5], draw: drawRoute});
    const teach = measure(teachFamily, {
      actions: teachInspection.actions, won: teachInspection.won, firstAttempt: teachInspection.firstAttempt,
    }, {cases: 200, gentle: [1, 2, 7, 11, 12, 21, 22], draw: drawTeach});
    const songsMeasure = measure(songs, songProbe, {cases: 200, gentle: [1, 2, 11, 12, 14, 21, 22], draw: drawLadder});
    const fair = measure(fairExperimentFamily, fairProbe, {cases: 8, draw: drawFair});
    await mkdir(dir, {recursive: true});
    await writeFile(join(dir, "dificultad.html"), difficultySheet([routes, teach, songsMeasure, fair], "Medidor de dificultad · tanda del 28/12"));
    await writeFile(join(dir, "dificultad.json"), JSON.stringify([routes, teach, songsMeasure, fair], null, 2));
  });
});
