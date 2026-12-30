import { describe, expect, it } from "vitest";
import {
  CLAIMS,
  FAIR_CONDITIONS,
  WORLD_RULE,
  conclude,
  fairExperimentFamily,
  roundMeets,
  type FairAction,
  type FairCase,
  type FairState,
} from "../../src/challenges/fair-experiment/fair-family.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

const roundOf = (c: FairCase, s: FairState) => c.rounds[s.round]!;
const WHYS = ["agua", "luz", "nada", "no se sabe"];
// Niveles declarados fáciles a propósito: su frase no pide lo que hay que mirar, así que la jugada
// mínima los gana. El 3 es el respiro de la tabla. El 13 ya lleva la frase de Dirección y el 15 vale tal
// cual: los dos se miden por debajo del 20 %. AC-191 no se relaja: aquí solo se declara el acierto ciego.
const EASY = [3];

const moves = (c: FairCase, s: FairState): FairAction[] => {
  if (s.done) return [];
  if (c.predict) {
    const plain = CLAIMS.map((claim) => ({ kind: "claim" as const, claim }));
    const withWhy = roundOf(c, s).ask.why ? CLAIMS.flatMap((claim) => WHYS.map((why) => ({ kind: "claim" as const, claim, why }))) : [];
    return [...plain, ...withWhy, { kind: "run" }];
  }
  return [
    ...c.available.flatMap((id) => {
      const condition = FAIR_CONDITIONS.find((x) => x.id === id)!;
      return (["a", "b"] as const).flatMap((pot) => condition.options
        .filter((value) => s[pot][id] !== value)
        .map((value) => ({ kind: "set" as const, pot, id, value })));
    }),
    { kind: "run" },
  ];
};

const inspection: FamilyInspection<FairCase, FairState, FairAction> = {
  actions: (c, s) => moves(c, s),
  key: (c, s) => `${s.round}:${JSON.stringify([s.a, s.b])}:${s.claim}:${s.why}:${s.ran}:${s.done}:${s.help}`,
  positionKey: (c, s) => `${s.round}:${JSON.stringify([s.a, s.b])}:${s.claim}:${s.why}`,
  won: (c, s) => s.done,
  validCompletion: (c, s, a) => a.kind === "run" && s.round === c.rounds.length - 1 && roundMeets(c, roundOf(c, s), s.a, s.b, s.claim, s.why),
  // Estrategia ciega: en predecir responde siempre lo mismo; en construir mueve siempre la primera
  // palanca al segundo valor de la maceta A. Después suelta los días en cada ronda, sin mirar nada.
  firstAttempt: (c) => {
    const actions: FairAction[] = [];
    for (let index = 0; index < c.rounds.length; index++) {
      if (c.predict) actions.push({ kind: "claim", claim: CLAIMS[0]! });
      else {
        const id = c.available[0];
        if (id) {
          const condition = FAIR_CONDITIONS.find((x) => x.id === id)!;
          actions.push({ kind: "set", pot: "a", id, value: condition.options[1]! });
        }
      }
      actions.push({ kind: "run" });
    }
    return actions;
  },
  check: { kind: "run" },
  hintAction: { kind: "hint" },
  hintTarget: (c, s, level) => {
    const target = fairExperimentFamily.hint(c, s);
    if (!target) throw new Error("hint");
    return target.target;
  },
};

/** Sigue las pistas hasta terminar, como haría un niño que solo hace caso a la ayuda. */
function followHints(c: FairCase, from: FairState): { state: FairState; gestures: number } {
  let state = from, gestures = 0;
  for (let guard = 0; guard < 60 && !state.done; guard++) {
    let asked = state;
    for (let step = 0; step < 2; step++) {
      const hint = fairExperimentFamily.hint(c, asked);
      if (!hint || hint.level === 2) break;
      asked = fairExperimentFamily.step(c, asked, { kind: "hint" }).state;
    }
    const hint = fairExperimentFamily.hint(c, asked)!;
    if (hint.target === "pasa los días") { state = fairExperimentFamily.step(c, asked, { kind: "run" }).state; continue; }
    if (c.predict) {
      const [claim, why] = hint.target.split("|");
      const asks = c.rounds[asked.round]!.ask.why;
      state = fairExperimentFamily.step(c, asked, { kind: "claim", claim: claim as never, ...(asks ? { why } : {}) }).state;
    } else {
      const [pot, id, value] = hint.target.split(":");
      state = fairExperimentFamily.step(c, asked, { kind: "set", pot: pot as "a" | "b", id: id!, value: value! }).state;
    }
    gestures += 1;
  }
  return { state, gestures };
}

