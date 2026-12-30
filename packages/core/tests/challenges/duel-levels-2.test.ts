import { describe, expect, it } from "vitest";

import { check, type Apoyo, type Prueba, type Puente, type Sitio } from "../../src/challenges/duel/duel.js";
import { NIVELES_DISTINGUIR, NIVELES_PREVER } from "../../src/challenges/duel/duel-levels-2.js";
import { cualCumple, pruebasQueSeparan } from "../../src/challenges/duel/duel-separa.js";
import { checkConViento } from "../../src/challenges/duel/duel-viento.js";

const SITIOS: readonly Sitio[] = [1, 2, 3, 4, 5];

describe("los niveles 11 a 20 (prever, con viento)", () => {
  it("cada uno se puede ganar de dos formas o más con el viento encima", () => {
    for (const n of NIVELES_PREVER) {
      const libres = SITIOS.filter((s) => s !== n.fijo);
      let ganan = 0;
      const recorre = (i: number, quedan: { m: number; p: number }, puestos: Apoyo[]) => {
        if (i === libres.length) {
          const puente: Puente = { apoyos: puestos, ...(n.fijo ? { fijo: n.fijo } : {}) };
          if (n.pide.every((q) => checkConViento(puente, q).aguanta)) ganan++;
          return;
        }
        recorre(i + 1, quedan, puestos);
        if (quedan.m > 0) recorre(i + 1, { ...quedan, m: quedan.m - 1 }, [...puestos, { sitio: libres[i]!, que: "m" }]);
        if (quedan.p > 0) recorre(i + 1, { ...quedan, p: quedan.p - 1 }, [...puestos, { sitio: libres[i]!, que: "p" }]);
      };
      recorre(0, n.piezas, []);
      expect(ganan, `nivel ${n.nivel}`).toBeGreaterThanOrEqual(2);
    }
  });
});

describe("los niveles 21 a 30 (distinguir dos puentes)", () => {
  it("los dos aguantan el carro vacío y solo uno cumple el cartel", () => {
    for (const n of NIVELES_DISTINGUIR) {
      const a: Puente = { apoyos: n.a }, b: Puente = { apoyos: n.b };
      expect(check(a, "C0").aguanta, `nivel ${n.nivel}: a`).toBe(true);
      expect(check(b, "C0").aguanta, `nivel ${n.nivel}: b`).toBe(true);
      const ganaA = n.pide.every((q) => check(a, q).aguanta);
      const ganaB = n.pide.every((q) => check(b, q).aguanta);
      expect(ganaA !== ganaB, `nivel ${n.nivel}: solo uno cumple el cartel`).toBe(true);
    }
  });

  it("la prueba que se elige los separa y dice cuál cumple el cartel", () => {
    for (const n of NIVELES_DISTINGUIR) {
      const a: Puente = { apoyos: n.a }, b: Puente = { apoyos: n.b };
      expect(pruebasQueSeparan(a, b), `nivel ${n.nivel}`).toContain(n.separa);
      expect(cualCumple(a, b, n.separa, n.pide).sirve, `nivel ${n.nivel}`).toBe(true);
    }
  });
});
