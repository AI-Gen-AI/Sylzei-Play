/**
 * Los diez primeros duelos (contrato `docs/specs/v0.7/duelo.md`).
 * `pide` son las pruebas que el cartel exige; `sobran`, las que se ofrecen y no hacen falta.
 * `rival` son los apoyos del rival por sitio, y `fijo`, el pilar antiguo si el nivel lo trae.
 */
import type { Apoyo, Prueba, Sitio } from "./duel.js";

export interface Piezas {
  readonly m: number;
  readonly p: number;
}

export interface NivelDuelo {
  readonly nivel: number;
  readonly pide: readonly Prueba[];
  readonly sobran: readonly Prueba[];
  readonly piezas: Piezas;
  readonly fijo?: Sitio;
  readonly rival: readonly Apoyo[];
  /** La prueba en la que el rival falla. `null` cuando acierta todas. */
  readonly rivalFalla: Prueba | null;
}

const m = (sitio: Sitio): Apoyo => ({ sitio, que: "m" });
const p = (sitio: Sitio): Apoyo => ({ sitio, que: "p" });

export const NIVELES_DUELO: readonly NivelDuelo[] = [
  { nivel: 1, pide: ["C2"], sobran: [], piezas: { m: 2, p: 0 }, rival: [m(2)], rivalFalla: "C2" },
  { nivel: 2, pide: ["C3", "B2"], sobran: [], piezas: { m: 4, p: 0 }, rival: [m(1), m(2), m(3), m(4), m(5)], rivalFalla: "B2" },
  { nivel: 3, pide: ["C2", "L"], sobran: ["B2"], piezas: { m: 2, p: 1 }, rival: [m(3)], rivalFalla: "L" },
  { nivel: 4, pide: ["C3", "B2"], sobran: ["L"], piezas: { m: 3, p: 0 }, rival: [m(2), m(4)], rivalFalla: null },
  { nivel: 5, pide: ["C2", "B3"], sobran: ["L"], piezas: { m: 3, p: 0 }, rival: [m(2), m(4)], rivalFalla: "B3" },
  { nivel: 6, pide: ["C2", "B3", "L"], sobran: [], piezas: { m: 2, p: 1 }, rival: [m(2), m(5)], rivalFalla: "L" },
  { nivel: 7, pide: ["C2", "B3", "L"], sobran: [], piezas: { m: 2, p: 0 }, fijo: 4, rival: [p(2)], rivalFalla: "B3" },
  { nivel: 8, pide: ["C3", "B2", "L"], sobran: ["B3"], piezas: { m: 2, p: 1 }, fijo: 2, rival: [m(4)], rivalFalla: "L" },
  { nivel: 9, pide: ["C2", "B3", "L"], sobran: ["C3"], piezas: { m: 1, p: 1 }, fijo: 5, rival: [p(2)], rivalFalla: null },
  { nivel: 10, pide: ["C2", "B3", "L"], sobran: ["C3"], piezas: { m: 3, p: 0 }, fijo: 3, rival: [m(1), m(5)], rivalFalla: "B3" },
];
