/**
 * Los veinte siguientes duelos, propuesta de Desarrollo para que Dirección la revise antes de dibujar
 * nada (contrato `docs/specs/v0.7/duelo.md`, «Los veinte siguientes», revisión del 02/01/2027).
 *
 * 11 a 20 · Prever: lo que se prevé es un puente ya puesto (`puesto`), no el del niño. Se enseña una
 * prueba y hay que decir qué caerá, o que no cae ninguno. Entra el viento. Fallar no hace perder.
 * 21 a 30 · Distinguir: dos puentes que aguantan casi lo mismo y una sola prueba para saber cuál cumple
 * el cartel. Se elige la que los separa. Diez parejas distintas y el puente bueno, cinco veces en cada
 * lado.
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
  /** El puente que ya está puesto: sobre este se hace la previsión, no sobre el que monta el niño. */
  readonly puesto: readonly Apoyo[];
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
  { nivel: 11, pide: ["B3"], piezas: { m: 3, p: 1 }, puesto: [m(1), m(4)], ensenada: "C0" },
  { nivel: 12, pide: ["C0"], piezas: { m: 3, p: 1 }, fijo: 2, puesto: [m(1), m(3)], ensenada: "C1" },
  { nivel: 13, pide: ["C0", "B3"], piezas: { m: 2, p: 1 }, puesto: [m(1), m(5)], ensenada: "B2" },
  { nivel: 14, pide: ["C3"], piezas: { m: 3, p: 1 }, fijo: 4, puesto: [m(1), m(2)], ensenada: "B3" },
  { nivel: 15, pide: ["C0", "C3"], piezas: { m: 3, p: 1 }, fijo: 5, puesto: [p(1), m(2)], ensenada: "L" },
  { nivel: 16, pide: ["C1"], piezas: { m: 1, p: 1 }, fijo: 5, puesto: [m(1), p(2)], ensenada: "C2" },
  { nivel: 17, pide: ["C0", "C1"], piezas: { m: 3, p: 0 }, puesto: [m(2), m(5)], ensenada: "C2" },
  { nivel: 18, pide: ["B3", "L"], piezas: { m: 2, p: 1 }, puesto: [m(1), m(2), m(5)], ensenada: "C0" },
  { nivel: 19, pide: ["C1", "B3"], piezas: { m: 2, p: 1 }, fijo: 3, puesto: [p(1), p(2)], ensenada: "C3" },
  { nivel: 20, pide: ["B2", "B3"], piezas: { m: 2, p: 0 }, puesto: [m(1), p(3)], ensenada: "C0" },
];

export const NIVELES_DISTINGUIR: readonly NivelDistinguir[] = [
  { nivel: 21, pide: ["B3"], a: [m(2)], b: [p(2), p(4)], separa: "B3" },
  { nivel: 22, pide: ["C2"], a: [p(2)], b: [m(2), m(4)], separa: "C2" },
  { nivel: 23, pide: ["C0", "B3"], a: [m(4)], b: [m(1), p(2), p(4)], separa: "B3" },
  { nivel: 24, pide: ["C3"], a: [p(4)], b: [m(2), p(4)], separa: "C2" },
  { nivel: 25, pide: ["C1", "B3"], a: [m(1), m(2)], b: [p(1), p(2), p(4)], separa: "B3" },
  { nivel: 26, pide: ["C0", "C2"], a: [m(1), p(2)], b: [p(2), m(4)], separa: "C2" },
  { nivel: 27, pide: ["C2", "B3"], a: [m(3)], b: [m(1), p(3), p(4)], separa: "B3" },
  { nivel: 28, pide: ["C0", "C3"], a: [p(3)], b: [m(1), m(2), m(4)], separa: "C3" },
  { nivel: 29, pide: ["B2", "B3"], a: [p(1), m(2)], b: [m(1), m(2), p(4)], separa: "B3" },
  { nivel: 30, pide: ["C1", "C2"], a: [p(1), p(2)], b: [p(1), p(3), p(4)], separa: "C2" },
];
