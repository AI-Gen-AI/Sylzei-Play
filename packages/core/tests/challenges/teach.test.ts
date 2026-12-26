import type { TeachCase, TeachFeature, TeachPiece, TeachPlace } from "@sylzei/content-schemas";
import { describe, expect, it } from "vitest";
import { teachEffort, teachFamily, type TeachAction, type TeachState } from "../../src/challenges/teach/teach-family.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

// Verificador escrito aparte: no usa ninguna función del motor.
const FS: TeachFeature[] = ["shape", "color", "hole", "size", "mark"];
type Put = { p: TeachPiece; t: string };
/** Una idea queda descartada si dos piezas con el mismo valor han ido a bandejas distintas. */
const ideas = (c: TeachCase, seen: Put[]) => c.features.filter((f) => !seen.some((a) => seen.some((b) => a.t !== b.t && a.p[f] === b.p[f])));
const known = (c: TeachCase): Put[] => (c.mode === "PREDICT" ? [...c.examples, ...c.shown].map((e) => ({ p: e.piece, t: e.tray })) : []);
const answer = (c: TeachCase, p: TeachPiece): TeachPlace => {
  const seen = known(c), says = new Set(ideas(c, seen).map((f) => seen.find((x) => x.p[f] === p[f])?.t ?? "UNSURE"));
  return says.size === 1 ? ([...says][0] as TeachPlace) : "UNSURE";
};
const home = (c: TeachCase, p: TeachPiece) => (p[c.target] ? "RIGHT" : "LEFT");
const good = (c: TeachCase, s: TeachState): boolean => {
  const at = s.placed.map(({ piece, place }) => ({ p: c.pieces[piece]!, t: place }));
  if (c.mode === "TEACH") return at.length === c.slots && at.every((x) => x.t === home(c, x.p)) && ideas(c, at).join() === c.target;
  return c.mode === "PREDICT" && at.length === c.pieces.length && at.every((x) => x.t === answer(c, x.p));
};
const PLACES: TeachPlace[] = ["LEFT", "RIGHT", "UNSURE"];
const all = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
const shuffled = (n: number, r: () => number) => all(n, (i) => ({ i, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.i);

const inspection: FamilyInspection<TeachCase, TeachState, TeachAction> = {
  actions: (c) => [...c.pieces.flatMap((_, piece) => [...PLACES.map((place): TeachAction => ({ kind: "place", piece, place })), { kind: "remove", piece } as const]), { kind: "check" }],
  key: (_c, s) => JSON.stringify([s.placed, s.won, s.hintLevel]),
  positionKey: (_c, s) => JSON.stringify([s.placed, s.won]),
  won: (_c, s) => s.won,
  validCompletion: (c, s, a) => {
    if (c.mode === "SPOT") return a.kind === "place" && c.trays[a.piece] !== home(c, c.pieces[a.piece]!) && a.place === home(c, c.pieces[a.piece]!);
    return a.kind === "check" && good(c, s);
  },
  // Quien juega al azar entiende el gesto y la regla de las bandejas, pero no piensa qué piezas elegir.
  firstAttempt: (c, r) => {
    const order = shuffled(c.pieces.length, r);
    if (c.mode === "SPOT") return [{ kind: "place", piece: order[0]!, place: c.trays[order[0]!] === "LEFT" ? "RIGHT" : "LEFT" }];
    if (c.mode === "PREDICT") return [...order.map((piece): TeachAction => ({ kind: "place", piece, place: PLACES[Math.floor(r() * (c.unsure ? 3 : 2))]! })), { kind: "check" }];
    return [...order.map((piece): TeachAction => ({ kind: "place", piece, place: home(c, c.pieces[piece]!) as TeachPlace })), { kind: "check" }];
  },
  hintAction: { kind: "hint" },
  hintTarget: (c, s, level) => {
    if (level === 1) return c.mode === "PREDICT" ? "examples" : `feature:${c.target}`;
    if (c.mode === "SPOT") return `piece:${c.trays.findIndex((t, i) => t !== home(c, c.pieces[i]!))}`;
    if (good(c, s)) return "check";
    if (c.mode === "PREDICT") return `piece:${c.pieces.findIndex((p, i) => s.placed.find((x) => x.piece === i)?.place !== answer(c, p))}`;
    // Aquí valen varias; que lleve al final se comprueba aparte. Solo se exige que sea una jugada que cambie algo.
    const t = teachFamily.hint(c, { ...s, hintLevel: 2 })!.target, n = Number(t.split(":").pop()), on = s.placed.some((x) => x.piece === n);
    return t === (on ? `remove:piece:${n}` : `piece:${n}`) ? t : "ayuda imposible";
  },
};

const make = (level: number, seeds = 300) => all(seeds, (seed) => teachFamily.generate(seed, level));
const present = (c: TeachCase) => [...c.pieces, ...known(c).map((k) => k.p)];
const values = (c: TeachCase, f: TeachFeature) => new Set(present(c).map((p) => p[f])).size;
const varying = (c: TeachCase) => FS.filter((f) => values(c, f) > 1);
const pairs = (c: TeachCase) => c.pieces.flatMap((a) => c.pieces.filter((b) => !a[c.target] && b[c.target]).map((b) => FS.filter((f) => a[f] !== b[f]).length));
const nearTwins = (c: TeachCase) => pairs(c).filter((n) => n === 1).length, traps = (c: TeachCase) => pairs(c).filter((n) => n === 2).length;
/** Grupos de tres ejemplos que ganan, contados aparte. */
const groups = (c: TeachCase) => c.pieces.flatMap((_, i) => c.pieces.flatMap((_, j) => c.pieces.flatMap((_, k) => (i < j && j < k ? [[i, j, k]] : []))))
  .filter((g) => good(c, { placed: g.map((piece) => ({ piece, place: home(c, c.pieces[piece]!) as TeachPlace })), won: false, hintLevel: 1 })).length;
const exact = (c: TeachCase) => (c.mode === "PREDICT" ? c : null)!;
const first = (c: TeachCase) => ideas(c, exact(c).examples.map((e) => ({ p: e.piece, t: e.tray }))).length, last = (c: TeachCase) => ideas(c, known(c)).length;
/** Una pieza de la que la máquina se saldría de nuestra regla. */
const errs = (c: TeachCase) => c.pieces.some((p) => answer(c, p) !== "UNSURE" && answer(c, p) !== home(c, p));
const unsure = (c: TeachCase) => c.pieces.filter((p) => answer(c, p) === "UNSURE").length;

/** La novedad de cada fila de la tabla de niveles.md. */
const novelty: Record<number, (c: TeachCase) => boolean> = {
  1: (c) => c.mode === "TEACH" && c.pieces.length === 4 && varying(c).join() === "shape,color",
  2: (c) => c.pieces.length === 6 && varying(c).join() === "shape,color,hole" && nearTwins(c) === 2,
  3: (c) => varying(c).join() === "shape,color,hole,size" && nearTwins(c) === 1,
  4: (c) => c.target === "shape" && nearTwins(c) === 1 && traps(c) >= 3,
  5: (c) => c.target === "hole" && nearTwins(c) === 1,
  6: (c) => c.target === "size" && nearTwins(c) === 1,
  7: (c) => c.mode === "SPOT",
  8: (c) => c.mode === "TEACH" && c.slots === 3 && nearTwins(c) === 0,
  9: (c) => c.target === "color" && c.pieces.length === 7,
  10: (c) => c.mode === "TEACH" && c.slots === 3 && groups(c) <= 3,
  11: (c) => values(c, "color") === 3,
  12: (c) => values(c, "mark") === 2 && c.target !== "mark",
  13: (c) => c.target === "mark",
  14: (c) => varying(c).length === 5 && nearTwins(c) === 1 && c.pieces.length === 8,
  15: (c) => traps(c) >= 4 && nearTwins(c) === 1,
  16: (c) => values(c, "shape") === 3 && c.target !== "shape",
  17: (c) => c.mode === "TEACH" && c.slots === 3 && values(c, "color") === 3,
  18: (c) => c.mode === "TEACH" && c.slots === 3 && varying(c).length === 5,
  19: (c) => c.mode === "TEACH" && c.slots === 3 && varying(c).length === 5 && values(c, "color") === 3,
  20: (c) => c.mode === "TEACH" && c.slots === 3 && varying(c).length === 5 && groups(c) === 1,
  21: (c) => c.mode === "PREDICT" && first(c) === 1 && !errs(c),
  22: (c) => first(c) === 2 && last(c) === 1 && errs(c),
  23: (c) => varying(c).length === 4 && first(c) === 2 && last(c) === 1,
  24: (c) => first(c) === 3 && last(c) === 1 && exact(c).shown.length === 1,
  25: (c) => first(c) >= 3 && last(c) === 1 && exact(c).shown.length === 2 && exact(c).shown.every((_, i) => ideas(c, [...exact(c).examples, exact(c).shown[i]!].map((e) => ({ p: e.piece, t: e.tray }))).length > 1)
    && exact(c).shown.every((e) => c.pieces.some((p) => answer({ ...exact(c), shown: [e] }, p) !== answer(c, p))),
  26: (c) => exact(c).unsure && unsure(c) >= 1 && unsure(c) < c.pieces.length && last(c) >= 2,
  27: (c) => c.pieces.some((p) => !known(c).some((k) => k.p.color === p.color) && answer(c, p) === "UNSURE" && answer({ ...c, features: c.features.filter((f) => f !== "color") }, p) !== "UNSURE"),
  28: (c) => c.pieces.length === 4,
  29: (c) => first(c) >= 4 && last(c) >= 2,
  30: (c) => c.pieces.length === 4 && varying(c).length === 5 && unsure(c) >= 1 && errs(c),
};

describe("AC-166 y AC-167: los treinta niveles del Techdomo", () => {
  // Con menos de 200, el azar falla por mala suerte y no por el nivel.
  const seedsPerLevel = Math.max(200, Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.TEACH_SEEDS ?? 200));
  it("pasan la batería común", () => {
    expect(verifyFamily(teachFamily, inspection, { seedsPerLevel, examples: [] }).cases).toBe(30 * seedsPerLevel);
  }, 3_600_000);
  it.each(all(30, (i) => i + 1))("nivel %i: trae su novedad en todos los casos", (level) => {
    const bad = make(level).filter((c) => !novelty[level]!(c));
    expect(bad.slice(0, 1)).toEqual([]);
  });
  it("la dificultad media no baja dentro de un tramo, salvo en su primer nivel", () => {
    const mean = all(30, (i) => make(i + 1, 200).reduce((n, c) => n + teachEffort(c), 0) / 200);
    const falls = mean.flatMap((m, i) => {
      const before = i === 7 ? 5 : i - 1; // El 7 es un respiro declarado: el 8 se compara con el 6.
      return i % 10 > 0 && i !== 6 && m < mean[before]! - 0.05 ? [`${before + 1}→${i + 1}: ${mean[before]!.toFixed(2)}→${m.toFixed(2)}`] : [];
    });
    expect(falls).toEqual([]);
  });
  it("cada nivel da muchos casos distintos, no el mismo repetido", () => {
    for (let level = 2; level <= 30; level++) expect(new Set(make(level, 100).map((c) => JSON.stringify(c))).size, `nivel ${level}`).toBeGreaterThan(90);
  });
  it("seguir la segunda ayuda desde cualquier lío lleva al final", () => {
    for (let level = 1; level <= 30; level++) for (const c of make(level, 20)) {
      let s = inspection.firstAttempt(c, () => 0.4).slice(0, -1).reduce((x, a) => teachFamily.step(c, x, a).state, teachFamily.step(c, teachFamily.start(c), { kind: "hint" }).state);
      for (let i = 0; i < 20 && !s.won; i++) {
        const t = teachFamily.hint(c, s)!.target, n = Number(t.split(":").pop());
        const place = (t === "check" ? "LEFT" : c.mode === "PREDICT" ? answer(c, c.pieces[n]!) : home(c, c.pieces[n]!)) as TeachPlace;
        s = teachFamily.step(c, s, t === "check" ? { kind: "check" } : t.startsWith("remove:") ? { kind: "remove", piece: n } : { kind: "place", piece: n, place }).state;
      }
      expect(s.won, `nivel ${level}`).toBe(true);
    }
  });
  it("con la misma semilla, ningún nivel sale igual que el anterior", () => {
    for (let level = 2; level <= 30; level++) for (let seed = 0; seed < 50; seed++) expect(teachFamily.generate(seed, level)).not.toEqual(teachFamily.generate(seed, level - 1));
  });
  it("nada delata la solución: ni el orden de los rasgos ni el sitio de la pieza mal puesta", () => {
    expect(new Set(make(18, 60).map((c) => c.features.indexOf(c.target))).size).toBe(5);
    expect(new Set(make(7, 60).map((c) => (c.mode === "SPOT" ? c.trays.findIndex((t, i) => t !== home(c, c.pieces[i]!)) : -1))).size).toBe(6);
  });
  it("al predecir, las piezas seguras no van todas al mismo lado", () => {
    for (let level = 21; level <= 30; level++) for (const c of make(level, 100)) {
      const sure = c.pieces.map((p) => answer(c, p)).filter((x) => x !== "UNSURE");
      if (sure.length > 1) expect(new Set(sure).size, `nivel ${level}`).toBe(2);
    }
  });
  it("no hay dos piezas iguales delante", () => {
    for (let level = 1; level <= 30; level++) for (const c of make(level, 60)) expect(new Set(present(c).map((p) => JSON.stringify(p))).size).toBe(present(c).length);
  });
});

const P = (shape = 0, color = 0, hole = 0, size = 0, mark = 0) => ({ shape, color, hole, size, mark }) as TeachPiece;
const teach: TeachCase = { mode: "TEACH", target: "shape", features: ["color", "shape"], pieces: [P(0, 0), P(1, 1), P(0, 1), P(1, 0)], slots: 2 };
const play = (c: TeachCase, ...as: TeachAction[]) => as.reduce((r, a) => { const n = teachFamily.step(c, r.state, a); return { state: n.state, effects: [...r.effects, ...n.effects] }; }, { state: teachFamily.start(c), effects: [] as string[] });
const put = (piece: number, place: TeachPlace): TeachAction => ({ kind: "place", piece, place });

describe("AC-168: cambiar de idea antes de probar", () => {
  it("nada empieza hasta pulsar el botón, aunque estén todas", () => {
    const r = play(teach, put(0, "LEFT"), put(3, "RIGHT"));
    expect(r.state.won).toBe(false);
    expect(teachFamily.step(teach, r.state, { kind: "check" })).toMatchObject({ state: { won: true }, effects: ["completed"] });
  });
  it("una pieza puesta se quita", () => expect(play(teach, put(0, "LEFT"), { kind: "remove", piece: 0 }).state.placed).toEqual([]));
  it("poner otra en la misma bandeja devuelve la anterior a la caja", () => {
    const r = play(teach, put(0, "LEFT"), put(1, "RIGHT"), put(3, "RIGHT"));
    expect(r.effects).toEqual(["returned:piece:1"]);
    expect(r.state.placed.map((x) => x.piece)).toEqual([0, 3]);
  });
  it("con tres ejemplos nunca caben tres en la misma bandeja", () => {
    const c: TeachCase = teachFamily.generate(1, 10), left = c.pieces.flatMap((p, i) => (p[c.target] ? [] : [i]));
    expect(play(c, ...left.map((i) => put(i, "LEFT"))).state.placed.map((x) => x.piece)).toEqual(left.slice(-2));
  });
  it("si ya están las tres, la que lleva más tiempo vuelve a la caja", () => {
    const c: TeachCase = teachFamily.generate(1, 10), [a, b] = c.pieces.flatMap((p, i) => (p[c.target] ? [] : [i])), [d, e] = c.pieces.flatMap((p, i) => (p[c.target] ? [i] : []));
    const r = play(c, put(a!, "LEFT"), put(b!, "LEFT"), put(d!, "RIGHT"), put(e!, "RIGHT"));
    expect(r.effects).toEqual([`returned:piece:${a}`]);
  });
  it("después de ganar ya no se mueve nada ni se gana otra vez", () => {
    expect(play(teach, put(0, "LEFT"), put(3, "RIGHT"), { kind: "check" }, { kind: "remove", piece: 0 }, put(1, "RIGHT"), { kind: "hint" }, { kind: "check" })).toEqual({ state: { placed: [{ piece: 0, place: "LEFT" }, { piece: 3, place: "RIGHT" }], won: true, hintLevel: 1 }, effects: ["completed"] });
  });
  it("en la bandeja que no es, no se queda, y lo dice", () => expect(play(teach, put(0, "RIGHT"))).toMatchObject({ state: { placed: [] }, effects: ["wrong-tray:piece:0"] }));
  it("si faltan piezas, el botón no prueba", () => expect(play(teach, put(0, "LEFT"), { kind: "check" }).effects).toEqual(["missing"]));
});

describe("lo que la máquina entiende", () => {
  it("al fallar cuenta en qué se ha fijado", () => expect(play(teach, put(0, "LEFT"), put(1, "RIGHT"), { kind: "check" }).effects).toEqual(["learned:color"]));
  const two: TeachCase = { mode: "PREDICT", target: "shape", features: ["color", "shape"], pieces: [P(0, 1, 1), P(1, 0, 1), P(0, 0, 1)], examples: [{ piece: P(0, 0), tray: "LEFT" }, { piece: P(1, 1), tray: "RIGHT" }], shown: [], unsure: true };
  it("sin saber en qué se fija, lo honrado es decir que no se sabe", () => {
    expect(play(two, put(0, "UNSURE"), put(1, "UNSURE"), put(2, "LEFT"), { kind: "check" }).effects).toEqual(["completed"]);
    expect(play(two, put(0, "LEFT"), put(1, "UNSURE"), put(2, "LEFT"), { kind: "check" }).effects).toEqual(["wrong:piece:0"]);
  });
  it("lo que ya ha colocado delante separa las dos ideas", () => {
    const seen: TeachCase = { ...two, shown: [{ piece: P(0, 1), tray: "RIGHT" }], unsure: false };
    expect(play(seen, put(0, "RIGHT"), put(1, "LEFT"), put(2, "LEFT"), { kind: "check" }).effects).toEqual(["completed"]);
  });
  it("un color que no ha visto nunca no lo puede saber", () => {
    const c: TeachCase = { ...two, shown: [{ piece: P(0, 1), tray: "RIGHT" }], pieces: [P(0, 2), P(1, 0), P(0, 1, 1)] };
    expect(play(c, put(0, "UNSURE"), put(1, "LEFT"), put(2, "RIGHT"), { kind: "check" }).effects).toEqual(["completed"]);
  });
});

describe("un caso escrito a mano que no se puede jugar se rechaza", () => {
  const no = (raw: unknown, why: RegExp) => expect(() => teachFamily.parseCase(raw)).toThrow(why);
  it("sin solución", () => no({ ...teach, features: ["color", "hole", "shape"], pieces: [P(0, 0), P(1, 1), P(0, 0, 1), P(1, 1, 1)] }, /no-solution/));
  it("con piezas repetidas", () => no({ ...teach, pieces: [P(0, 0), P(0, 0), P(1, 0)] }, /repeated/));
  it("con un tercer valor en lo que decide las bandejas", () => no({ ...teach, pieces: [P(0, 0), P(1, 0), P(2, 0)] }, /third-value/));
  it("si cambia un rasgo que no está declarado", () => no({ ...teach, pieces: [P(0, 0), P(1, 0), P(0, 1, 1)] }, /undeclared/));
  it("con ninguna pieza mal puesta, o con dos", () => {
    const spot = { mode: "SPOT", target: "shape", features: ["shape", "color"], pieces: [P(0, 0), P(1, 1), P(0, 1)] };
    no({ ...spot, trays: ["LEFT", "RIGHT", "LEFT"] }, /one-wrong/);
    no({ ...spot, trays: ["RIGHT", "LEFT", "LEFT"] }, /one-wrong/);
    no({ ...spot, trays: ["LEFT"] }, /one-wrong/);
  });
  it("si pide predecir algo que no se sabe y no ofrece decirlo", () => {
    no({ mode: "PREDICT", target: "shape", features: ["color", "shape", "hole"], pieces: [P(0, 1), P(1, 0), P(0, 0, 1)], examples: [{ piece: P(0, 0), tray: "LEFT" }, { piece: P(1, 1), tray: "RIGHT" }], shown: [], unsure: false }, /unsure-not-offered/);
  });
  const guess = { mode: "PREDICT", target: "shape", features: ["color", "hole", "shape"], pieces: [P(0, 0, 1), P(1, 1, 0), P(1, 0, 1)], examples: [{ piece: P(0, 0), tray: "LEFT" }, { piece: P(1, 1, 1), tray: "RIGHT" }], shown: [], unsure: true };
  it("el de control sí se acepta, y sin ofrecer la duda no se puede usar", () => {
    const c = teachFamily.parseCase({ ...guess, features: ["hole", "shape", "color"], shown: [{ piece: P(0, 1), tray: "LEFT" }] });
    expect(play(c, put(0, "UNSURE")).state.placed).toHaveLength(1);
    expect(play({ ...c, unsure: false } as TeachCase, put(0, "UNSURE")).state.placed).toEqual([]);
  });
  it("si la regla no está entre los rasgos", () => no({ ...teach, target: "size" }, /target-not-declared/));
  it("si un ejemplo está en la bandeja que no es", () => no({ ...guess, examples: [{ piece: P(0, 0), tray: "RIGHT" }, { piece: P(1, 1, 1), tray: "LEFT" }] }, /bad-example/));
  it("si todos los ejemplos están en la misma bandeja", () => no({ ...guess, examples: [{ piece: P(0, 0), tray: "LEFT" }, { piece: P(0, 1), tray: "LEFT" }] }, /one-tray/));
  it("si no se puede saber nada de ninguna pieza", () => no(guess, /all-unsure/));
  it("si al buscar la mala solo hay piezas de una clase", () => no({ mode: "SPOT", target: "shape", features: ["shape", "color", "hole"], pieces: [P(0, 0), P(0, 1), P(0, 0, 1)], trays: ["LEFT", "LEFT", "RIGHT"] }, /one-tray/));
  it("si la máquina hace algo que ninguna idea explica", () => {
    no({ mode: "PREDICT", target: "shape", features: ["color", "shape"], pieces: [P(0, 1), P(1, 0), P(1, 2)], examples: [{ piece: P(0, 0), tray: "LEFT" }, { piece: P(1, 1), tray: "RIGHT" }], shown: [{ piece: P(0, 2), tray: "RIGHT" }], unsure: true }, /no-idea|undecided/);
  });
});
