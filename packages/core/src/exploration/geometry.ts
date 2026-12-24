import type { Polygon, Vec2 } from "./types.js";

const EPSILON = 1e-9;

export function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

export function subtract(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

export function scale(v: Vec2, factor: number): Vec2 {
  return { x: v.x * factor, y: v.y * factor };
}

export function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

export function length(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

export function distance(a: Vec2, b: Vec2): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function normalize(v: Vec2): Vec2 {
  const magnitude = length(v);
  if (magnitude <= EPSILON) return { x: 0, y: 0 };
  return { x: v.x / magnitude, y: v.y / magnitude };
}

export function pointOnSegment(point: Vec2, a: Vec2, b: Vec2): boolean {
  const ab = subtract(b, a);
  const ap = subtract(point, a);
  const cross = ab.x * ap.y - ab.y * ap.x;
  if (Math.abs(cross) > 1e-7) return false;
  const projected = dot(ap, ab);
  const squaredLength = dot(ab, ab);
  return projected >= -1e-7 && projected <= squaredLength + 1e-7;
}

export function pointInPolygon(point: Vec2, polygon: Polygon): boolean {
  if (polygon.length < 3) return false;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    if (pointOnSegment(point, a, b)) return true;
  }
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i]!;
    const b = polygon[j]!;
    const crosses = (a.y > point.y) !== (b.y > point.y);
    if (!crosses) continue;
    const boundaryX = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
    if (point.x < boundaryX) inside = !inside;
  }
  return inside;
}

export function distanceToSegment(point: Vec2, a: Vec2, b: Vec2): number {
  const ab = subtract(b, a);
  const squaredLength = dot(ab, ab);
  if (squaredLength <= EPSILON) return distance(point, a);
  const t = clamp(dot(subtract(point, a), ab) / squaredLength, 0, 1);
  return distance(point, add(a, scale(ab, t)));
}

export function distanceToPolygonBoundary(point: Vec2, polygon: Polygon): number {
  if (polygon.length === 0) return Number.POSITIVE_INFINITY;
  let minimum = Number.POSITIVE_INFINITY;
  for (let i = 0; i < polygon.length; i++) {
    const a = polygon[i]!;
    const b = polygon[(i + 1) % polygon.length]!;
    minimum = Math.min(minimum, distanceToSegment(point, a, b));
  }
  return minimum;
}

export function circleContainedInPolygon(center: Vec2, radius: number, polygon: Polygon): boolean {
  if (radius < 0 || polygon.length < 3) return false;
  if (!pointInPolygon(center, polygon)) return false;
  return distanceToPolygonBoundary(center, polygon) >= radius - 1e-7;
}

export function circleIntersectsPolygon(center: Vec2, radius: number, polygon: Polygon): boolean {
  if (radius < 0 || polygon.length < 3) return false;
  if (pointInPolygon(center, polygon)) return true;
  return distanceToPolygonBoundary(center, polygon) <= radius;
}

export function polygonMaxY(polygon: Polygon): number {
  let maximum = Number.NEGATIVE_INFINITY;
  for (const point of polygon) maximum = Math.max(maximum, point.y);
  return Number.isFinite(maximum) ? maximum : 0;
}
