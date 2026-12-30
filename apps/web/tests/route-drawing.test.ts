import { describe, expect, it } from "vitest";
import { drawRoute } from "../tools/difficulty-meter/meter.js";

// AC-194 en Órdenes: lo que las reglas nombran se ve. Dos tableros que solo se diferencian en la caja, en
// la meta o en hacia dónde mira la salida tienen que dibujarse distinto, y el carrito se ve con su
// dirección, no como un punto.
const BASE = { rows: ["E..*"], initial: [] as string[] };

describe("AC-194 · el tablero de Órdenes se ve", () => {
  it("dos tableros que solo cambian la caja se dibujan distinto", () => {
    expect(drawRoute({ ...BASE, rows: ["E..*"] })).not.toBe(drawRoute({ ...BASE, rows: ["E#.*"] }));
  });

  it("dos tableros que solo cambian la meta se dibujan distinto", () => {
    expect(drawRoute({ ...BASE, rows: ["E.*"] })).not.toBe(drawRoute({ ...BASE, rows: ["E*."] }));
  });

  it("dos tableros que solo cambian hacia dónde mira la salida se dibujan distinto", () => {
    const a = drawRoute({ ...BASE, rows: ["E..*"] });
    const b = drawRoute({ ...BASE, rows: ["S..*"] });
    const c = drawRoute({ ...BASE, rows: ["W..*"] });
    const d = drawRoute({ ...BASE, rows: ["N..*"] });
    expect(new Set([a, b, c, d]).size).toBe(4);
  });

  it("el carrito se ve con su dirección: cuatro rumbos, cuatro dibujos", () => {
    const at = { x: 1, y: 0 } as const;
    const drawn = (["N", "E", "S", "W"] as const).map((heading) => drawRoute({ ...BASE, cart: { ...at, heading } }));
    expect(new Set(drawn).size).toBe(4);
    expect(drawRoute({ ...BASE, cart: { x: 1, y: 0, heading: "E" } })).not.toBe(drawRoute({ ...BASE, cart: { x: 2, y: 0, heading: "E" } }));
  });

  it("dos tableros iguales se dibujan igual", () => {
    expect(drawRoute({ ...BASE })).toBe(drawRoute({ ...BASE }));
  });
});
