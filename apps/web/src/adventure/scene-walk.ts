import type { Point, Scene } from "../content/torre/escenas.js";

const inside = (polygon: readonly Point[], [x, y]: Point): boolean => {
  let hit = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const [ax, ay] = polygon[i]!, [bx, by] = polygon[j]!;
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
};
export const isWalkable = (scene: Scene, point: Point): boolean => scene.walk.some((polygon) => inside(polygon, point));

const initialGridStep = 4;
const epsilon = 1e-8;
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const diff = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1]];
const cross = (a: Point, b: Point) => a[0] * b[1] - a[1] * b[0];
const dot = (a: Point, b: Point) => a[0] * b[0] + a[1] * b[1];

/** Polygon membership is constant between edge crossings, including in overlapping polygons. */
export function staysInWalk(scene: Scene, from: Point, to: Point): boolean {
  if (!isWalkable(scene, from) || !isWalkable(scene, to)) return false;
  const v = diff(to, from), lengthSquared = dot(v, v);
  if (lengthSquared === 0) return true;
  const cuts = [0, 1];
  const add = (t: number) => { if (t > 0 && t < 1) cuts.push(t); };
  for (const polygon of scene.walk) for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!, b = polygon[(i + 1) % polygon.length]!;
    const edge = diff(b, a), av = diff(a, from), div = cross(v, edge);
    if (Math.abs(div) < epsilon) {
      if (Math.abs(cross(av, v)) < epsilon) {
        add(dot(av, v) / lengthSquared);
        add(dot(diff(b, from), v) / lengthSquared);
      }
    } else {
      const alongEdge = cross(av, v) / div;
      if (alongEdge >= -epsilon && alongEdge <= 1 + epsilon) add(cross(av, edge) / div);
    }
  }
  cuts.sort((a, b) => a - b);
  const on = (t: number) => isWalkable(scene, [from[0] + v[0] * t, from[1] + v[1] * t]);
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1]!, b = cuts[i]!;
    if (b !== a && !on((a + b) / 2)) return false;
    if (i < cuts.length - 1 && !on(b)) return false;
  }
  return true;
}

interface Waypoint { point: Point; links: number[] }
const waypointCache = new WeakMap<Scene, Map<number, Waypoint[]>>();
function grid(scene: Scene, step: number): Waypoint[] {
  const hit = waypointCache.get(scene) ?? new Map<number, Waypoint[]>();
  if (hit.has(step)) return hit.get(step)!;
  const points: Waypoint[] = [], cells = new Map<string, number>();
  for (let y = step / 2; y < 100; y += step) for (let x = step / 2; x < 100; x += step) {
    if (!isWalkable(scene, [x, y])) continue;
    cells.set(`${x},${y}`, points.length);
    points.push({ point: [x, y], links: [] });
  }
  for (const node of points) for (const dy of [-step, 0, step]) for (const dx of [-step, 0, step]) {
    if (dx === 0 && dy === 0) continue;
    const i = cells.get(`${node.point[0] + dx},${node.point[1] + dy}`);
    if (i !== undefined && staysInWalk(scene, node.point, points[i]!.point)) node.links.push(i);
  }
  hit.set(step, points);
  waypointCache.set(scene, hit);
  return points;
}

function search(scene: Scene, from: Point, to: Point, nodes: Waypoint[]): Point[] | null {
  // A*: the physical positions are connected only by legal straight segments.
  const costs = nodes.map(() => Infinity), cameFrom = nodes.map(() => -1);
  const remaining = new Set<number>();
  nodes.forEach(({ point }, index) => {
    if (staysInWalk(scene, from, point)) { costs[index] = distance(from, point); remaining.add(index); }
  });
  while (remaining.size) {
    let picked = -1, score = Infinity;
    for (const index of remaining) {
      const estimate = costs[index]! + distance(nodes[index]!.point, to);
      if (estimate < score) { score = estimate; picked = index; }
    }
    const node = nodes[picked]!;
    remaining.delete(picked);
    if (staysInWalk(scene, node.point, to)) {
      const backwards: Point[] = [to];
      for (let here = picked; here !== -1; here = cameFrom[here]!) backwards.push(nodes[here]!.point);
      backwards.push(from);
      return backwards.reverse();
    }
    for (const index of node.links) {
      const next = costs[picked]! + distance(node.point, nodes[index]!.point);
      if (next >= costs[index]!) continue;
      costs[index] = next;
      cameFrom[index] = picked;
      remaining.add(index);
    }
  }
  return null;
}

/** Points are scene percentages. No legal route means no move and no arrival. */
export function walkRoute(scene: Scene, from: Point, to: Point): readonly Point[] | null {
  if (!isWalkable(scene, from) || !isWalkable(scene, to)) return null;
  if (staysInWalk(scene, from, to)) return [from, to];
  const raw = search(scene, from, to, grid(scene, initialGridStep)) ?? search(scene, from, to, grid(scene, initialGridStep / 2));
  if (!raw) return null;
  const path = [from];
  for (let i = 0; i < raw.length - 1;) {
    let next = raw.length - 1;
    while (next > i + 1 && !staysInWalk(scene, raw[i]!, raw[next]!)) next--;
    path.push(raw[next]!);
    i = next;
  }
  return path;
}
