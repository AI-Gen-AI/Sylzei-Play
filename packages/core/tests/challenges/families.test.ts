import { describe, expect, it } from "vitest";
import type { ChallengeFamily } from "../../src/challenges/challenge-family.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

type Action = number;
type State = { value: number; help: 1 | 2 };
const good: ChallengeFamily<number, State, Action> = {
  id: "fixture",
  parseCase: (value) => {
    if (typeof value !== "number" || value < 1 || value > 10) throw new Error("invalid");
    return value;
  },
  generate: (_seed, level) => level,
  start: () => ({ value: -1, help: 1 }),
  step: (_c, state, a) => ({ state: a === -2 ? { ...state, help: 2 } : { ...state, value: a }, effects: [] }),
  solve: () => [7],
  hint: (_c, s) => s.value === 7 || s.value === 8 ? null : { level: s.help, target: s.help === 1 ? "group" : "item" },
};
const inspection: FamilyInspection<number, State, Action> = {
  actions: () => [-1, -2, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  key: (_c, s) => `${s.value}:${s.help}`,
  positionKey: (_c, s) => String(s.value),
  won: (_c, s) => s.value === 7 || s.value === 8,
  validCompletion: (_c, _s, a) => a === 7 || a === 8,
  firstAttempt: (_c, rnd) => [Math.floor(rnd() * 13)],
  hintAction: -2,
  hintTarget: (_c, _s, level) => level === 1 ? "group" : "item",
};

const run = (family = good, checks = inspection) => verifyFamily(family, checks, { seedsPerLevel: 500, examples: [] });

describe("AC-156: la batería rechaza una familia defectuosa por cada propiedad", () => {
  it("acepta las dos soluciones de control", () => expect(run().cases).toBe(5_000));
  it("detecta un generador no determinista", () => {
    let flip = false;
    expect(() => run({ ...good, generate: () => (flip = !flip) ? 1 : 2 })).toThrow(/determinism/);
  });
  it("detecta un solucionador que no gana", () => {
    expect(() => run({ ...good, solve: () => [2] })).toThrow(/solvability/);
  });
  it("detecta el rechazo de una segunda solución, aunque solve encuentre la primera", () => {
    expect(() => run({ ...good, step: (c, s, a) => good.step(c, s, a === 8 ? 1 : a) })).toThrow(/fairness/);
  });
  it("detecta una victoria casual sistemática", () => {
    expect(() => run(good, { ...inspection, firstAttempt: () => [8] })).toThrow(/random/);
  });
  it("rechaza también el 20 % exacto, no solo una tasa mayor", () => {
    let n = 0;
    expect(() => run(good, { ...inspection, firstAttempt: () => [(n++ % 5 === 0) ? 8 : 2] })).toThrow(/random/);
  });
  it("encuentra un callejón sin salida que no recorre el solucionador", () => {
    expect(() => run({ ...good, step: (c, s, a) => s.value === 0 && a !== -2 ? { state: s, effects: [] } : good.step(c, s, a) }, {
      ...inspection, validCompletion: (c, s, a) => s.value !== 0 && inspection.validCompletion(c, s, a),
    })).toThrow(/recovery/);
  });
  it("detecta una pista que resuelve sola o apunta al sitio equivocado", () => {
    expect(() => run({ ...good, step: (c, s, a) => good.step(c, s, a === -2 ? 7 : a) })).toThrow(/hint/);
    expect(() => run({ ...good, step: (c, s, a) => a === -2 ? { state: { value: 1, help: 2 }, effects: [] } : good.step(c, s, a) })).toThrow(/hint/);
    expect(() => run({ ...good, hint: () => ({ level: 1, target: "inexistente" }) })).toThrow(/hint/);
  });
  it("detecta decisiones que cambian al mover el reloj", () => {
    expect(() => run({ ...good, step: (c, s, a) => {
      const result = good.step(c, s, a);
      return { ...result, effects: [String(Date.now())] };
    } })).toThrow(/time/);
  });
});
