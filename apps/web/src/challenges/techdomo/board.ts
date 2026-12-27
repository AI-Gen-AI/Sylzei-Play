import type { TeachCase, TeachFeature, TeachPiece } from "@sylzei/content-schemas";

/** Los valores de cada rasgo, en el orden en que la máquina los nombra. Se dibujan, no se escriben. */
export const FEATURE_VALUES: Readonly<Record<TeachFeature, readonly string[]>> = {
  shape: ["redonda", "cuadrada", "triangular"],
  color: ["azul", "naranja", "rosa"],
  hole: ["sin agujero", "con agujero"],
  size: ["grande", "pequeña"],
  mark: ["lisa", "de rayas"],
};

/** Nombre accesible de una pieza. No es texto para el niño: la pantalla la dibuja. */
export function describePiece(piece: TeachPiece, features: readonly TeachFeature[]): string {
  return features.map((f) => FEATURE_VALUES[f][piece[f]]!).join(", ");
}

/** Lo que va dibujado en cada bandeja: el valor 0 a la izquierda y el 1 a la derecha. */
export function trayValues(c: TeachCase): readonly [string, string] {
  return [FEATURE_VALUES[c.target][0]!, FEATURE_VALUES[c.target][1]!];
}
