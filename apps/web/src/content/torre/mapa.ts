import type { Point } from "./escenas";
import mapa from "./mapa.json";

/**
 * El mundo visto desde arriba. Todo va en % del dibujo. El héroe se ve pequeño a propósito:
 * así el mundo parece grande. Techdomo, Torre y Jardines están en los tres claros de la lámina.
 */
export type PlaceId = "ciudadela" | "techdomo" | "torre" | "jardines";
export interface MapPlace {
  name: string;
  /** Donde llega el camino. */
  foot: Point;
  label: Point;
  /** Donde se para el héroe: al lado del edificio y por delante, para que no lo tape. */
  stand: Point;
  /** El edificio en pie: `/assets/environments/mapa/{id}.webp`. La Ciudadela ya está en el dibujo. */
  figure?: { x: number; y: number; w: number; h: number; ratio: number };
}
export interface WorldMap {
  width: number; height: number;
  heroHeight: number;
  zoom: { all: number; near: number; nearPortrait: number };
  places: Readonly<Record<PlaceId, MapPlace>>;
  /** El camino, en orden. `bend` dice cuánto se curva cada tramo. */
  path: readonly { to: PlaceId; bend?: Point }[];
  /** En pantalla se lee «Por descubrir» y la pista, nunca `name`. */
  unknown: readonly { id: string; name: string; x: number; y: number; hint: string }[];
}
export const WORLD = mapa as unknown as WorldMap;

export const spotOf = (id: PlaceId): Point => WORLD.places[id].foot;

const STEPS = 10;
/** Curva dibujada entre dos sitios seguidos: principio, punto que la dobla y final. */
export function curveTo(index: number): readonly [Point, Point, Point] {
  const { to, bend = [0, 0] } = WORLD.path[index]!, a = spotOf(WORLD.path[index - 1]!.to), b = spotOf(to);
  return [a, [(a[0] + b[0]) / 2 + bend[0], (a[1] + b[1]) / 2 + bend[1]], b];
}
/** Puntos por los que anda el héroe, sin salirse del camino dibujado. */
export function routeBetween(from: PlaceId, to: PlaceId): Point[] {
  const at = (id: PlaceId) => WORLD.path.findIndex((s) => s.to === id), i = at(from), j = at(to);
  if (i > j) return routeBetween(to, from).reverse();
  const route: Point[] = [spotOf(from)];
  for (let k = i + 1; k <= j; k++) {
    const [a, q, b] = curveTo(k);
    for (let n = 1; n < STEPS; n++) {
      const t = n / STEPS, u = 1 - t;
      route.push([u * u * a[0] + 2 * u * t * q[0] + t * t * b[0], u * u * a[1] + 2 * u * t * q[1] + t * t * b[1]]);
    }
    route.push(b);
  }
  return route;
}
