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

const moves = (c: FairCase, s: FairState): FairAction[] => {
  if (s.done) return [];
  if (c.predict) return [...CLAIMS.map((claim) => ({ kind: "claim" as const, claim })), { kind: "run" }];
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
  key: (c, s) => `${s.round}:${JSON.stringify([s.a, s.b])}:${s.claim}:${s.ran}:${s.done}:${s.help}`,
  positionKey: (c, s) => `${s.round}:${JSON.stringify([s.a, s.b])}:${s.claim}`,
  won: (c, s) => s.done,
  validCompletion: (c, s, a) => a.kind === "run" && s.round === c.rounds.length - 1 && roundMeets(c, roundOf(c, s), s.a, s.b, s.claim),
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
  hintAction: { kind: "hint" },
  hintTarget: (c, s, level) => {
    const target = fairExperimentFamily.hint(c, s);
    if (!target) throw new Error("hint");
    return target.target;
  },
};

describe("3.6.2.03 · motor de Experimento justo con 30 niveles", () => {
  it("cumple la batería común en los treinta niveles", () => {
    const result = verifyFamily(fairExperimentFamily, inspection, { seedsPerLevel: 3, examples: [] });
    expect(result.cases).toBe(90);
    expect(result.checkedExampleGraphs).toBe(30);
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

  it("la respuesta cambia de un caso a otro del mismo nivel", () => {
    for (let level = 1; level <= 30; level++) {
      const answers = new Set<string>();
      for (let seed = 0; seed < 12; seed++) for (const round of fairExperimentFamily.generate(seed, level).rounds) answers.add(round.ask.conclusion.growth);
      expect(answers.size, `nivel ${level}`).toBeGreaterThan(1);
    }
  });

  it("el generador de 1.000 casos no deja ganar a una respuesta fija (AC-179)", () => {
    for (let level = 1; level <= 30; level++) {
      let wins = 0;
      for (let seed = 0; seed < 1_000; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        const played = inspection.firstAttempt(c, Math.random).reduce((s, a) => fairExperimentFamily.step(c, s, a).state, fairExperimentFamily.start(c));
        if (played.done) wins += 1;
      }
      expect(wins / 1_000, `nivel ${level}`).toBeLessThan(0.3);
    }
  });

  it("el generador cambia el caso sin cambiar la estructura", () => {
    for (let level = 1; level <= 30; level++) {
      for (let seed = 0; seed < 8; seed++) {
        const c = fairExperimentFamily.generate(seed, level);
        const solved = fairExperimentFamily.solve(c).reduce((s, a) => fairExperimentFamily.step(c, s, a).state, fairExperimentFamily.start(c));
        expect(solved.done, `nivel ${level}, semilla ${seed}`).toBe(true);
      }
    }
  });
});
