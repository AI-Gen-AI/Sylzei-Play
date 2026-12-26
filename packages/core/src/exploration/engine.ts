import {
  circleContainedInPolygon,
  circleIntersectsPolygon,
  clamp,
  distance,
  normalize,
  pointInPolygon,
  polygonMaxY,
  segmentDistanceToPolygonBoundary,
} from "./geometry.js";
import type {
  ExplorationActorMotion,
  ExplorationCamera,
  ExplorationFacing,
  ExplorationInput,
  ExplorationInteractable,
  ExplorationInteractionResult,
  ExplorationOccluder,
  ExplorationProximity,
  ExplorationRenderItem,
  ExplorationObstacle,
  ExplorationScene,
  ExplorationState,
  ExplorationViewport,
  Vec2,
} from "./types.js";

const ZERO: Vec2 = { x: 0, y: 0 };
const CAMERA_ASPECT = 16 / 9;
const MOBILE_CAMERA_MAX_WIDTH = 600;
const MOBILE_CAMERA_ZOOM = 1.65;
const MAX_SUBSTEP_RADIUS_FACTOR = 0.5;
const EPSILON = 1e-9;
const MAX_SIMULATION_STEP_SECONDS = 0.5;
const MAX_SUBSTEPS = 128;
const positiveFinite = (value: number) => Number.isFinite(value) && value > 0;
const finitePoint = (point: Vec2) => Number.isFinite(point.x) && Number.isFinite(point.y);
const polygonValid = (polygon: readonly Vec2[]) => polygon.length >= 3 && polygon.every(finitePoint);

function insideBounds(scene: ExplorationScene, point: Vec2): boolean {
  const {radius}=scene.actor;
  return finitePoint(point) && point.x >= radius && point.y >= radius &&
    point.x <= scene.bounds.width-radius && point.y <= scene.bounds.height-radius;
}

function mergeFlags(existing: readonly string[], additions: readonly string[] = []): string[] {
  const merged = [...existing];
  for (const flag of additions) {
    if (!merged.includes(flag)) merged.push(flag);
  }
  return merged;
}

function isOnce(target: ExplorationInteractable): boolean {
  return target.once ?? target.kind !== "PORTAL";
}

export function validateExplorationScene(scene: ExplorationScene): void {
  if (!scene.id || !scene.name) throw new Error("Exploration scene requires id and name");
  if (!positiveFinite(scene.bounds.width) || !positiveFinite(scene.bounds.height)) {
    throw new Error("Exploration scene bounds must be positive");
  }
  if (!positiveFinite(scene.actor.radius)) throw new Error("Actor radius must be positive");
  if (!positiveFinite(scene.actor.speed)) throw new Error("Actor speed must be positive");
  if (scene.walkablePolygons.length === 0) throw new Error("Exploration scene requires a walkable polygon");
  scene.walkablePolygons.forEach((polygon, index) => {
    if (!polygonValid(polygon)) throw new Error("Walkable polygon " + index + " needs at least three finite vertices");
  });

  const barrierIds = new Set<string>();
  for (const barrier of scene.barriers) {
    if (!barrier.id || barrierIds.has(barrier.id)) throw new Error("Duplicate or missing barrier id: " + barrier.id);
    barrierIds.add(barrier.id);
  }

  const ids = new Set<string>();
  const registerId = (kind: string, id: string) => {
    if (!id) throw new Error("Missing " + kind + " id");
    if (ids.has(id)) throw new Error("Duplicate exploration object id: " + id);
    ids.add(id);
  };

  for (const obstacle of scene.obstacles) {
    registerId("obstacle", obstacle.id);
    if (!polygonValid(obstacle.polygon)) throw new Error("Obstacle " + obstacle.id + " needs three vertices");
    if (obstacle.kind === "BARRIER" && (!obstacle.barrierId || !barrierIds.has(obstacle.barrierId))) {
      throw new Error("Obstacle " + obstacle.id + " references unknown barrier");
    }
  }
  for (const target of scene.interactables) {
    registerId("interactable", target.id);
    if (!target.label || !target.actionLabel) throw new Error("Interactable " + target.id + " needs labels");
    if (!positiveFinite(target.proximityRadius) || !finitePoint(target.position)) throw new Error("Interactable " + target.id + " needs proximity radius");
  }
  for (const occluder of scene.occluders) {
    registerId("occluder", occluder.id);
    if (!polygonValid(occluder.polygon)) throw new Error("Occluder " + occluder.id + " needs three vertices");
  }

  const spawnInside = scene.walkablePolygons.some((polygon) =>
    circleContainedInPolygon(scene.spawn, scene.actor.radius, polygon),
  );
  if (!spawnInside || !insideBounds(scene, scene.spawn)) throw new Error("Actor spawn is not fully inside the walkable geometry");
  const spawnBlocked = scene.obstacles.some((obstacle) =>
    circleIntersectsPolygon(scene.spawn, scene.actor.radius, obstacle.polygon),
  );
  if (spawnBlocked) throw new Error("Actor spawn intersects an obstacle");
  if (!Number.isFinite(scene.spawn.x) || !Number.isFinite(scene.spawn.y)) {
    throw new Error("Actor spawn coordinates must be finite");
  }
}

