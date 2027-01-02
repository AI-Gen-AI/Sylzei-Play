import { describe, expect, it } from "vitest";
import {
  actorMotion,
  canOccupy,
  canTraverseExploration,
  circleContainedInPolygon,
  circleIntersectsPolygon,
  computeCamera,
  computeRenderOrder,
  createExplorationState,
  getOccludingIds,
  getProximityInteraction,
  getUnlockedBarrierIds,
  interactExploration,
  isActorOccluded,
  pointInPolygon,
  screenToWorld,
  setExplorationPaused,
  stepExploration,
  validateExplorationScene,
  worldToScreen,
  type ExplorationScene,
  type ExplorationState,
} from "../src/index.js";

const fixture: ExplorationScene = {
  id: "scene.test",
  name: "Escena de prueba",
  bounds: { width: 600, height: 400 },
  walkablePolygons: [
    [
      { x: 0, y: 0 },
      { x: 600, y: 0 },
      { x: 600, y: 400 },
      { x: 0, y: 400 },
    ],
  ],
  spawn: { x: 100, y: 200 },
  actor: { radius: 20, speed: 200 },
  obstacles: [
    {
      id: "rock",
      kind: "STATIC",
      polygon: [
        { x: 280, y: 160 },
        { x: 360, y: 160 },
        { x: 360, y: 240 },
        { x: 280, y: 240 },
      ],
    },
    {
      id: "gate_wall",
      kind: "BARRIER",
      barrierId: "gate",
      polygon: [
        { x: 430, y: 0 },
        { x: 450, y: 0 },
        { x: 450, y: 400 },
        { x: 430, y: 400 },
      ],
    },
  ],
  barriers: [{ id: "gate", name: "Compuerta", requiredFlags: ["gate_open"] }],
  interactables: [
    {
      id: "crystal",
      kind: "COLLECTIBLE",
      label: "Cristal de prueba",
      actionLabel: "Recoger cristal",
      position: { x: 180, y: 200 },
      proximityRadius: 50,
      grantsFlags: ["crystal"],
    },
    {
      id: "lever",
      kind: "MECHANISM",
      label: "Palanca de prueba",
      actionLabel: "Accionar palanca",
      position: { x: 390, y: 200 },
      proximityRadius: 50,
      requiresFlags: ["crystal"],
      grantsFlags: ["gate_open"],
    },
    {
      id: "portal",
      kind: "PORTAL",
      label: "Acceso de prueba",
      actionLabel: "Entrar",
      position: { x: 540, y: 200 },
      proximityRadius: 60,
      requiresFlags: ["gate_open"],
    },
  ],
  occluders: [
    {
      id: "arch",
      label: "Arco",
      depthY: 180,
      polygon: [
        { x: 120, y: 100 },
        { x: 240, y: 100 },
        { x: 240, y: 260 },
        { x: 120, y: 260 },
      ],
    },
  ],
};

function at(state: ExplorationState, x: number, y: number): ExplorationState {
  return { ...state, position: { x, y } };
}

describe("exploration geometry", () => {
  it("uses polygon containment rather than rectangular bounds", () => {
    const triangle = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 0, y: 100 },
    ];
    expect(pointInPolygon({ x: 10, y: 10 }, triangle)).toBe(true);
    expect(pointInPolygon({ x: 90, y: 90 }, triangle)).toBe(false);
    expect(circleContainedInPolygon({ x: 20, y: 20 }, 25, triangle)).toBe(false);
    expect(circleContainedInPolygon({ x: 20, y: 20 }, 5, triangle)).toBe(true);
    expect(circleIntersectsPolygon({ x: 55, y: 55 }, 8, triangle)).toBe(true);
    expect(circleIntersectsPolygon({ x: 55, y: 55 }, 5, triangle)).toBe(false);
  });

  it("rejects invalid spawn geometry and missing barrier references", () => {
    expect(() => validateExplorationScene(fixture)).not.toThrow();
    expect(() =>
      createExplorationState({ ...fixture, spawn: { x: 5, y: 5 } }),
    ).toThrow(/spawn/);
    expect(() =>
      createExplorationState({
        ...fixture,
        obstacles: [{ ...fixture.obstacles[1]!, barrierId: "missing" }],
      }),
    ).toThrow(/unknown barrier/);
  });
});

