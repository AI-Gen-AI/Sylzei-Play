import capas from "./escenas.json";

/**
 * Los dibujos de la Torre y los Jardines, separados en planos. Todo va en % del dibujo
 * completo, igual que los sitios del guion: juntas y sin moverse, las capas forman la lámina.
 */
export type Plane = "far" | "ground" | "object" | "near";
export type Point = readonly [number, number];
export interface SceneLayer {
  /** También es el nombre del archivo: `/assets/environments/{escena}/{id}.webp`. */
  id: string;
  plane: Plane;
  x: number; y: number; w: number; h: number;
  /** Altura a la que pisa un objeto suelto. Quien pisa más abajo está más cerca y tapa. */
  base?: number;
}
export interface Scene {
  /** Tamaño del dibujo, para reservar el hueco antes de que cargue. */
  width: number; height: number;
  layers: readonly SceneLayer[];
  /** Zonas por las que se camina. Se solapan, así que se puede ir de una a otra. */
  walk: readonly (readonly Point[])[];
  /** Altura del héroe, en % del dibujo, cuando pisa en `y`, y cuánto crece por cada 1 % que se acerca. */
  hero: { y: number; height: number; perUnit: number };
}
export const SCENES = capas as unknown as Record<"torre" | "jardines", Scene>;

/** Cuánto se mueve cada plano por cada 1 % que se mueve la cámara. Con «menos movimiento», cero. */
export const PARALLAX = { far: 0.05, near: 0.1 } as const;

export const heroHeight = ({ hero }: Scene, y: number): number => hero.height + (y - hero.y) * hero.perUnit;

/** Orden de pintado de una capa o de un personaje que pisa en `y`: el mayor tapa al menor. */
export function stackOrder(what: { plane?: Plane; base?: number; y?: number }): number {
  if (what.plane === "far") return 0;
  if (what.plane === "ground") return 1;
  if (what.plane === "near") return 2000;
  return 10 + Math.round((what.plane === "object" ? what.base! : what.y!) * 10);
}

const inside = (polygon: readonly Point[], [x, y]: Point): boolean => {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i]!, [bx, by] = polygon[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
export const isWalkable = (scene: Scene, point: Point): boolean => scene.walk.some((polygon) => inside(polygon, point));
