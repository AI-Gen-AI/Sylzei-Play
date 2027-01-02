export interface Vec2 {
  x: number;
  y: number;
}

export type Polygon = readonly Vec2[];

export type ExplorationFacing = "UP" | "DOWN" | "LEFT" | "RIGHT";

export type ExplorationInput = {
  x: number;
  y: number;
};

export type ExplorationObstacleKind = "STATIC" | "BARRIER";

export type ExplorationObstacle = {
  id: string;
  kind: ExplorationObstacleKind;
  polygon: Polygon;
  barrierId?: string;
  depthY?: number;
};

export type ExplorationBarrier = {
  id: string;
  name: string;
  requiredFlags: readonly string[];
};

export type ExplorationInteractableKind = "COLLECTIBLE" | "MECHANISM" | "PORTAL";

export type ExplorationInteractable = {
  id: string;
  kind: ExplorationInteractableKind;
  label: string;
  actionLabel: string;
  position: Vec2;
  proximityRadius: number;
  requiresFlags?: readonly string[];
  grantsFlags?: readonly string[];
  once?: boolean;
  depthY?: number;
};

export type ExplorationOccluder = {
  id: string;
  label?: string;
  polygon: Polygon;
  depthY: number;
};

export type ExplorationActorConfig = {
  radius: number;
  speed: number;
  displayHeight?: number;
};

export type ExplorationScene = {
  id: string;
  name: string;
  backgroundSrc?: string;
  bounds: {
    width: number;
    height: number;
  };
  walkablePolygons: readonly Polygon[];
  obstacles: readonly ExplorationObstacle[];
  barriers: readonly ExplorationBarrier[];
  interactables: readonly ExplorationInteractable[];
  occluders: readonly ExplorationOccluder[];
  spawn: Vec2;
  actor: ExplorationActorConfig;
};

type ExplorationSuccessEvent = {
  targetId: string;
  label: string;
  grantedFlags: readonly string[];
};

export type ExplorationInteractionEvent =
  | ({ type: "COLLECTED" } & ExplorationSuccessEvent)
  | ({ type: "ACTIVATED" } & ExplorationSuccessEvent)
  | ({ type: "PORTAL" } & ExplorationSuccessEvent)
  | {
      type: "BLOCKED";
      targetId: string | null;
      reason: "UNKNOWN_TARGET" | "OUT_OF_RANGE" | "ALREADY_USED" | "MISSING_FLAGS" | "OBSTRUCTED" | "PAUSED";
      missingFlags?: readonly string[];
    }
  | {
      type: "NONE";
      reason: "NO_TARGET" | "PAUSED";
    };

export type ExplorationLastInteraction = {
  targetId: string;
  type: "COLLECTED" | "ACTIVATED" | "PORTAL";
  label: string;
};

export type ExplorationState = {
  position: Vec2;
  velocity: Vec2;
  facing: ExplorationFacing;
  paused: boolean;
  elapsedSeconds: number;
  flags: readonly string[];
  collectedIds: readonly string[];
  activatedIds: readonly string[];
  blocked: boolean;
  revision: number;
  lastInteraction: ExplorationLastInteraction | null;
};

export type ExplorationProximity = {
  target: ExplorationInteractable;
  distance: number;
  canInteract: boolean;
  missingFlags: readonly string[];
};

export type ExplorationInteractionResult = {
  state: ExplorationState;
  event: ExplorationInteractionEvent;
};

export type ExplorationRenderKind = "OBSTACLE" | "INTERACTABLE" | "OCCLUDER" | "ACTOR";

export type ExplorationRenderLayer = "MIDGROUND" | "FOREGROUND";

export type ExplorationRenderItem = {
  id: string;
  kind: ExplorationRenderKind;
  depth: number;
  zIndex: number;
  layer: ExplorationRenderLayer;
};

export type ExplorationCamera = {
  x: number;
  y: number;
  width: number;
  height: number;
  zoom: number;
};

export type ExplorationViewport = {
  width: number;
  height: number;
};

export type ExplorationActorMotion = "idle" | "walk" | "interact" | "blocked";
