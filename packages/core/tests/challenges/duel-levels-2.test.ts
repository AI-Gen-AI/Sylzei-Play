import { describe, expect, it } from "vitest";

import { check, type Apoyo, type Prueba, type Puente, type Sitio } from "../../src/challenges/duel/duel.js";
import { NIVELES_DISTINGUIR, NIVELES_PREVER } from "../../src/challenges/duel/duel-levels-2.js";
import { cualCumple, pruebasQueSeparan } from "../../src/challenges/duel/duel-separa.js";
import { checkConViento, viento } from "../../src/challenges/duel/duel-viento.js";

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

describe("lo que pidió la revisión de Dirección del 02/01", () => {
  const puentePuesto = (n: (typeof NIVELES_PREVER)[number]): Puente => ({
    apoyos: n.puesto,
    ...(n.fijo ? { fijo: n.fijo } : {}),
  });

  it("11 a 20: se prevé un puente ya puesto, y «no cae nada» acierta en tres niveles como mucho", () => {
    const nada = NIVELES_PREVER.filter((n) => checkConViento(puentePuesto(n), n.ensenada).aguanta);
    expect(nada.map((n) => n.nivel), "niveles cuya respuesta es «no cae nada»").toEqual([12, 16, 20]);
    expect(nada.length).toBeLessThanOrEqual(3);
  });

  it("11 a 20: el viento decide en cuatro niveles o más", () => {
    // Decide cuando se lleva tablas del puente que se enseña: sin viento, la respuesta sería otra.
    const deciden = NIVELES_PREVER.filter((n) => viento(puentePuesto(n)).length > 0);
    expect(deciden.map((n) => n.nivel), "niveles en los que el viento decide").toEqual([11, 13, 17, 18]);
    expect(deciden.length).toBeGreaterThanOrEqual(4);
  });

  it("21 a 30: diez parejas distintas, cada lado bueno cinco veces y nunca más de dos seguidas", () => {
    const pareja = (n: (typeof NIVELES_DISTINGUIR)[number]) =>
      [n.a, n.b].map((lado) => lado.map((a) => `${a.sitio}${a.que}`).sort().join("")).sort().join("|");
    expect(new Set(NIVELES_DISTINGUIR.map(pareja)).size, "parejas distintas").toBe(10);
    const gana = (n: (typeof NIVELES_DISTINGUIR)[number], lado: readonly Apoyo[]) =>
      n.pide.every((q) => check({ apoyos: lado }, q).aguanta);
    const quien = NIVELES_DISTINGUIR.map((n) => (gana(n, n.a) ? "a" : "b"));
    expect(quien.filter((q) => q === "a").length, "niveles que gana el puente A").toBe(5);
    expect(quien.filter((q) => q === "b").length, "niveles que gana el puente B").toBe(5);
    let seguidas = 1;
    for (let i = 1; i < quien.length; i++) {
      seguidas = quien[i] === quien[i - 1] ? seguidas + 1 : 1;
      expect(seguidas, `nivel ${NIVELES_DISTINGUIR[i]!.nivel}: ${seguidas} seguidas del mismo lado`).toBeLessThanOrEqual(2);
    }
  });
});
