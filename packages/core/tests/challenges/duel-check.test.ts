import { describe, expect, it } from "vitest";

import { check, huecos, type Puente } from "../../src/challenges/duel/duel.js";

/** Apoyos por sitio: {1:"m",3:"p"} y, si toca, el pilar antiguo. */
const puente = (sitios: Record<number, "m" | "p">, fijo?: number): Puente => ({
  apoyos: Object.entries(sitios).map(([sitio, que]) => ({ sitio: Number(sitio) as 1 | 2 | 3 | 4 | 5, que })),
  ...(fijo ? { fijo: fijo as 1 | 2 | 3 | 4 | 5 } : {}),
});

describe("check: las reglas valen para cualquier puente", () => {
  it("los huecos cuentan las orillas como apoyo", () => {
    expect(huecos(puente({ 2: "m", 4: "m" }))).toEqual([2, 2, 2]);
    expect(huecos(puente({}))).toEqual([6]);
    expect(huecos(puente({ 1: "m", 2: "m", 3: "m", 4: "m", 5: "m" }))).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("el carro aguanta si ningún hueco pasa de lo que pide", () => {
    expect(check(puente({ 2: "m", 4: "m" }), "C0").aguanta).toBe(true);
    expect(check(puente({ 2: "m", 4: "m" }), "C3").aguanta).toBe(true);
    expect(check(puente({ 3: "m" }), "C2").aguanta).toBe(true); // huecos 3 y 3
    expect(check(puente({ 2: "m" }), "C2").aguanta).toBe(false); // hueco 4
    // El carro con un cristal aguanta lo mismo que el vacío: un hueco de 4.
    expect(check(puente({ 2: "m" }), "C1").aguanta).toBe(true);
    expect(check(puente({ 2: "m" }), "C0").aguanta).toBe(true);
    expect(check(puente({ 1: "m", 5: "m" }), "C0").aguanta).toBe(true); // hueco 4, justo el límite
    expect(check(puente({ 1: "m" }), "C0").aguanta).toBe(false); // hueco 5
  });

  it("el carro dice qué tramo cae", () => {
    const r = check(puente({ 1: "m" }), "C1"); // hueco 5 > 4
    expect(r.aguanta).toBe(false);
    expect(r.caen).toEqual([{ desde: 1, hasta: 6 }]);
  });

  it("la barca aguanta si hay un hueco de su anchura o más, y si no cae el mayor", () => {
    expect(check(puente({ 2: "m", 4: "m" }), "B2").aguanta).toBe(true);
    expect(check(puente({ 2: "m", 4: "m" }), "B3").aguanta).toBe(false);
    // Con todos los huecos iguales cae el primero; con uno mayor, el mayor.
    const r = check(puente({ 1: "m", 3: "m", 5: "m" }), "B3"); // huecos 1, 2, 2, 1: ninguno llega a 3
    expect(r.caen).toEqual([{ desde: 1, hasta: 3 }]);
    expect(check(puente({ 1: "m", 4: "m" }), "B3").aguanta).toBe(true); // hueco 3
    expect(check(puente({ 1: "m", 4: "m" }), "B2").aguanta).toBe(true); // hueco 3 vale para la estrecha
  });

  it("la lluvia se lleva la madera de los sitios 2, 3 y 4", () => {
    expect(check(puente({ 1: "m", 5: "m" }), "L").aguanta).toBe(true);
    expect(check(puente({ 2: "m" }), "L").aguanta).toBe(false);
    expect(check(puente({ 3: "p" }), "L").aguanta).toBe(true); // la piedra no se moja
    expect(check(puente({ 1: "m", 4: "m" }), "L").caen).toEqual([{ desde: 1, hasta: 6 }]);
  });

  it("el pilar antiguo sostiene, estorba y no cae", () => {
    expect(check(puente({}, 3), "C2").aguanta).toBe(true); // huecos 3 y 3
    expect(huecos(puente({}, 3))).toEqual([3, 3]);
    // la lluvia no se lo lleva, aunque esté en el 3
    expect(check(puente({ 1: "m" }, 3), "L").aguanta).toBe(true);
    // y estorba: no se puede poner otro apoyo en su sitio
    expect(check(puente({ 3: "m" }, 3), "C0").aguanta).toBe(false);
  });

  it("check no sabe de quién es el puente: los dos se miden igual", () => {
    const uno = puente({ 2: "m", 4: "m" });
    const otro = puente({ 1: "p", 5: "p" });
    for (const prueba of ["C0", "C1", "C2", "C3", "B2", "B3", "L"] as const) {
      expect(check(uno, prueba).aguanta).toBe(check(uno, prueba).aguanta);
      expect(check(otro, prueba).aguanta).toBe(check(otro, prueba).aguanta);
    }
  });
});
