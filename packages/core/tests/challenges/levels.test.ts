import { describe, expect, it } from "vitest";
import { checkGenerationInput, levelsOf, type ChallengeFamily } from "../../src/challenges/challenge-family.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

type State = { value: number; help: 1 | 2 };
/** Control: el nivel es la solución. Declara treinta niveles y se puede estropear uno alto. */
const ladder = (levels?: number, broken = 0): ChallengeFamily<number, State, number> => ({
  id: "ladder",
  ...(levels === undefined ? {} : { levels }),
  parseCase: Number,
  generate: (seed, level) => { checkGenerationInput(seed, level, levels); return level; },
  start: () => ({ value: -1, help: 1 }),
  step: (_c, s, a) => ({ state: a === -2 ? { ...s, help: 2 } : { ...s, value: a }, effects: [] }),
  solve: (c) => [c === broken ? 0 : c],
  hint: (c, s) => (s.value === c ? null : { level: s.help, target: "x" }),
});
const inspection: FamilyInspection<number, State, number> = {
  actions: (c) => [-1, 0, c], key: (_c, s) => `${s.value}:${s.help}`, positionKey: (_c, s) => String(s.value),
  won: (c, s) => s.value === c, validCompletion: (c, _s, a) => a === c, firstAttempt: () => [0], hintAction: -2, hintTarget: () => "x",
};
const run = (f: ChallengeFamily<number, State, number>) => verifyFamily(f, inspection, { seedsPerLevel: 5, examples: [] });

describe("AC-165: una familia declara cuántos niveles tiene, hasta cien", () => {
  it("sin declararlo son diez", () => {
    expect(levelsOf(ladder())).toBe(10);
    expect(() => checkGenerationInput(0, 11)).toThrow(/level/);
    expect(run(ladder()).cases).toBe(50);
  });
  it("con treinta se admite el 30 y se rechaza el 31", () => {
    expect(ladder(30).generate(0, 30)).toBe(30);
    expect(() => ladder(30).generate(0, 31)).toThrow(/level/);
  });
  it("la batería recorre todos: un nivel 27 sin solución se detecta", () => {
    expect(run(ladder(30)).cases).toBe(150);
    expect(() => run(ladder(30, 27))).toThrow(/solvability: level=27/);
  });
  it("rechaza una cantidad de niveles imposible", () => {
    for (const levels of [0, 101, 2.5, Number.NaN]) expect(() => levelsOf(ladder(levels))).toThrow(/levels/);
  });
});

describe("AC-191: comprobar sin haber tocado nada nunca gana", () => {
  it("la batería lo detecta en una familia que se abre resuelta", () => {
    // Cualquier jugada gana: la de comprobar también, sin haber tocado nada.
    const cheats = { ...ladder(), id: "cheats", step: (c: number) => ({ state: { value: c, help: 1 as const }, effects: [] }) };
    expect(() => verifyFamily(cheats, { ...inspection, check: 0 }, { seedsPerLevel: 2, examples: [] })).toThrow(/no-touch/);
  });
  it("la familia que empieza en blanco pasa con la jugada de comprobar", () => {
    expect(verifyFamily(ladder(), { ...inspection, check: 0 }, { seedsPerLevel: 2, examples: [] }).cases).toBe(20);
  });
});