const minimumGestures = (c: FairCase) => fairExperimentFamily.solve(c).filter((a) => a.kind === "set" || a.kind === "claim").length;

describe("3.6.2.03 · motor de Experimento justo con 30 niveles", () => {
  it("cumple la batería común en los treinta niveles", () => {
    const result = verifyFamily(fairExperimentFamily, inspection, { seedsPerLevel: 20, examples: [], gentle: EASY });
    expect(result.cases).toBe(600);
    expect(result.checkedExampleGraphs).toBe(30);
  });

  it("AC-191: comprobar sin haber tocado nada nunca gana", () => {
    for (let level = 1; level <= 30; level++) {
      for (let seed = 0; seed < 20; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        // Pulsar «pasar los días» en cada ronda, sin mover ni responder nada.
        let state = fairExperimentFamily.start(c);
        for (let index = 0; index < c.rounds.length; index++) state = fairExperimentFamily.step(c, state, { kind: "run" }).state;
        expect(state.done, `nivel ${level}, semilla ${seed}`).toBe(false);
      }
    }
  });

  it("declara treinta niveles y rechaza el treinta y uno", () => {
    expect(fairExperimentFamily.generate(0, 30).level).toBe(30);
    expect(() => fairExperimentFamily.generate(0, 31)).toThrow(/level/);
  });

  it("agua contra luz no se resuelve, y dos condiciones que no influyen no cambian nada", () => {
    const base = { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" };
    expect(conclude(WORLD_RULE, { ...base, agua: "mucho" }, { ...base, luz: "sol" })).toEqual({ growth: "no se sabe", attribution: "no se sabe" });
    expect(conclude(WORLD_RULE, { ...base, maceta: "azul" }, { ...base, sitio: "estante" })).toEqual({ growth: "iguales", attribution: "nada" });
    expect(conclude(WORLD_RULE, { ...base, agua: "mucho" }, base)).toEqual({ growth: "A", attribution: "agua" });
  });

  it("el 29 lleva siempre dos cambios o más y el 30 tres exactas (600 pares cada uno)", () => {
    // Revisión del 30/12: el 29 decía «hay más de un cambio» y en 74 de 600 pares solo había uno; el 30 decía
    // «tres cosas cambian» y en 380 de 600 no eran tres. Se mide igual que lo midió Dirección.
    const cuenta = (c: { open: { a: Record<string, string>; b: Record<string, string> } }) =>
      FAIR_CONDITIONS.filter((x) => c.open.a[x.id] !== c.open.b[x.id]).length;
    const pares = (level: number) => {
      const out: number[] = [];
      for (let seed = 0; seed < 300; seed++) {
        for (const round of fairExperimentFamily.generate(seed, level).rounds) out.push(cuenta(round as never));
      }
      return out;
    };
    const pocos29 = pares(29).filter((n) => n < 2).length;
    const noTres30 = pares(30).filter((n) => n !== 3).length;
    expect(pocos29, "pares del 29 con menos de dos cambios").toBe(0);
    expect(noTres30, "pares del 30 que no tienen tres cambios").toBe(0);
  });

  it("la escalera de predecir: cada nivel admite lo que dice su fila y crece de 21 a 30", () => {
    // [nivel, respuestas que admite la frase, pide el por qué, lleva distracciones]
    const ladder: readonly (readonly [number, readonly string[], boolean, boolean])[] = [
      [21, ["A", "B"], false, false], [22, ["A", "B"], false, true],
      [23, ["A", "B", "iguales"], false, false], [24, ["A", "B", "iguales"], false, true],
      [25, ["A", "B", "iguales", "no se sabe"], false, false], [26, ["A", "B", "iguales", "no se sabe"], false, true],
      [27, ["A", "B", "iguales", "no se sabe"], true, false], [28, ["A", "B", "iguales", "no se sabe"], true, true],
      [29, ["A", "B", "iguales", "no se sabe"], true, true],
      // Revisión del 30/12: el 30 dice «tres cosas cambian» y tiene que ser verdad en todos sus pares. Con solo
      // dos condiciones que no influyen (maceta y sitio), «iguales» no llega a tres cambios, así que el 30 no la
      // admite. Queda como pregunta a Dirección: o se añade una tercera condición que no influya, o el 30 se
      // queda con tres respuestas.
      [30, ["A", "B", "no se sabe"], true, true],
    ];
    for (const [level, answers, why, distractors] of ladder) {
      const seen = new Set<string>();
      for (let seed = 0; seed < 16; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        expect(c.rounds.length, `nivel ${level}`).toBe(2);
        for (const round of c.rounds) {
          seen.add(round.ask.requires.growth!);
          expect(round.ask.why, `nivel ${level}`).toBe(why);
          const changes = FAIR_CONDITIONS.filter((x) => round.open.a[x.id] !== round.open.b[x.id]).map((x) => x.id);
          if (distractors) expect(changes, `nivel ${level}`).toContain("maceta");
        }
      }
      expect([...seen].sort(), `nivel ${level}`).toEqual([...answers].sort());
    }
    // La escalera se nota: el 21 solo admite dos respuestas y el 25 las cuatro.
    const answersOf = (level: number) => new Set(Array.from({ length: 16 }, (_, seed) => fairExperimentFamily.generate(seed, level))
      .flatMap((c) => c.rounds.map((r) => r.ask.requires.growth!)));
    expect(answersOf(21).size).toBe(2);
    expect(answersOf(23).size).toBe(3);
    expect(answersOf(25).size).toBe(4);
  });

  it("el generador de 1.000 casos no deja ganar a una respuesta fija (AC-179)", () => {
    // Los niveles 1 y 2 presentan el gesto y van por debajo del tope; los declarados fáciles, aparte.
    const gentle = new Set([1, 2, ...EASY]);
    for (let level = 1; level <= 30; level++) {
      if (gentle.has(level)) continue;
      let wins = 0;
      for (let seed = 0; seed < 1_000; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        const played = inspection.firstAttempt(c, Math.random).reduce((s, a) => fairExperimentFamily.step(c, s, a).state, fairExperimentFamily.start(c));
        if (played.done) wins += 1;
      }
      expect(wins / 1_000, `nivel ${level}`).toBeLessThan(0.3);
    }
  });

  it("AC-193: seguir las pistas gana con el mínimo de gestos, también con una respuesta equivocada puesta", () => {
    for (let level = 1; level <= 30; level++) {
      for (let seed = 0; seed < 6; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        const minimum = minimumGestures(c);
        const fromStart = followHints(c, fairExperimentFamily.start(c));
        expect(fromStart.state.done, `nivel ${level}, semilla ${seed}`).toBe(true);
        expect(fromStart.gestures, `nivel ${level}, semilla ${seed}`).toBe(minimum);
        if (!c.predict) {
          // La segunda pista dice la maceta y el valor, no solo el valor.
          const asked = fairExperimentFamily.step(c, fairExperimentFamily.start(c), { kind: "hint" }).state;
          const second = fairExperimentFamily.hint(c, asked)!;
          if (second.target !== "pasa los días") expect(second.target, `nivel ${level}`).toMatch(/^[ab]:[a-z]+:[a-z]+$/);
          continue;
        }
        // El caso de la revisión: una respuesta equivocada puesta y la pista pedida.
        const correct = conclude(WORLD_RULE, c.rounds[0]!.open.a, c.rounds[0]!.open.b).growth;
        const wrong = CLAIMS.find((claim) => claim !== correct)!;
        const placed = fairExperimentFamily.step(c, fairExperimentFamily.start(c), { kind: "claim", claim: wrong }).state;
        expect(fairExperimentFamily.hint(c, placed)!.target, `nivel ${level}`).not.toBe("pasa los días");
        expect(followHints(c, placed).state.done, `nivel ${level}`).toBe(true);
      }
    }
  });

  it("el generador cambia el caso y la solución siempre termina", () => {
    for (let level = 1; level <= 30; level++) {
      for (let seed = 0; seed < 8; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        const solved = fairExperimentFamily.solve(c).reduce((s, a) => fairExperimentFamily.step(c, s, a).state, fairExperimentFamily.start(c));
        expect(solved.done, `nivel ${level}, semilla ${seed}`).toBe(true);
      }
    }
  });
});
