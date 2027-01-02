import { describe, expect, it } from "vitest";

import { check, type Apoyo, type Prueba, type Sitio } from "../../src/challenges/duel/duel.js";
import { NIVELES_DUELO, type NivelDuelo } from "../../src/challenges/duel/duel-levels.js";
import { coloca, comprueba, empieza, puente, quita, siguiente } from "../../src/challenges/duel/duel-session.js";

const SITIOS: readonly Sitio[] = [1, 2, 3, 4, 5];

/** Una colocación que cumple el cartel del nivel, para poder jugarlo entero. */
function solucion(n: NivelDuelo): Apoyo[] {
  const libres = SITIOS.filter((s) => s !== n.fijo);
  const salida: Apoyo[][] = [];
  const recorre = (i: number, quedan: { m: number; p: number }, puestos: Apoyo[]) => {
    if (i === libres.length) {
      const p = { apoyos: puestos, ...(n.fijo ? { fijo: n.fijo } : {}) };
      if (n.pide.every((q) => check(p, q).aguanta)) salida.push(puestos);
      return;
    }
    recorre(i + 1, quedan, puestos);
    if (quedan.m > 0) recorre(i + 1, { ...quedan, m: quedan.m - 1 }, [...puestos, { sitio: libres[i]!, que: "m" }]);
    if (quedan.p > 0) recorre(i + 1, { ...quedan, p: quedan.p - 1 }, [...puestos, { sitio: libres[i]!, que: "p" }]);
  };
  recorre(0, n.piezas, []);
  const buena = salida.sort((a, b) => b.length - a.length)[0];
  if (!buena) throw Error(`nivel ${n.nivel} sin solución`);
  return buena;
}

describe("la partida seguida, del 1 al 10 y con un fallo por nivel", () => {
  it("se juega entera y en cada paso los apoyos son los puestos más el fijo, ni uno más", () => {
    let s = empieza(1);
    for (const n of NIVELES_DUELO) {
      expect(s.nivel.nivel, "el nivel que toca").toBe(n.nivel);
      for (const apoyo of solucion(n)) s = coloca(s, apoyo);
      expect(puente(s).apoyos.length, `nivel ${n.nivel}: apoyos puestos`).toBe(solucion(n).length);
      expect(puente(s).fijo, `nivel ${n.nivel}: el pilar es el del nivel`).toBe(n.fijo);
      // Un fallo por nivel: se prueba algo que el puente no aguanta y se ve caer.
      const fallo = (["C0", "C1", "C2", "C3", "B2", "B3", "L"] as const)
        .find((prueba) => !check(puente(s), prueba).aguanta);
      if (fallo) {
        const antes = puente(s).apoyos;
        const { sesion } = comprueba(s, fallo);
        s = sesion;
        expect(puente(s).apoyos, `nivel ${n.nivel}: al fallar no se pierde nada`).toEqual(antes);
        expect(s.intentos.length).toBe(1);
      }
      if (n.nivel < 10) s = siguiente(s);
    }
    expect(s.nivel.nivel).toBe(10);
  });

  it("el pilar antiguo no se queda en el nivel siguiente", () => {
    // En la muestra se escapaba: el pilar del 7 aparecía en el 8.
    let s = empieza(7);
    expect(puente(s).fijo).toBe(4);
    s = siguiente(s);
    expect(s.nivel.nivel).toBe(8);
    expect(puente(s).fijo).toBe(2);
    expect(puente(s).apoyos).toEqual([]);
  });

  it("no se puede poner un apoyo donde está el pilar ni gastar piezas que no hay", () => {
    let s = empieza(7); // 2 maderas y el pilar en el 4
    s = coloca(s, { sitio: 4, que: "m" });
    expect(puente(s).apoyos).toEqual([]);
    s = coloca(s, { sitio: 1, que: "m" });
    s = coloca(s, { sitio: 2, que: "m" });
    s = coloca(s, { sitio: 3, que: "m" }); // no queda madera
    expect(puente(s).apoyos.map((a) => a.sitio)).toEqual([1, 2]);
    s = coloca(s, { sitio: 5, que: "p" }); // no hay piedra
    expect(puente(s).apoyos.map((a) => a.sitio)).toEqual([1, 2]);
    s = quita(s, 1);
    expect(puente(s).apoyos.map((a) => a.sitio)).toEqual([2]);
  });
});
