import type { TeachCase, TeachFeature, TeachPiece, TeachPlace, TeachTray } from "@sylzei/content-schemas";

export interface TeachSorted { readonly piece: TeachPiece; readonly tray: TeachTray }

export const homeTray = (piece: TeachPiece, target: TeachFeature): TeachTray => (piece[target] === 0 ? "LEFT" : "RIGHT");

/** Rasgos que explican todo lo visto: ninguno de sus valores aparece en las dos bandejas. */
export function ideasLeft(features: readonly TeachFeature[], seen: readonly TeachSorted[]): TeachFeature[] {
  return features.filter((f) => {
    const left = new Set(seen.filter((s) => s.tray === "LEFT").map((s) => s.piece[f]));
    return !seen.some((s) => s.tray === "RIGHT" && left.has(s.piece[f]));
  });
}

/** Dónde caerá una pieza según lo visto. Si las ideas no se ponen de acuerdo, o es un valor nuevo, no se puede saber. */
export function predict(features: readonly TeachFeature[], seen: readonly TeachSorted[], piece: TeachPiece): TeachPlace {
  let place: TeachPlace | null = null;
  for (const f of ideasLeft(features, seen)) {
    const says = seen.find((s) => s.piece[f] === piece[f])?.tray ?? "UNSURE";
    if (says === "UNSURE" || (place && says !== place)) return "UNSURE";
    place = says;
  }
  return place ?? "UNSURE";
}

/** Lo que la máquina ha entendido con unos ejemplos. Con varias ideas se queda con la primera que no es la nuestra. */
export function learned(c: TeachCase, seen: readonly TeachSorted[]): TeachFeature {
  return ideasLeft(c.features, seen).find((f) => f !== c.target) ?? c.target;
}

/** Todos los grupos de ejemplos que solo dejan la idea buena. */
export function teachSolutions(c: Extract<TeachCase, { mode: "TEACH" }>): number[][] {
  const out: number[][] = [], n = c.pieces.length;
  const sorted = c.pieces.map((piece) => ({ piece, tray: homeTray(piece, c.target) }));
  const walk = (from: number, group: number[]) => {
    if (group.length === c.slots) {
      if (learned(c, group.map((i) => sorted[i]!)) === c.target) out.push(group);
      return;
    }
    for (let i = from; i < n; i++) walk(i + 1, [...group, i]);
  };
  walk(0, []);
  return out;
}