export function createExplorationState(scene: ExplorationScene): ExplorationState {
  validateExplorationScene(scene);
  return {
    position: { x: scene.spawn.x, y: scene.spawn.y },
    velocity: { ...ZERO },
    facing: "DOWN",
    paused: false,
    elapsedSeconds: 0,
    flags: [],
    collectedIds: [],
    activatedIds: [],
    blocked: false,
    revision: 0,
    lastInteraction: null,
  };
}

export function getUnlockedBarrierIds(scene: ExplorationScene, state: ExplorationState): string[] {
  return scene.barriers
    .filter((barrier) => barrier.requiredFlags.every((flag) => state.flags.includes(flag)))
    .map((barrier) => barrier.id);
}

function activeObstacles(scene: ExplorationScene, state: ExplorationState) {
  const unlocked = new Set(getUnlockedBarrierIds(scene, state));
  return scene.obstacles.filter((obstacle) => {
    if (obstacle.kind !== "BARRIER") return true;
    return !obstacle.barrierId || !unlocked.has(obstacle.barrierId);
  });
}

export function canOccupy(scene: ExplorationScene, state: ExplorationState, position: Vec2): boolean {
  if (!insideBounds(scene, position)) return false;
  const radius = scene.actor.radius;
  const inWalkable = scene.walkablePolygons.some((polygon) => circleContainedInPolygon(position, radius, polygon));
  if (!inWalkable) return false;
  return !activeObstacles(scene, state).some((obstacle) =>
    circleIntersectsPolygon(position, radius, obstacle.polygon),
  );
}

/** Checks the whole swept circular footprint, not only end points or samples. */
export function canTraverseExploration(scene: ExplorationScene, state: ExplorationState, start: Vec2, end: Vec2): boolean {
  return sweepClear(scene, activeObstacles(scene, state), start, end);
}

function crossesObstacle(start: Vec2, end: Vec2, radius: number, obstacle: ExplorationObstacle): boolean {
  return pointInPolygon(start, obstacle.polygon) || pointInPolygon(end, obstacle.polygon) ||
    segmentDistanceToPolygonBoundary(start, end, obstacle.polygon) <= radius;
}

function sweepClear(scene: ExplorationScene, obstacles: readonly ExplorationObstacle[], start: Vec2, end: Vec2): boolean {
  if (!insideBounds(scene, start) || !insideBounds(scene, end)) return false;
  const radius = scene.actor.radius;
  const insideOneWalkableArea = scene.walkablePolygons.some(polygon =>
    pointInPolygon(start, polygon) && pointInPolygon(end, polygon) &&
    segmentDistanceToPolygonBoundary(start, end, polygon) >= radius - 1e-7,
  );
  return insideOneWalkableArea && !obstacles.some(obstacle => crossesObstacle(start, end, radius, obstacle));
}

/** Uses the same active physical obstacles, but a sight line has no actor radius. */
export function hasExplorationLineOfSight(scene: ExplorationScene, state: ExplorationState, target: Vec2): boolean {
  return finitePoint(target) && !activeObstacles(scene, state).some(obstacle => crossesObstacle(state.position, target, 0, obstacle));
}

function facingForInput(input: Vec2, fallback: ExplorationFacing): ExplorationFacing {
  if (Math.abs(input.x) <= EPSILON && Math.abs(input.y) <= EPSILON) return fallback;
  if (Math.abs(input.x) >= Math.abs(input.y)) return input.x >= 0 ? "RIGHT" : "LEFT";
  return input.y >= 0 ? "DOWN" : "UP";
}

