import { describe, expect, it } from "vitest";
import { resumen } from "../../scripts/draft-order-ladder.mjs";

// AC-186: la tabla de 30 niveles se comprueba entera; ninguna fila se escribe a mano.
describe("AC-186 · tabla de Ordenar las pruebas", () => {
  it("las 30 filas pasan el comprobador", () => {
    expect(resumen.niveles).toBe(30);
    expect(resumen.filasMal).toEqual([]);
    expect(resumen.ok).toBe(true);
  });

  it("ninguna estrategia ciega gana más de lo que da el azar", () => {
    expect(resumen.problemas).toEqual([]);
  });
});
