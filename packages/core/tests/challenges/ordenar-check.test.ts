import { describe, expect, it } from "vitest";
import { checkLevel, checkPredict, consistentOrders, contradiction } from "../../scripts/ordenar-check.mjs";

// AC-186: cada carta declara lo que se ve; el programa prueba todos los órdenes y el nivel solo vale si uno,
// y nada más que uno, no se contradice. Una carta sobra porque contradice algo que se ve en las otras.
type Sees = { thread: string; branch: string; who: string };
const card = (id: string, thread: string, branch: string, who: string) => ({ id, text: id, sees: { thread, branch, who } as Sees });

const historia = [
  card("ata", "tied", "on", "above"),
  card("suelta", "loose", "on", "above"),
  card("cuelga", "hanging", "on", "above"),
  card("apaga", "hanging", "off", "above"),
];

describe("AC-186 · comprobador de Ordenar las pruebas", () => {
  it("el camino de la historia se sostiene y no se puede desordenar", () => {
    expect(consistentOrders(historia)[0]).toEqual(["ata", "suelta", "cuelga", "apaga"]);
  });

  it("cambiar dos cosas a la vez se contradice", () => {
    expect(contradiction(card("x", "loose", "on", "above"), card("y", "hanging", "off", "above"))).not.toBeNull();
  });

  it("atar el hilo pide estar arriba y haberlo visto colgando", () => {
    expect(contradiction(card("x", "loose", "on", "above"), card("y", "tied", "on", "above"))).not.toBeNull();
    expect(contradiction(card("x", "hanging", "on", "above"), card("y", "tied", "on", "below"))).not.toBeNull();
    expect(contradiction(card("x", "hanging", "off", "above"), card("y", "tied", "off", "above"))).toBeNull();
  });

  it("la rama no se apaga con el hilo atado ni se enciende con el hilo suelto", () => {
    expect(contradiction(card("x", "tied", "on", "above"), card("y", "tied", "off", "above"))).not.toBeNull();
    expect(contradiction(card("x", "loose", "off", "above"), card("y", "loose", "on", "above"))).not.toBeNull();
  });

  it("una carta que sobra no cabe en ningún orden: el nivel se queda con uno", () => {
    const cards = [...historia.slice(0, 3), card("sobra", "hanging", "off", "below")];
    const result = checkLevel({ level: 1, cards, answer: ["ata", "suelta", "cuelga"], opening: "ata" });
    expect(result.longest).toEqual(["ata,suelta,cuelga"]);
    expect(result.ok).toBe(true);
  });

  it("una carta que solo cambia quién está no sigue a la anterior: el nivel no vale y lo dice", () => {
    const cards = [card("ata", "tied", "on", "above"), card("sube", "tied", "on", "below"), card("suelta", "loose", "on", "below")];
    const result = checkLevel({ level: 2, cards, answer: ["ata", "sube", "suelta"], opening: "ata" });
    expect(result.ok).toBe(false);
  });

  it("en predecir, de las cuatro cartas que se ofrecen solo una puede seguir", () => {
    const prefix = [card("cuelga", "hanging", "on", "above"), card("apaga", "hanging", "off", "above")];
    const options = [
      card("sigue", "tied", "off", "above"),
      card("no1", "loose", "on", "above"),
      card("no2", "hanging", "on", "above"),
      card("no3", "tied", "on", "above"),
    ];
    const result = checkPredict({ level: 21, prefix, options, answer: "sigue" });
    expect(result.fitting).toEqual(["sigue"]);
    expect(result.ok).toBe(true);
  });
});
