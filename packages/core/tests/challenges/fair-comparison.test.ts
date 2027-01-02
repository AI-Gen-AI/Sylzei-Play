import { describe, expect, it } from "vitest";
import { compareConditions } from "../../src/challenges/fair-experiment/compare-conditions.js";

const conditions = [
  { id: "b", options: ["0", "1"] }, { id: "a", options: ["0", "1"] }, { id: "c", options: ["0", "1", "2"] },
];
const base = { a: "0", b: "0", c: "0" };

describe("TC-157-E · comparación neutral", () => {
  it("distingue cero, una y varias condiciones sin atribuir resultados", () => {
    expect(compareConditions(conditions, base, { ...base })).toEqual({ kind: "unchanged", changed: [] });
    expect(compareConditions(conditions, base, { ...base, c: "2" })).toEqual({ kind: "one-difference", changed: ["c"] });
    expect(compareConditions(conditions, base, { ...base, b: "1", a: "1" })).toEqual({ kind: "confounded", changed: ["b", "a"] });
  });
  it("rechaza condiciones incompletas, inesperadas o ambiguas", () => {
    for (const other of [{ a: "0", b: "0" }, { ...base, x: "0" }, { ...base, a: "2" }]) {
      expect(() => compareConditions(conditions, base, other)).toThrow();
    }
    expect(() => compareConditions([...conditions, conditions[0]!], base, base)).toThrow();
    expect(() => compareConditions([{ id: "a", options: ["0", "0"] }], { a: "0" }, { a: "0" })).toThrow();
  });
  it("es conmutativo, conserva el orden de las condiciones y diferencia propiedades propias", () => {
    const other = { c: "2", a: "1", b: "1" };
    expect(compareConditions(conditions, base, other)).toEqual(compareConditions(conditions, other, base));
    expect(compareConditions(conditions, base, other).changed).toEqual(["b", "a", "c"]);
    expect(() => compareConditions([{ id: "a", options: ["0"] }], Object.create({ a: "0" }), { a: "0" })).toThrow();
    expect(compareConditions([{ id: "constructor", options: ["0", "1"] }], { constructor: "0" }, { constructor: "1" }).changed).toEqual(["constructor"]);
  });
});
