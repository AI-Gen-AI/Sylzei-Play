import { expect, it } from "vitest";

import { check, type Apoyo, type Puente, type Sitio } from "../../src/challenges/duel/duel.js";
import { NIVELES_DUELO, type NivelDuelo } from "../../src/challenges/duel/duel-levels.js";

const SITIOS: readonly Sitio[] = [1, 2, 3, 4, 5];

/** Todas las colocaciones posibles con las piezas del nivel (que son un máximo). */
export function todas(n: NivelDuelo): Puente[] {
  const libres = SITIOS.filter((s) => s !== n.fijo);
  const salida: Puente[] = [];
  const recorre = (i: number, quedan: { m: number; p: number }, puestos: Apoyo[]) => {
    if (i === libres.length) {
      salida.push({ apoyos: puestos, ...(n.fijo ? { fijo: n.fijo } : {}) });
      return;
    }
    recorre(i + 1, quedan, puestos);
    if (quedan.m > 0) recorre(i + 1, { ...quedan, m: quedan.m - 1 }, [...puestos, { sitio: libres[i]!, que: "m" }]);
    if (quedan.p > 0) recorre(i + 1, { ...quedan, p: quedan.p - 1 }, [...puestos, { sitio: libres[i]!, que: "p" }]);
  };
  recorre(0, n.piezas, []);
  return salida;
}

export const medida = NIVELES_DUELO.map((n) => {
  const opciones = todas(n);
  const ganan = opciones.filter((p) => n.pide.every((prueba) => check(p, prueba).aguanta));
  return { nivel: n.nivel, opciones: opciones.length, ganan: ganan.length, tanto: Math.round((100 * ganan.length) / opciones.length) };
});

it("se mide qué parte de las colocaciones al azar gana en cada nivel", () => {
  // Los cuatro primeros son fáciles a propósito; del 7 en adelante no pasa de una de cada cinco.
  expect(medida.map((f) => f.tanto)).toEqual([50, 39, 11, 27, 42, 10, 18, 15, 19, 20]);
  for (const fila of medida.filter((f) => f.nivel >= 7)) expect(fila.tanto, `nivel ${fila.nivel}`).toBeLessThanOrEqual(20);
});
