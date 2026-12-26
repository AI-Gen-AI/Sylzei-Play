import type { Point } from "../content/torre/escenas.js";

export type Facing = "izquierda" | "derecha" | "arriba" | "abajo";
export const HERO_SPEED = .015; // Scene percentage per millisecond: 15% per second.
export const CAMERA_TIME = 400;
export const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));

export function facingOf([ax, ay]: Point, [bx, by]: Point, previous: Facing): Facing {
  const dx = bx - ax, dy = by - ay;
  if (!dx && !dy) return previous;
  return Math.abs(dx) >= Math.abs(dy) ? dx < 0 ? "izquierda" : "derecha" : dy < 0 ? "arriba" : "abajo";
}

export function cameraLeft(heroX: number, targetX: number, width: number, stage: number): number {
  // Never sacrifice the hero to aim at a distant goal; edge arrows cover distant destinations.
  const shift = clamp((targetX - heroX) * .5, -width * .19, width * .19);
  return clamp(heroX + shift - width / 2, 0, stage - width);
}

export function cameraFrame(from: number, to: number, elapsed: number, reduced: boolean): number {
  const step = Math.min(elapsed, 40);
  if (reduced || Math.abs(to-from) < .25) return to;
  const shift = (to-from) * (1 - Math.exp(-4 * step / CAMERA_TIME));
  return from + clamp(shift, -1.15 * step, 1.15 * step);
}

type Box = { x: number; y: number; width: number; height: number };
const intersects = (a: Box,b: Box) => Math.abs(a.x-b.x)*2 < a.width+b.width+8 && Math.abs(a.y-b.y)*2 < a.height+b.height+8;

/** Offscreen spots are not sticky. Only the current destination can become an edge arrow. */
export function labelPosition(anchor: Point, viewport: {width: number; height: number}, blockers: readonly Box[], isTarget: boolean) {
  const [x,y] = anchor, {width,height} = viewport;
  const side = x < 0 ? "left" : x > width ? "right" : null;
  if (side && !isTarget) return null;
  const box = { x: side === "left" ? 30 : side === "right" ? width - 30 : clamp(x, 61, width - 61), y, width: side ? 44 : 108, height: 44 };
  for (const shift of [0,-52,52,-104,104,-156,156,-208,208]) {
    const candidate = {...box, y: clamp(y + shift, 29, height - 29)};
    if (blockers.every(b => !intersects(b,candidate))) return {...candidate, side};
  }
  return null;
}