describe("exploration movement", () => {
  it("is independent of frame rate through delta time", () => {
    const initial = createExplorationState(fixture);
    const oneFrame = stepExploration(fixture, initial, { x: 1, y: 0 }, 1 / 30);
    const twoFrames = stepExploration(
      fixture,
      stepExploration(fixture, initial, { x: 1, y: 0 }, 1 / 60),
      { x: 1, y: 0 },
      1 / 60,
    );
    expect(twoFrames.position.x).toBeCloseTo(oneFrame.position.x, 8);
    expect(twoFrames.position.y).toBeCloseTo(oneFrame.position.y, 8);
    expect(oneFrame.position.x - initial.position.x).toBeCloseTo(200 / 30, 8);
  });

  it("normalizes diagonal input and never exceeds configured speed", () => {
    const initial = createExplorationState(fixture);
    const diagonal = stepExploration(fixture, initial, { x: 1, y: 1 }, 0.1);
    const moved = Math.hypot(
      diagonal.position.x - initial.position.x,
      diagonal.position.y - initial.position.y,
    );
    expect(moved).toBeCloseTo(20, 8);
    expect(actorMotion(diagonal)).toBe("walk");
  });

  it("respects the walkable polygon boundary and cannot tunnel through walls", () => {
    let state = createExplorationState(fixture);
    for (let i = 0; i < 180; i++) {
      state = stepExploration(fixture, state, { x: -1, y: 0 }, 1 / 60);
    }
    expect(state.position.x).toBeGreaterThanOrEqual(20 - 1e-6);
    expect(state.blocked).toBe(true);
    expect(actorMotion(state)).toBe("blocked");
    expect(canOccupy(fixture, state, { x: 5, y: 200 })).toBe(false);
    expect(canOccupy(fixture, state, { x: 21, y: 200 })).toBe(true);
  });

  it("slides along geometry while preventing obstacle penetration", () => {
    let state = at(createExplorationState(fixture), 30, 380);
    state = stepExploration(fixture, state, { x: 1, y: 1 }, 0.5);
    expect(state.position.x).toBeGreaterThan(90);
    expect(state.position.y).toBeCloseTo(380, 6);

    state = createExplorationState(fixture);
    for (let i = 0; i < 120; i++) {
      state = stepExploration(fixture, state, { x: 1, y: 0 }, 1 / 60);
    }
    expect(state.position.x).toBeLessThanOrEqual(260 + 1e-6);
    expect(state.position.x).toBeGreaterThan(250);
  });

  it("blocks the barrier until its required flag is acquired", () => {
    let state = createExplorationState(fixture);
    expect(canOccupy(fixture, state, { x: 460, y: 200 })).toBe(false);
    expect(getUnlockedBarrierIds(fixture, state)).toEqual([]);
    state = at(state, 180, 200);
    state = interactExploration(fixture, state).state;
    expect(state.flags).toContain("crystal");
    state = at(state, 390, 200);
    expect(interactExploration(fixture, state, "lever").event.type).toBe("ACTIVATED");
    state = interactExploration(fixture, state, "lever").state;
    expect(state.flags).toEqual(["crystal", "gate_open"]);
    expect(getUnlockedBarrierIds(fixture, state)).toEqual(["gate"]);
    expect(canOccupy(fixture, state, { x: 460, y: 200 })).toBe(true);
  });

  it("pauses movement and simulation time until resumed", () => {
    let state = createExplorationState(fixture);
    state = stepExploration(fixture, state, { x: 1, y: 0 }, 0.05);
    const paused = setExplorationPaused(state, true);
    const frozen = stepExploration(fixture, paused, { x: 1, y: 0 }, 1);
    expect(frozen).toBe(paused);
    expect(frozen.position).toEqual(paused.position);
    expect(frozen.elapsedSeconds).toBeCloseTo(0.05, 8);
    expect(actorMotion(frozen)).toBe("idle");
    const resumed = setExplorationPaused(frozen, false);
    const moved = stepExploration(fixture, resumed, { x: 1, y: 0 }, 0.1);
    expect(moved.position.x).toBeGreaterThan(resumed.position.x);
    expect(moved.elapsedSeconds).toBeCloseTo(0.15, 8);
  });
});

