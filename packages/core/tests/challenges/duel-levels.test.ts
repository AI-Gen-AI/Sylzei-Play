import { describe, expect, it } from "vitest";

import { check, type Apoyo, type Puente, type Sitio } from "../../src/challenges/duel/duel.js";
import { NIVELES_DUELO, type NivelDuelo } from "../../src/challenges/duel/duel-levels.js";

const SITIOS: readonly Sitio[] = [1, 2, 3, 4, 5];

/** Todas las formas de poner las piezas del nivel en los sitios libres, sin repetir sitio. */
export function colocaciones(n: NivelDuelo): Puente[] {
  const libres = SITIOS.filter((s) => s !== n.fijo);
  const salida: Puente[] = [];
  const recorre = (i: number, quedan: { m: number; p: number }, puestos: Apoyo[]) => {
    if (i === libres.length) {
      salida.push({ apoyos: puestos, ...(n.fijo ? { fijo: n.fijo } : {}) });
      return;
    }
    // sin apoyo en este sitio
    recorre(i + 1, quedan, puestos);
    if (quedan.m > 0) recorre(i + 1, { ...quedan, m: quedan.m - 1 }, [...puestos, { sitio: libres[i]!, que: "m" }]);
    if (quedan.p > 0) recorre(i + 1, { ...quedan, p: quedan.p - 1 }, [...puestos, { sitio: libres[i]!, que: "p" }]);
  };
  recorre(0, n.piezas, []);
  return salida;
}

const cumple = (p: Puente, n: NivelDuelo) => n.pide.every((prueba) => check(p, prueba).aguanta);
const soluciones = (n: NivelDuelo) => colocaciones(n).filter((p) => cumple(p, n));

describe("los diez primeros duelos", () => {
  it("el puente del rival aguanta siempre el carro vacío", () => {
    for (const n of NIVELES_DUELO) {
      expect(check({ apoyos: n.rival, ...(n.fijo ? { fijo: n.fijo } : {}) }, "C0").aguanta, `nivel ${n.nivel}`).toBe(true);
    }
  });

  it("el rival falla exactamente la prueba que dice la tabla, y ninguna más de las que se ofrecen", () => {
    for (const n of NIVELES_DUELO) {
      const puente: Puente = { apoyos: n.rival, ...(n.fijo ? { fijo: n.fijo } : {}) };
      const falla = n.pide.filter((prueba) => !check(puente, prueba).aguanta);
      // Igualdad, no contención: si el rival falla además otra prueba, la tabla miente.
      if (n.rivalFalla === null) expect(falla, `nivel ${n.nivel}`).toEqual([]);
      else expect(falla, `nivel ${n.nivel}`).toEqual([n.rivalFalla]);
    }
  });

  it("cada nivel se puede ganar de dos formas o más con las piezas que da", () => {
    for (const n of NIVELES_DUELO) {
      expect(soluciones(n).length, `nivel ${n.nivel}`).toBeGreaterThanOrEqual(2);
    }
  });
});
