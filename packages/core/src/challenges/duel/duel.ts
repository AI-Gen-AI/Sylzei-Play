/**
 * El duelo de los puentes (3.6.5.04, AC-203): reglas del motor, sin pantalla.
 * Contrato: `docs/specs/v0.7/duelo.md`. Los sitios son 1 a 5; las orillas, 0 y 6, siempre sostienen.
 */

export type Que = "m" | "p";
export type Sitio = 1 | 2 | 3 | 4 | 5;
export type Prueba = "C0" | "C1" | "C2" | "C3" | "B2" | "B3" | "L";

export interface Apoyo {
  readonly sitio: Sitio;
  readonly que: Que;
}

/** Un puente es lo que hay puesto. `fijo` es el pilar antiguo: piedra que ya estaba en el río. */
export interface Puente {
  readonly apoyos: readonly Apoyo[];
  readonly fijo?: Sitio;
}

/** Lo que cae: el tramo entre dos apoyos, contando orillas. */
export interface Tramo {
  readonly desde: number;
  readonly hasta: number;
}

export interface Resultado {
  readonly aguanta: boolean;
  /** Los tramos que caen. */
  readonly caen: readonly Tramo[];
  /** Los sitios cuyos apoyos caen. Las orillas nunca caen: sostienen siempre. */
  readonly apoyos: readonly number[];
}

/** Lo que pide cada prueba: el carro con cristales, la barca o la lluvia. */
export const PRUEBAS: readonly Prueba[] = ["C0", "C1", "C2", "C3", "B2", "B3", "L"];
/** Hueco máximo que aguanta el carro con 0, 1, 2 o 3 cristales. */
const AGUANTA_CARRO: Readonly<Record<string, number>> = { C0: 4, C1: 4, C2: 3, C3: 2 };
/** Anchura de cada barca. */
const ANCHO_BARCA: Readonly<Record<string, number>> = { B2: 2, B3: 3 };
/** Sitios que la lluvia se lleva si hay madera. */
const LLUVIA = [2, 3, 4] as const;

const ORDEN = (a: number, b: number) => a - b;

/** Los sitios que sostienen, orillas incluidas, sin repetir y en orden. */
function sostenes(p: Puente): number[] {
  const sitios = new Set<number>([0, 6]);
  for (const a of p.apoyos) sitios.add(a.sitio);
  if (p.fijo) sitios.add(p.fijo);
  return [...sitios].sort(ORDEN);
}

/** Los huecos del puente: la distancia entre dos sostenes vecinos, orillas incluidas. */
export function huecos(p: Puente): number[] {
  const s = sostenes(p);
  return s.slice(1).map((sitio, i) => sitio - s[i]!);
}

/** Los apoyos que se van con un tramo: los de sus dos extremos, sin contar las orillas. */
const apoyosDe = (t: Tramo): number[] => [t.desde, t.hasta].filter((sitio) => sitio >= 1 && sitio <= 5);

/** Los huecos con su tramo, para saber qué cae. */
function tramos(p: Puente): Tramo[] {
  const s = sostenes(p);
  return s.slice(1).map((sitio, i) => ({ desde: s[i]!, hasta: sitio }));
}

/** El pilar antiguo estorba: si hay un apoyo encima, el puente no vale. */
function estorba(p: Puente): boolean {
  return p.fijo !== undefined && p.apoyos.some((a) => a.sitio === p.fijo);
}

/**
 * Si el puente aguanta la prueba y, si no, qué tramos caen. No mira de quién es el puente:
 * las mismas reglas para el del niño y el del rival.
 */
export function check(p: Puente, prueba: Prueba): Resultado {
  // El pilar estorbado no es un fallo de una prueba: el puente no vale. No se cae nada por la prueba.
  if (estorba(p)) return { aguanta: false, caen: tramos(p), apoyos: [] };
  const hs = huecos(p);

  if (prueba in AGUANTA_CARRO) {
    const tope = AGUANTA_CARRO[prueba]!;
    const i = hs.findIndex((h) => h > tope);
    return i < 0 ? { aguanta: true, caen: [], apoyos: [] } : { aguanta: false, caen: [tramos(p)[i]!], apoyos: apoyosDe(tramos(p)[i]!) };
  }

  if (prueba in ANCHO_BARCA) {
    const ancho = ANCHO_BARCA[prueba]!;
    const mayor = Math.max(...hs);
    if (mayor >= ancho) return { aguanta: true, caen: [], apoyos: [] };
    const i = hs.indexOf(mayor);
    return { aguanta: false, caen: [tramos(p)[i]!], apoyos: apoyosDe(tramos(p)[i]!) };
  }

  // Lluvia: se lleva la madera de los sitios 2, 3 y 4, y lo que sostenía.
  const mojadas = p.apoyos.filter((a) => a.que === "m" && (LLUVIA as readonly number[]).includes(a.sitio));
  if (!mojadas.length) return { aguanta: true, caen: [], apoyos: [] };
  const s = sostenes(p);
  const caen = mojadas.map((a) => {
    const i = s.indexOf(a.sitio);
    return { desde: s[i - 1] ?? 0, hasta: s[i + 1] ?? 6 };
  });
  return { aguanta: false, caen, apoyos: mojadas.map((a) => a.sitio) };
}
