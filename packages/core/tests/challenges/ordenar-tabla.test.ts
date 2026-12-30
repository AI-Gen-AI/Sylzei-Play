import { describe, expect, it } from "vitest";
import * as ladder from "../../scripts/draft-order-ladder.mjs";

// AC-186: la tabla del tramo 1 se comprueba entera; ninguna fila se escribe a mano.
type Nivel = { level: number; cartas: { id: string }[]; respuesta: string[] };
const resumen = ladder.resumen as { niveles: number; ok: boolean; faltan: number[]; malas: number[]; problemas: string[]; historias: unknown[] };
const niveles = ladder.niveles as Nivel[];

describe("AC-186 · tabla de Ordenar las pruebas, tramo 1", () => {
  it("los diez niveles pasan el comprobador", () => {
    expect(resumen.niveles).toBe(10);
    expect(resumen.malas).toEqual([]);
    expect(resumen.faltan).toEqual([]);
    expect(resumen.ok).toBe(true);
  });

  it("seis historias con su propia causa, y ninguna estrategia ciega gana", () => {
    expect(resumen.historias).toHaveLength(6);
    expect(resumen.problemas).toEqual([]);
  });

  it("las cartas en la mesa no bajan dentro del tramo", () => {
    for (let i = 1; i < niveles.length; i++) {
      expect(niveles[i]!.cartas.length).toBeGreaterThanOrEqual(niveles[i - 1]!.cartas.length);
    }
  });
});
