import { describe, expect, it } from "vitest";
import { drawFair, drawFairPair, drawFairPot } from "../tools/difficulty-meter/meter.js";

// AC-194: lo que se dice, se ve. Todo rasgo que una frase nombra se distingue en el dibujo sin leer ni
// usar el lector: dos macetas que solo se diferencian en ese rasgo tienen que dibujarse distinto.
const BASE = { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" } as const;
const VALUES: readonly (readonly [string, string])[] = [
  ["agua", "mucho"], ["luz", "sol"], ["maceta", "azul"], ["sitio", "estante"],
];

describe("AC-194 · el par de Experimento justo se ve", () => {
  it.each(VALUES)("dos macetas que solo cambian %s se dibujan distinto", (id, value) => {
    const one = drawFairPair({ ...BASE }, { ...BASE });
    const two = drawFairPair({ ...BASE, [id]: value }, { ...BASE });
    expect(one).not.toBe(two);
    expect(drawFairPot("A", { ...BASE })).not.toBe(drawFairPot("A", { ...BASE, [id]: value }));
  });

  it("dos macetas iguales se dibujan igual", () => {
    expect(drawFairPair({ ...BASE }, { ...BASE })).toBe(drawFairPair({ ...BASE }, { ...BASE }));
  });

  it("el estante no oscurece la escena: el sitio se lee solo, sin parecer un cambio de luz", () => {
    const shelf = drawFairPot("A", { ...BASE, sitio: "estante" });
    const window = drawFairPot("A", { ...BASE, sitio: "ventana" });
    expect(shelf).toContain("#f4ecdf");
    expect(shelf).not.toContain("#5d4830");
    expect(window).not.toContain("#f4ecdf");
  });

  it("el dibujo no escribe ningún valor: se mira, no se lee", () => {
    for (const value of ["poco", "mucho", "sombra", "sol", "roja", "azul", "ventana", "estante"]) {
      expect(drawFairPot("A", { ...BASE })).not.toContain(value);
    }
    expect(drawFairPot("A", { ...BASE })).toContain("maceta A");
  });

  it("el caso del medidor usa el par dibujado", () => {
    const drawn = drawFair({ predict: true, rounds: [{ open: { a: { ...BASE }, b: { ...BASE, luz: "sol" } }, ask: { why: false, requires: { growth: "B" } } }] });
    expect(drawn).toContain("<svg");
    expect(drawn).toContain("maceta A");
    expect(drawn).toContain("maceta B");
  });
});
