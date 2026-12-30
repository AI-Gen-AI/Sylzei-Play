/**
 * Los veinte siguientes duelos, propuesta de Desarrollo para que Dirección la revise antes de dibujar
 * nada (contrato `docs/specs/v0.7/duelo.md`, «Los veinte siguientes»).
 *
 * 11 a 20 · Prever: se construye el puente, se enseña una prueba y hay que decir qué tramo caerá (o que
 * no cae ninguno). Entra el viento. Fallar la previsión no hace perder.
 * 21 a 30 · Distinguir: dos puentes que aguantan casi lo mismo y una sola prueba para saber cuál cumple
 * el cartel. Se elige la que los separa.
 */
import type { Apoyo, Prueba, Sitio } from "./duel.js";

export interface PiezasDuelo {
  readonly m: number;
  readonly p: number;
}

export interface NivelPrever {
  readonly nivel: number;
  readonly pide: readonly Prueba[];
  readonly piezas: PiezasDuelo;
  readonly fijo?: Sitio;
  /** La prueba que se enseña para que el niño diga qué cae. */
  readonly ensenada: Prueba;
}

export interface NivelDistinguir {
  readonly nivel: number;
  readonly pide: readonly Prueba[];
  readonly a: readonly Apoyo[];
  readonly b: readonly Apoyo[];
  /** La prueba que los separa y dice cuál cumple el cartel. */
  readonly separa: Prueba;
}

const m = (sitio: Sitio): Apoyo => ({ sitio, que: "m" });
const p = (sitio: Sitio): Apoyo => ({ sitio, que: "p" });

export const NIVELES_PREVER: readonly NivelPrever[] = [
  { nivel: 11, pide: ["C2"], piezas: { m: 2, p: 0 }, ensenada: "C2" },
  { nivel: 12, pide: ["C3"], piezas: { m: 3, p: 0 }, ensenada: "C3" },
  { nivel: 13, pide: ["B2"], piezas: { m: 3, p: 0 }, ensenada: "B2" },
  { nivel: 14, pide: ["C2", "B2"], piezas: { m: 2, p: 1 }, ensenada: "B3" },
  { nivel: 15, pide: ["C3", "B2"], piezas: { m: 3, p: 0 }, fijo: 3, ensenada: "L" },
  { nivel: 16, pide: ["C2", "B3"], piezas: { m: 2, p: 0 }, fijo: 4, ensenada: "C1" },
  { nivel: 17, pide: ["C2", "L"], piezas: { m: 2, p: 1 }, ensenada: "L" },
  { nivel: 18, pide: ["C3", "B2", "L"], piezas: { m: 2, p: 1 }, fijo: 2, ensenada: "B3" },
  { nivel: 19, pide: ["C2", "B3", "L"], piezas: { m: 1, p: 1 }, fijo: 5, ensenada: "C0" },
  { nivel: 20, pide: ["C2", "B3"], piezas: { m: 3, p: 0 }, fijo: 3, ensenada: "L" },
];

export const NIVELES_DISTINGUIR: readonly NivelDistinguir[] = [
  { nivel: 21, pide: ["C2"], a: [m(2), m(4)], b: [m(1), m(5)], separa: "C2" },
  { nivel: 22, pide: ["C3"], a: [m(2), m(4)], b: [m(1), m(5)], separa: "C3" },
  { nivel: 23, pide: ["B3"], a: [m(1), m(5)], b: [m(2), m(4)], separa: "B3" },
  { nivel: 24, pide: ["C2", "L"], a: [m(2), m(4)], b: [p(2), p(4)], separa: "L" },
  { nivel: 25, pide: ["C2", "B2"], a: [m(2), m(4)], b: [m(1), m(2), m(3), m(4), m(5)], separa: "B2" },
  { nivel: 26, pide: ["C3", "B2"], a: [m(2), m(4)], b: [m(1), m(5)], separa: "C3" },
  { nivel: 27, pide: ["C3", "B2"], a: [m(2), m(4)], b: [m(1), m(5)], separa: "C3" },
  { nivel: 28, pide: ["C2", "L"], a: [p(2), p(4)], b: [m(2), m(4)], separa: "L" },
  { nivel: 29, pide: ["C3", "L"], a: [p(2), p(4)], b: [m(2), p(4)], separa: "L" },
  { nivel: 30, pide: ["C2", "B3"], a: [m(1), m(4)], b: [m(2), m(4)], separa: "B3" },
];