describe("exploration interaction and render state", () => {
  it("requires proximity and prerequisites, consumes collectibles once, and opens portals", () => {
    let state = createExplorationState(fixture);
    expect(getProximityInteraction(fixture, state)).toBeNull();
    expect(interactExploration(fixture, state, "crystal").event).toEqual({
      type: "BLOCKED",
      targetId: "crystal",
      reason: "OUT_OF_RANGE",
    });

    state = at(state, 140, 200);
    const near = getProximityInteraction(fixture, state);
    expect(near?.target.id).toBe("crystal");
    expect(near?.canInteract).toBe(true);
    const collected = interactExploration(fixture, state);
    expect(collected.event.type).toBe("COLLECTED");
    expect(collected.state.flags).toEqual(["crystal"]);
    expect(collected.state.collectedIds).toEqual(["crystal"]);
    expect(getProximityInteraction(fixture, collected.state)).toBeNull();
    const reused = interactExploration(fixture, collected.state, "crystal").event;
    expect(reused.type === "BLOCKED" && reused.reason).toBe("ALREADY_USED");

    state = at(collected.state, 390, 200);
    const locked = interactExploration(fixture, at(createExplorationState(fixture), 390, 200), "lever");
    expect(locked.event).toEqual({
      type: "BLOCKED",
      targetId: "lever",
      reason: "MISSING_FLAGS",
      missingFlags: ["crystal"],
    });
    const activated = interactExploration(fixture, state);
    expect(activated.event.type).toBe("ACTIVATED");
    expect(activated.state.flags).toEqual(["crystal", "gate_open"]);

    const portalState = at(activated.state, 500, 200);
    const portal = interactExploration(fixture, portalState, "portal");
    expect(portal.event.type).toBe("PORTAL");
    expect(portal.state.activatedIds).not.toContain("portal");
    expect(interactExploration(fixture, portal.state, "portal").event.type).toBe("PORTAL");

    const paused = setExplorationPaused(portalState, true);
    expect(interactExploration(fixture, paused).event).toEqual({ type: "NONE", reason: "PAUSED" });
  });

  it("orders depth and reports occlusion layers", () => {
    let state = at(createExplorationState(fixture), 150, 150);
    const orderBehind = computeRenderOrder(fixture, state);
    const actorBehind = orderBehind.find((item) => item.kind === "ACTOR")!;
    const archBehind = orderBehind.find((item) => item.kind === "OCCLUDER")!;
    expect(actorBehind.zIndex).toBeLessThan(archBehind.zIndex);
    expect(archBehind.layer).toBe("FOREGROUND");
    expect(getOccludingIds(fixture, state)).toEqual(["arch"]);
    expect(isActorOccluded(fixture, state)).toBe(true);

    state = at(state, 150, 220);
    const orderFront = computeRenderOrder(fixture, state);
    expect(orderFront.find((item) => item.kind === "ACTOR")!.zIndex).toBeGreaterThan(
      orderFront.find((item) => item.kind === "OCCLUDER")!.zIndex,
    );
    expect(isActorOccluded(fixture, state)).toBe(false);
  });

  it("computes a clamped follow camera and world-to-screen transforms", () => {
    const desktop = computeCamera(fixture, { x: 500, y: 300 }, { width: 1280, height: 720 });
    expect(desktop).toMatchObject({ x: 0, y: 62.5, width: 600, height: 337.5, zoom: 1 });
    const mobile = computeCamera(fixture, { x: 590, y: 390 }, { width: 390, height: 844 });
    expect(mobile.zoom).toBeCloseTo(1.65, 8);
    expect(mobile.x + mobile.width).toBeLessThanOrEqual(600 + 1e-6);
    expect(mobile.y + mobile.height).toBeLessThanOrEqual(400 + 1e-6);
    const point = { x: 300, y: 200 };
    const screen = worldToScreen(point, mobile, { width: 390, height: 219.375 });
    const roundTrip = screenToWorld(screen, mobile, { width: 390, height: 219.375 });
    expect(roundTrip.x).toBeCloseTo(point.x, 8);
    expect(roundTrip.y).toBeCloseTo(point.y, 8);
  });
});

