import { useCallback, useEffect, useRef, useState } from "react";
import {
  actorMotion,
  createExplorationState,
  getProximityInteraction,
  interactExploration,
  setExplorationPaused,
  stepExploration,
  type ExplorationActorMotion,
  type ExplorationInput,
  type ExplorationInteractionEvent,
  type ExplorationProximity,
  type ExplorationScene,
  type ExplorationState,
} from "@sylzei/core";

export type ExplorationDirection = "up" | "down" | "left" | "right";

export type ExplorationEngineOptions = {
  onPortal?: (event: Extract<ExplorationInteractionEvent, { type: "PORTAL" }>) => void;
};

export type ExplorationEngineController = {
  state: ExplorationState;
  proximity: ExplorationProximity | null;
  motion: ExplorationActorMotion;
  paused: boolean;
  lastEvent: ExplorationInteractionEvent | null;
  setDirectionHeld: (direction: ExplorationDirection, held: boolean) => void;
  nudge: (direction: ExplorationDirection) => void;
  interact: () => ExplorationInteractionEvent;
  togglePause: () => void;
  reset: () => void;
};

const MOVEMENT_KEYS = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD"]);
const DIRECTION_VECTORS: Record<ExplorationDirection, ExplorationInput> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const NUDGE_SECONDS = 0.18;

function isTextEntryTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT" || target.isContentEditable;
}

function inputFromHeld(keys: ReadonlySet<string>, directions: ReadonlySet<ExplorationDirection>): ExplorationInput {
  const left = keys.has("ArrowLeft") || keys.has("KeyA") || directions.has("left");
  const right = keys.has("ArrowRight") || keys.has("KeyD") || directions.has("right");
  const up = keys.has("ArrowUp") || keys.has("KeyW") || directions.has("up");
  const down = keys.has("ArrowDown") || keys.has("KeyS") || directions.has("down");
  return { x: (right ? 1 : 0) - (left ? 1 : 0), y: (down ? 1 : 0) - (up ? 1 : 0) };
}

export function useExplorationEngine(
  scene: ExplorationScene,
  options: ExplorationEngineOptions = {},
): ExplorationEngineController {
  const stateRef = useRef<ExplorationState>(createExplorationState(scene));
  const [state, setState] = useState<ExplorationState>(stateRef.current);
  const [lastEvent, setLastEvent] = useState<ExplorationInteractionEvent | null>(null);
  const lastEventRef = useRef<ExplorationInteractionEvent | null>(null);
  const pressedKeys = useRef<Set<string>>(new Set());
  const heldDirections = useRef<Set<ExplorationDirection>>(new Set());
  const onPortalRef = useRef(options.onPortal);
  onPortalRef.current = options.onPortal;

  const commit = useCallback((next: ExplorationState) => {
    stateRef.current = next;
    setState(next);
  }, []);

  const commitEvent = useCallback((event: ExplorationInteractionEvent | null) => {
    lastEventRef.current = event;
    setLastEvent(event);
  }, []);

  useEffect(() => {
    const fresh = createExplorationState(scene);
    pressedKeys.current.clear();
    heldDirections.current.clear();
    commit(fresh);
    commitEvent(null);
  }, [scene, commit, commitEvent]);

  const settleIfIdle = useCallback(() => {
    if (pressedKeys.current.size > 0 || heldDirections.current.size > 0) return;
    const current = stateRef.current;
    if (actorMotion(current) === "walk" || current.blocked || current.velocity.x !== 0 || current.velocity.y !== 0) {
      commit(stepExploration(scene, current, { x: 0, y: 0 }, 1 / 60));
    }
  }, [scene, commit]);

  useEffect(() => {
    let frame = 0;
    let lastTime = performance.now();
    let hadMovementInput = false;

    const tick = (now: number) => {
      const dt = Math.min(Math.max((now - lastTime) / 1000, 0), 0.05);
      lastTime = now;
      const input = inputFromHeld(pressedKeys.current, heldDirections.current);
      const moving = input.x !== 0 || input.y !== 0;

      if (moving) {
        if (lastEventRef.current) commitEvent(null);
        const next = stepExploration(scene, stateRef.current, input, dt);
        if (next !== stateRef.current) commit(next);
        hadMovementInput = true;
      } else if (hadMovementInput) {
        const settled = stepExploration(scene, stateRef.current, { x: 0, y: 0 }, 1 / 60);
        commit(settled);
        hadMovementInput = false;
      }
      frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [scene, commit, commitEvent]);

  const interact = useCallback((): ExplorationInteractionEvent => {
    const result = interactExploration(scene, stateRef.current);
    commit(result.state);
    commitEvent(result.event);
    if (result.event.type === "PORTAL") onPortalRef.current?.(result.event);
    return result.event;
  }, [scene, commit, commitEvent]);

  useEffect(() => {
    const clearInputs = () => {
      pressedKeys.current.clear();
      heldDirections.current.clear();
      settleIfIdle();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey || isTextEntryTarget(event.target)) return;
      if (MOVEMENT_KEYS.has(event.code)) {
        event.preventDefault();
        if (!event.repeat) pressedKeys.current.add(event.code);
        return;
      }
      if (event.code === "KeyE") {
        event.preventDefault();
        if (!event.repeat) interact();
      }
    };
    const onKeyUp = (event: KeyboardEvent) => {
      pressedKeys.current.delete(event.code);
      if (MOVEMENT_KEYS.has(event.code)) settleIfIdle();
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") clearInputs();
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", clearInputs);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", clearInputs);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [interact, settleIfIdle]);

  const setDirectionHeld = useCallback((direction: ExplorationDirection, held: boolean) => {
    if (held) heldDirections.current.add(direction);
    else heldDirections.current.delete(direction);
    if (!held) settleIfIdle();
  }, [settleIfIdle]);

  const nudge = useCallback((direction: ExplorationDirection) => {
    const next = stepExploration(scene, stateRef.current, DIRECTION_VECTORS[direction], NUDGE_SECONDS);
    commit(next);
  }, [scene, commit]);

  const togglePause = useCallback(() => {
    const nextPaused = !stateRef.current.paused;
    if (nextPaused) {
      pressedKeys.current.clear();
      heldDirections.current.clear();
    }
    commit(setExplorationPaused(stateRef.current, nextPaused));
  }, [commit]);

  const reset = useCallback(() => {
    pressedKeys.current.clear();
    heldDirections.current.clear();
    commit(createExplorationState(scene));
    commitEvent(null);
  }, [scene, commit, commitEvent]);

  const proximity = getProximityInteraction(scene, state);

  return {
    state,
    proximity,
    motion: actorMotion(state),
    paused: state.paused,
    lastEvent,
    setDirectionHeld,
    nudge,
    interact,
    togglePause,
    reset,
  };
}
