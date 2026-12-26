import type { TrialPhase, TrialState } from "@sylzei/content-schemas";
import dibujo from "./puerta-dibujo.json";

const url = (id: string) => `/assets/environments/puerta/${id}.webp`;

/**
 * La puerta con doce luces y la sala, aprobadas por Presidencia el 26/12/2026. Va en % de la lámina
 * de la Torre y se pinta justo encima del suelo, por debajo de objetos y personajes. Todas las piezas
 * ocupan `layer`, en este orden: lo de dentro, las hojas y las gemas apagadas. Encima, `light`
 * centrada en cada posición de `lights` ([x, y, giro en grados]).
 */
export const DOOR = {
  ...(dibujo as unknown as {
    layer: { x: number; y: number; w: number; h: number };
    light: { w: number; h: number };
    lights: readonly (readonly [x: number, y: number, turn: number])[];
  }),
  files: { inside: url("inside"), leaf1: url("leaf-1"), leaf2: url("leaf-2"), gems: url("gems"), light: url("light") },
  /** La sala llena la pantalla sin deformarse, centrada en el héroe. En % de su propio dibujo. */
  room: { file: url("room"), width: 1600, height: 1000, hero: { x: 51.5, y: 93, height: 43 } },
} as const;

const WON: readonly TrialPhase[] = ["EXPLAIN", "ROOM", "EYES", "DONE"];

/** Cuántas luces brillan (las primeras de la lista) y cuántas hojas están abiertas. */
export function doorLook(door: "CLOSED" | "SINGING" | "CROSSED", trial?: TrialState | null): { lights: 0 | 6 | 12; leaves: 0 | 1 | 2 } {
  if (door === "CLOSED") return { lights: 0, leaves: 0 };
  if (door === "CROSSED" || (trial && WON.includes(trial.phase))) return { lights: 12, leaves: 2 };
  return trial?.leaf === 2 ? { lights: 6, leaves: 1 } : { lights: 12, leaves: 0 };
}