describe("integration contract: swept touch and direct movement", () => {
  it("blocks an otherwise free chord and tangency with the circular footprint", () => {
    const state = createExplorationState(fixture);
    expect(canOccupy(fixture, state, { x: 390, y: 200 })).toBe(true);
    expect(canTraverseExploration(fixture, state, state.position, { x: 390, y: 200 })).toBe(false);
    expect(canTraverseExploration(fixture, state, { x: 270, y: 140 }, { x: 390, y: 140 })).toBe(false);
    expect(canTraverseExploration(fixture, state, { x: 270, y: 139 }, { x: 390, y: 139 })).toBe(true);
  });

  it("does not cross a concave exterior or leave the finite scene limits", () => {
    const scene = {...fixture, obstacles: [], walkablePolygons: [[
      {x:0,y:0},{x:600,y:0},{x:600,y:400},{x:350,y:400},{x:350,y:150},
      {x:250,y:150},{x:250,y:400},{x:0,y:400},
    ]]};
    const state = createExplorationState(scene);
    expect(canTraverseExploration(scene, state, state.position, { x: 400, y: 200 })).toBe(false);
    expect(canTraverseExploration(scene, state, state.position, { x: 100, y: 401 })).toBe(false);
    expect(canTraverseExploration(scene, state, state.position, { x: Number.NaN, y: 200 })).toBe(false);
  });

  it("caps long steps and preserves physical contact at arbitrarily small substeps", () => {
    const state = createExplorationState(fixture);
    const stepped = stepExploration(fixture, state, { x: 1, y: 0 }, 1e9);
    expect(stepped.elapsedSeconds).toBe(0.5);
    expect(stepped.position.x).toBeCloseTo(200);
    const tinyActor={...fixture,actor:{radius:0.01,speed:10000},obstacles:[{
      id:"thin",kind:"STATIC" as const,polygon:[{x:150.4,y:150},{x:150.45,y:150},{x:150.45,y:250},{x:150.4,y:250}],
    }]};
    const stopped=stepExploration(tinyActor,createExplorationState(tinyActor),{x:1,y:0},0.04);
    expect(stopped.blocked).toBe(true);
    expect(stopped.position.x).toBeLessThan(150.39);
  });

  it("uses wall visibility for actions even when the object is in range", () => {
    const scene={...fixture,interactables:[{...fixture.interactables[0]!,position:{x:300,y:200},proximityRadius:80}]};
    const state=at(createExplorationState(scene),250,200);
    expect(getProximityInteraction(scene,state)?.canInteract).toBe(false);
    expect(interactExploration(scene,state,"crystal")).toEqual({state,event:{type:"BLOCKED",targetId:"crystal",reason:"OBSTRUCTED"}});
  });

  it("a degenerate point edge does not make every point lie inside its polygon", () => {
    expect(pointInPolygon({x:500,y:390},[{x:0,y:0},{x:100,y:0},{x:0,y:100},{x:0,y:0}])).toBe(false);
  });
});