export function stepExploration(
  scene: ExplorationScene,
  state: ExplorationState,
  input: ExplorationInput,
  dtSeconds: number,
): ExplorationState {
  if (state.paused) return state;
  if (!Number.isFinite(dtSeconds) || dtSeconds <= 0) return state;

  const dt = Math.min(dtSeconds, MAX_SIMULATION_STEP_SECONDS);
  const rawX = Number.isFinite(input.x) ? input.x : 0;
  const rawY = Number.isFinite(input.y) ? input.y : 0;
  const magnitude = Math.hypot(rawX, rawY);
  const normalized = magnitude > 1 ? { x: rawX / magnitude, y: rawY / magnitude } : { x: rawX, y: rawY };
  const movingInput = Math.hypot(normalized.x, normalized.y) > EPSILON;
  const facing = facingForInput(normalized, state.facing);

  if (!movingInput) {
    return {
      ...state,
      velocity: { ...ZERO },
      facing,
      blocked: false,
      elapsedSeconds: state.elapsedSeconds + dt,
      revision: state.revision + 1,
    };
  }

  const totalDistance = scene.actor.speed * dt;
  const maxSubstep = Math.max(scene.actor.radius * MAX_SUBSTEP_RADIUS_FACTOR, 1);
  const substeps = Math.min(MAX_SUBSTEPS, Math.max(1, Math.ceil(totalDistance / maxSubstep)));
  const stepX = (normalized.x * totalDistance) / substeps;
  const stepY = (normalized.y * totalDistance) / substeps;

  const obstacles = activeObstacles(scene, state);
  let position = state.position;
  let blocked = false;
  for (let index = 0; index < substeps; index++) {
    const full = { x: position.x + stepX, y: position.y + stepY };
    if (sweepClear(scene, obstacles, position, full)) {
      position = full;
      continue;
    }
    const slideX = { x: position.x + stepX, y: position.y };
    const slideY = { x: position.x, y: position.y + stepY };
    if (Math.abs(stepX) > EPSILON && sweepClear(scene, obstacles, position, slideX)) {
      position = slideX;
      blocked = true;
    } else if (Math.abs(stepY) > EPSILON && sweepClear(scene, obstacles, position, slideY)) {
      position = slideY;
      blocked = true;
    } else {
      blocked = true;
    }
  }

  const dx = position.x - state.position.x;
  const dy = position.y - state.position.y;
  const moved = Math.hypot(dx, dy) > EPSILON;
  return {
    ...state,
    position,
    velocity: { x: dx / dt, y: dy / dt },
    facing,
    blocked: blocked || (!moved && movingInput),
    elapsedSeconds: state.elapsedSeconds + dt,
    revision: state.revision + 1,
  };
}

export function setExplorationPaused(state: ExplorationState, paused: boolean): ExplorationState {
  if (state.paused === paused) return state;
  return {
    ...state,
    paused,
    velocity: { ...ZERO },
    blocked: false,
    revision: state.revision + 1,
  };
}

function isConsumed(state: ExplorationState, target: ExplorationInteractable): boolean {
  if (!isOnce(target)) return false;
  return state.collectedIds.includes(target.id) || state.activatedIds.includes(target.id);
}

export function getProximityInteraction(
  scene: ExplorationScene,
  state: ExplorationState,
): ExplorationProximity | null {
  let nearest: ExplorationProximity | null = null;
  for (const target of scene.interactables) {
    if (isConsumed(state, target)) continue;
    const range = distance(state.position, target.position);
    if (range > target.proximityRadius) continue;
    if (nearest && range >= nearest.distance) continue;
    const missingFlags = (target.requiresFlags ?? []).filter((flag) => !state.flags.includes(flag));
    nearest = {
      target,
      distance: range,
      canInteract: missingFlags.length === 0 && !state.paused && hasExplorationLineOfSight(scene, state, target.position),
      missingFlags,
    };
  }
  return nearest;
}

export function interactExploration(
  scene: ExplorationScene,
  state: ExplorationState,
  targetId?: string,
): ExplorationInteractionResult {
  if (state.paused) {
    return { state, event: { type: "NONE", reason: "PAUSED" } };
  }
  let target: ExplorationInteractable | undefined;
  if (targetId !== undefined) {
    target = scene.interactables.find((candidate) => candidate.id === targetId);
    if (!target) {
      return { state, event: { type: "BLOCKED", targetId, reason: "UNKNOWN_TARGET" } };
    }
  } else {
    target = getProximityInteraction(scene, state)?.target;
    if (!target) return { state, event: { type: "NONE", reason: "NO_TARGET" } };
  }

  if (isConsumed(state, target)) {
    return { state, event: { type: "BLOCKED", targetId: target.id, reason: "ALREADY_USED" } };
  }
  if (distance(state.position, target.position) > target.proximityRadius) {
    return { state, event: { type: "BLOCKED", targetId: target.id, reason: "OUT_OF_RANGE" } };
  }
  if (!hasExplorationLineOfSight(scene, state, target.position)) {
    return { state, event: { type: "BLOCKED", targetId: target.id, reason: "OBSTRUCTED" } };
  }
  const missingFlags = (target.requiresFlags ?? []).filter((flag) => !state.flags.includes(flag));
  if (missingFlags.length > 0) {
    return {
      state,
      event: { type: "BLOCKED", targetId: target.id, reason: "MISSING_FLAGS", missingFlags },
    };
  }

  const grantedFlags = (target.grantsFlags ?? []).filter((flag) => !state.flags.includes(flag));
  const flags = mergeFlags(state.flags, grantedFlags);
  const type = target.kind === "COLLECTIBLE" ? "COLLECTED" : target.kind === "MECHANISM" ? "ACTIVATED" : "PORTAL";
  const nextState: ExplorationState = {
    ...state,
    flags,
    collectedIds:
      target.kind === "COLLECTIBLE" ? [...state.collectedIds, target.id] : state.collectedIds,
    activatedIds:
      target.kind !== "COLLECTIBLE" && isOnce(target)
        ? [...state.activatedIds, target.id]
        : state.activatedIds,
    velocity: { ...ZERO },
    lastInteraction: { targetId: target.id, type, label: target.label },
    revision: state.revision + 1,
  };
  return {
    state: nextState,
    event: { type, targetId: target.id, label: target.label, grantedFlags },
  };
}

