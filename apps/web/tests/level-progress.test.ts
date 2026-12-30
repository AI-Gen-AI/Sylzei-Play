import { describe, expect, it } from "vitest";
import { bestAssistance, closedStretches, isSpecial, LEVELS_PER_FAMILY, openStretchesOf, stretchMeritKey, stretchOf, type LevelRow } from "../src/storage/level-progress.js";

const row = (level: number, done = true, assistance: "A0" | "A1" | "A2" = "A0"): LevelRow => ({
  slotId: "slot_1", hero: "max", familyId: "ordenes-caminos", level, done, assistance, attempts: 1,
});

describe("3.6.7.01 · avance por niveles", () => {
  it("agrupa en tramos de diez y marca el décimo como especial", () => {
    expect(stretchOf(1)).toBe(1);
    expect(stretchOf(10)).toBe(1);
    expect(stretchOf(11)).toBe(2);
    expect(stretchOf(LEVELS_PER_FAMILY)).toBe(10);
    expect([9, 10, 11].map(isSpecial)).toEqual([false, true, false]);
  });

  it("la ayuda que menos ayuda gana, y repetir con más ayuda no la baja", () => {
    expect(bestAssistance("A0", "A2")).toBe("A0");
    expect(bestAssistance("A2", "A0")).toBe("A0");
    expect(bestAssistance("A1", "A2")).toBe("A1");
    expect(bestAssistance("A2", "A2")).toBe("A2");
  });

  it("el primer tramo siempre está abierto y un especial abre el siguiente aunque falten niveles", () => {
    expect(openStretchesOf([])).toBe(1);
    expect(openStretchesOf([row(1), row(2), row(3)])).toBe(1);
    expect(openStretchesOf([row(10)])).toBe(2);
    expect(openStretchesOf([row(10), row(20)])).toBe(3);
    // Un tramo no se abre por tener niveles sueltos del tramo siguiente.
    expect(openStretchesOf([row(11), row(12), row(13)])).toBe(1);
    // Tampoco por saltarse un especial: la cadena se corta en el primero que falta.
    expect(openStretchesOf([row(10), row(30)])).toBe(2);
  });

  it("un nivel intentado y no pasado no abre nada y no cuenta como hecho", () => {
    expect(openStretchesOf([row(10, false)])).toBe(1);
    expect(openStretchesOf([row(1, false), row(2, false)])).toBe(1);
  });

  it("el último tramo de la familia no promete un tramo que no existe", () => {
    const all = Array.from({ length: LEVELS_PER_FAMILY / 10 }, (_, i) => row((i + 1) * 10));
    expect(openStretchesOf(all)).toBe(10);
  });

  it("solo paga el tramo cerrado, y su mérito es uno por héroe, familia y tramo", () => {
    expect(closedStretches([])).toEqual([]);
    expect(closedStretches([row(1), row(9)])).toEqual([]);
    expect(closedStretches([row(10)])).toEqual([1]);
    expect(closedStretches([row(10), row(20)])).toEqual([1, 2]);
    // Un tramo con niveles sueltos no está cerrado: falta su especial.
    expect(closedStretches([row(11), row(12)])).toEqual([]);
    expect(closedStretches([row(10), row(30)])).toEqual([1, 3]);
    // Un especial intentado y no pasado no cierra nada.
    expect(closedStretches([row(10, false)])).toEqual([]);
    // Los identificadores permanentes no admiten guiones: el segmento se limpia.
    expect(stretchMeritKey("ordenes-caminos", 2)).toBe("merit.tramo.ordenes_caminos.2");
    expect(stretchMeritKey("ordenes-caminos", 2)).not.toBe(stretchMeritKey("ordenes-caminos", 3));
  });
});
