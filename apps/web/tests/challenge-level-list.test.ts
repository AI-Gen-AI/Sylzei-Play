import { describe, expect, it } from "vitest";
import { buildLevelGroups } from "../src/mechanics/challenges/level-groups.js";

describe("AC-170 · agrupar niveles para la pantalla", () => {
  it("representa todos los niveles hasta el máximo con el tramo actual identificado", () => {
    const view = buildLevelGroups(100, 73);
    expect(view.currentGroup).toBe(8);
    expect(view.groups).toHaveLength(10);
    expect(view.groups.flatMap(g => g.levels.map(l => l.number))).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
    expect(view.groups[7]?.levels.find(l => l.current)?.number).toBe(73);
  });
  it("los grupos parciales no inventan niveles ni un especial", () => {
    for (const total of [1, 6, 36]) {
      const view = buildLevelGroups(total, total);
      expect(view.groups.at(-1)?.levels.at(-1)).toEqual({ number: total, special: false, current: true });
      expect(view.groups.flatMap(g => g.levels.filter(l => l.special)).map(l => l.number))
        .toEqual(Array.from({ length: Math.floor(total / 10) }, (_, i) => (i + 1) * 10));
    }
  });
  it("rechaza total y nivel al margen del contrato en lugar de mostrar un estado incorrecto", () => {
    for (const [total, current] of [[0, 1], [101, 1], [6, 7], [6, 1.3]] as const) {
      expect(() => buildLevelGroups(total, current)).toThrow();
    }
  });
});
