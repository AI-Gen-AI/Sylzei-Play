import { describe, expect, it } from "vitest";

import { check, type Apoyo, type Puente } from "../../src/challenges/duel/duel.js";
import { checkConViento, viento } from "../../src/challenges/duel/duel-viento.js";
import { cualCumple, pruebasQueSeparan } from "../../src/challenges/duel/duel-separa.js";

const p = (sitios: Record<number, "m" | "p">, fijo?: number): Puente => ({
  apoyos: Object.entries(sitios).map(([sitio, que]) => ({ sitio: Number(sitio), que })) as Apoyo[],
  ...(fijo ? { fijo: fijo as 1 | 2 | 3 | 4 | 5 } : {}),
});

describe("el viento", () => {
  it("se lleva los huecos de 3 o más con madera en los dos lados", () => {
    // El hueco 1..6 es de 5, pero la orilla del 6 sostiene: el viento no se lo lleva.
    expect(viento(p({ 1: "m" }))).toEqual([]);
  });

  it("no se lleva nada si un lado es piedra o la orilla", () => {
    // 0..3 tiene la orilla en un lado: no se lo lleva.
    expect(viento(p({ 3: "m" }))).toEqual([]);
    // 1..4 con piedra en el 1: tampoco.
    expect(viento(p({ 1: "p", 4: "m" }))).toEqual([]);
    // 1..4 con madera en los dos: se lo lleva.
    expect(viento(p({ 1: "m", 4: "m" }))).toEqual([{ desde: 1, hasta: 4 }]);
  });

  it("con viento, el puente no aguanta aunque la prueba saliera bien", () => {
    expect(check(p({ 1: "m", 4: "m" }), "C0").aguanta).toBe(true);
    expect(checkConViento(p({ 1: "m", 4: "m" }), "C0").aguanta).toBe(false);
  });
});

describe("separar dos puentes", () => {
  const a = p({ 2: "m", 4: "m" }); // huecos 2, 2, 2
  const b = p({ 1: "m", 5: "m" }); // huecos 1, 4, 1

  it("dice qué pruebas separan a los dos", () => {
    // La barca estrecha la pasan los dos (a tiene huecos de 2 y b de 4), así que no separa.
    expect(pruebasQueSeparan(a, b)).toEqual(["C2", "C3", "B3", "L"]);
  });

  it("una prueba que pasan los dos no sirve para saber cuál cumple el cartel", () => {
    const r = cualCumple(a, b, "C0", ["C2"]);
    expect(r.sirve).toBe(false);
    expect(r.cumple).toBeNull();
  });

  it("la prueba que los separa dice cuál cumple el cartel", () => {
    expect(cualCumple(a, b, "C2", ["C2"])).toEqual({ sirve: true, cumple: "a" });
    expect(cualCumple(a, b, "B3", ["B3"])).toEqual({ sirve: true, cumple: "b" });
  });
});