export function computeRenderOrder(
  scene: ExplorationScene,
  state: ExplorationState,
): ExplorationRenderItem[] {
  const items: Omit<ExplorationRenderItem, "zIndex">[] = [];
  for (const obstacle of scene.obstacles) {
    items.push({
      id: obstacle.id,
      kind: "OBSTACLE",
      depth: obstacle.depthY ?? polygonMaxY(obstacle.polygon),
      layer: "MIDGROUND",
    });
  }
  for (const target of scene.interactables) {
    items.push({
      id: target.id,
      kind: "INTERACTABLE",
      depth: target.depthY ?? target.position.y,
      layer: "MIDGROUND",
    });
  }
  for (const occluder of scene.occluders) {
    items.push({
      id: occluder.id,
      kind: "OCCLUDER",
      depth: occluder.depthY,
      layer: "FOREGROUND",
    });
  }
  items.push({ id: "actor", kind: "ACTOR", depth: state.position.y, layer: "MIDGROUND" });

  const rank: Record<ExplorationRenderItem["kind"], number> = {
    OBSTACLE: 0,
    INTERACTABLE: 1,
    OCCLUDER: 2,
    ACTOR: 3,
  };
  items.sort((a, b) => a.depth - b.depth || rank[a.kind] - rank[b.kind] || a.id.localeCompare(b.id));
  return items.map((item, index) => ({ ...item, zIndex: index + 1 }));
}

export function getOccludingIds(scene: ExplorationScene, state: ExplorationState): string[] {
  return scene.occluders
    .filter((occluder: ExplorationOccluder) =>
      state.position.y < occluder.depthY && pointInPolygon(state.position, occluder.polygon),
    )
    .map((occluder) => occluder.id);
}

export function isActorOccluded(scene: ExplorationScene, state: ExplorationState): boolean {
  return getOccludingIds(scene, state).length > 0;
}

export function computeCamera(
  scene: ExplorationScene,
  focus: Vec2,
  viewport: ExplorationViewport,
): ExplorationCamera {
  const zoom = viewport.width <= MOBILE_CAMERA_MAX_WIDTH ? MOBILE_CAMERA_ZOOM : 1;
  let width = scene.bounds.width / zoom;
  let height = width / CAMERA_ASPECT;
  if (height > scene.bounds.height) {
    height = scene.bounds.height;
    width = height * CAMERA_ASPECT;
  }
  const x = clamp(focus.x - width / 2, 0, Math.max(0, scene.bounds.width - width));
  const y = clamp(focus.y - height / 2, 0, Math.max(0, scene.bounds.height - height));
  return { x, y, width, height, zoom };
}

export function worldToScreen(
  point: Vec2,
  camera: ExplorationCamera,
  viewport: ExplorationViewport,
): Vec2 {
  const scale = viewport.width / camera.width;
  return {
    x: (point.x - camera.x) * scale,
    y: (point.y - camera.y) * scale,
  };
}

export function screenToWorld(
  point: Vec2,
  camera: ExplorationCamera,
  viewport: ExplorationViewport,
): Vec2 {
  const scale = camera.width / viewport.width;
  return {
    x: camera.x + point.x * scale,
    y: camera.y + point.y * scale,
  };
}

export function actorMotion(state: ExplorationState): ExplorationActorMotion {
  if (state.paused) return "idle";
  if (state.blocked) return "blocked";
  if (Math.hypot(state.velocity.x, state.velocity.y) > EPSILON) return "walk";
  return "idle";
}

export function normalizedInput(input: ExplorationInput): Vec2 {
  return normalize(input);
}
