import React, { useCallback, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  computeCamera,
  computeRenderOrder,
  getOccludingIds,
  getUnlockedBarrierIds,
  type ExplorationInteractable,
  type ExplorationScene,
  type ExplorationState,
  type Polygon,
} from "@sylzei/core";
import { SceneCompanion, type CompanionState } from "../SceneCompanion.js";
import { useExplorationEngine, type ExplorationDirection } from "./useExplorationEngine.js";
import "./exploration-engine.css";

export type MaxExplorationDemoProps = {
  scene: ExplorationScene;
  actorArt: string;
  actorName?: string;
  onExit: () => void;
  onOpenMaxAdventure: () => void;
};

type PolygonBounds = { minX: number; minY: number; width: number; height: number };

function polygonBounds(polygon: Polygon): PolygonBounds {
  const xs = polygon.map((point) => point.x);
  const ys = polygon.map((point) => point.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return { minX, minY, width: maxX - minX, height: maxY - minY };
}

function pointsFor(polygon: Polygon, bounds?: PolygonBounds): string {
  return polygon
    .map((point) => `${point.x - (bounds?.minX ?? 0)},${point.y - (bounds?.minY ?? 0)}`)
    .join(" ");
}

function requirementsMet(state: ExplorationState, target: ExplorationInteractable): boolean {
  return (target.requiresFlags ?? []).every((flag) => state.flags.includes(flag));
}

function missingFlagLabels(scene: ExplorationScene, flags: readonly string[]): string[] {
  return flags.map((flag) => {
    const source = scene.interactables.find((target) => target.grantsFlags?.includes(flag));
    return source?.label ?? flag;
  });
}

function InteractableArt({
  target,
  activated,
  ready,
}: {
  target: ExplorationInteractable;
  activated: boolean;
  ready: boolean;
}) {
  if (target.kind === "COLLECTIBLE") {
    return (
      <svg viewBox="0 0 64 88" className="engine-art engine-art--crystal" aria-hidden="true">
        <path d="M32 4 58 28 46 76 32 84 18 76 6 28Z" fill="#67e8f9" stroke="#e0f7ff" strokeWidth="3" />
        <path d="M32 4 20 32 32 84 44 32Z" fill="#a5f3fc" opacity=".75" />
        <path d="M6 28 20 32 32 84 18 76Z" fill="#22d3ee" opacity=".8" />
        <path d="M58 28 44 32 32 84 46 76Z" fill="#0891b2" opacity=".8" />
      </svg>
    );
  }
  if (target.kind === "MECHANISM") {
    return (
      <svg viewBox="0 0 88 98" className="engine-art engine-art--lever" aria-hidden="true">
        <ellipse cx="44" cy="84" rx="34" ry="10" fill="#07111d" opacity=".55" />
        <rect x="24" y="69" width="40" height="18" rx="7" fill="#334155" stroke="#94a3b8" strokeWidth="3" />
        <g transform={activated ? "rotate(46 44 70)" : "rotate(-34 44 70)"}>
          <rect x="40" y="20" width="8" height="54" rx="4" fill="#facc15" stroke="#713f12" strokeWidth="2" />
          <circle cx="44" cy="18" r="10" fill={activated ? "#fef08a" : "#fde68a"} stroke="#b45309" strokeWidth="3" />
        </g>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 120 150" className="engine-art engine-art--portal" aria-hidden="true">
      <ellipse cx="60" cy="134" rx="42" ry="10" fill="#07111d" opacity=".55" />
      <path
        d="M18 128V68a42 42 0 0 1 84 0v60"
        fill="none"
        stroke={ready ? "#93c5fd" : "#64748b"}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <path
        d="M18 128V68a42 42 0 0 1 84 0v60"
        fill="none"
        stroke="#fef3c7"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity={ready ? ".95" : ".35"}
      />
      <ellipse cx="60" cy="94" rx="25" ry="42" fill={ready ? "#22d3ee" : "#1e293b"} opacity={ready ? ".55" : ".85"} />
      {ready ? (
        <>
          <ellipse cx="60" cy="94" rx="13" ry="27" fill="#ecfeff" opacity=".55" />
          <path d="M60 52V136M38 84H82M44 68H76" stroke="#fef3c7" strokeWidth="2" opacity=".7" />
        </>
      ) : (
        <path d="M47 94H73M60 81V107" stroke="#94a3b8" strokeWidth="4" strokeLinecap="round" />
      )}
    </svg>
  );
}

const ORDERED_DIRECTIONS: readonly ExplorationDirection[] = ["up", "left", "down", "right"];

export function MaxExplorationDemo({
  scene,
  actorArt,
  actorName = "Max",
  onExit,
  onOpenMaxAdventure,
}: MaxExplorationDemoProps) {
  const handlePortal = useCallback(() => onOpenMaxAdventure(), [onOpenMaxAdventure]);
  const engine = useExplorationEngine(scene, { onPortal: handlePortal });
  const { state, proximity, motion, paused, lastEvent } = engine;
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportWidth, setViewportWidth] = useState(960);

  useLayoutEffect(() => {
    const element = viewportRef.current;
    if (!element) return;
    const update = () => {
      const width = Math.round(element.getBoundingClientRect().width);
      if (width > 0) setViewportWidth(width);
    };
    update();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", update);
      return () => window.removeEventListener("resize", update);
    }
    const observer = new ResizeObserver(update);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const camera = useMemo(
    () =>
      computeCamera(scene, state.position, {
        width: Math.max(1, viewportWidth),
        height: Math.max(1, viewportWidth * 9 / 16),
      }),
    [scene, state.position, viewportWidth],
  );
  const scale = viewportWidth / camera.width;
  const zIndexById = useMemo(
    () => new Map(computeRenderOrder(scene, state).map((item) => [item.id, item.zIndex + 4])),
    [scene, state],
  );
  const unlockedIds = useMemo(() => getUnlockedBarrierIds(scene, state), [scene, state]);
  const occludingIds = useMemo(() => getOccludingIds(scene, state), [scene, state]);
  const actorOccluded = occludingIds.length > 0;
  const companionState: CompanionState =
    motion === "walk" ? "approach" : motion === "blocked" ? "blocked" : "idle";

  const crystalDone = state.flags.includes("cristal_equilibrio");
  const gateOpen = state.flags.includes("pasarela_abierta");
  const missingFlags = proximity?.missingFlags ?? [];
  const missingNames = missingFlagLabels(scene, missingFlags);
  const interactVisible = proximity ? (proximity.canInteract ? proximity.target.actionLabel : "Bloqueado") : "Interactuar";
  const interactLabel = proximity?.canInteract
    ? proximity.target.actionLabel
    : paused
      ? "Interactuar (exploración en pausa)"
      : proximity
        ? `${proximity.target.label}: falta ${missingNames.length > 0 ? missingNames.join(" y ") : "un requisito"}`
        : "Interactuar (acércate a un objeto)";

  let statusText = `${actorName} explora el ${scene.name}. Recoge el cristal, acciona la palanca y cruza la compuerta.`;
  if (paused) {
    statusText = "Exploración en pausa. Pulsa Reanudar para seguir moviendo a Max.";
  } else if (lastEvent) {
    switch (lastEvent.type) {
      case "COLLECTED":
        statusText = `${lastEvent.label} recogido. Ahora puede accionar la Palanca de luz.`;
        break;
      case "ACTIVATED":
        statusText = `${lastEvent.label} accionada. La compuerta de la pasarela se ha desbloqueado.`;
        break;
      case "PORTAL":
        statusText = `${lastEvent.label}: entrando en la aventura de Max.`;
        break;
      case "BLOCKED": {
        const target = scene.interactables.find((item) => item.id === lastEvent.targetId);
        if (lastEvent.reason === "MISSING_FLAGS") {
          statusText = `${target?.label ?? "Objeto"}: falta ${missingFlagLabels(scene, lastEvent.missingFlags ?? []).join(" y ")}.`;
        } else if (lastEvent.reason === "OUT_OF_RANGE") {
          statusText = `Acércate a ${target?.label ?? "el objeto"} para interactuar.`;
        } else if (lastEvent.reason === "ALREADY_USED") {
          statusText = `${target?.label ?? "El objeto"} ya se ha utilizado.`;
        } else if (lastEvent.reason === "PAUSED") {
          statusText = "La exploración está en pausa.";
        } else {
          statusText = "Ese objeto no está disponible.";
        }
        break;
      }
      case "NONE":
        statusText = lastEvent.reason === "PAUSED" ? "La exploración está en pausa." : "No hay ningún objeto al alcance de Max.";
        break;
    }
  } else if (proximity) {
    statusText = proximity.canInteract
      ? `Pulsa E o el botón «${proximity.target.actionLabel}».`
      : `${proximity.target.label}: falta ${missingNames.length > 0 ? missingNames.join(" y ") : "un requisito"} para interactuar.`;
  } else if (motion === "walk") {
    statusText = `${actorName} avanza por el ${scene.name}.`;
  }

  const handleDirectionDown = (direction: ExplorationDirection, event: React.PointerEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (event.currentTarget.setPointerCapture) {
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Pointer capture is a comfort feature; keyboard and click nudge still work without it.
      }
    }
    engine.setDirectionHeld(direction, true);
  };
  const handleDirectionUp = (direction: ExplorationDirection) => {
    engine.setDirectionHeld(direction, false);
  };

  return (
    <div className="engine-demo" data-exploration-demo="max-2.5d">
      <div className="engine-demo__header">
        <div>
          <p className="exploration-kicker">Motor 2.5D · Demo privada de exploración</p>
          <h2 id="exploration-engine-title">{scene.name}</h2>
          <p className="engine-demo__intro">
            Guía a Max por el polígono transitable: rodea la roca, recoge el cristal, acciona la palanca y cruza la
            compuerta hacia la aventura.
          </p>
        </div>
        <button type="button" className="button button--ghost" onClick={onExit} data-exploration-demo-exit>
          Volver a exploración 2D
        </button>
      </div>

      <div
        ref={viewportRef}
        className="engine-viewport"
        role="group"
        tabIndex={0}
        aria-label={`${scene.name}: escenario jugable 2.5D de ${actorName}`}
        data-exploration-engine="2.5d"
        data-exploration-scene={scene.id}
        data-actor-x={state.position.x.toFixed(2)}
        data-actor-y={state.position.y.toFixed(2)}
        data-actor-facing={state.facing}
        data-actor-motion={motion}
        data-actor-occluded={String(actorOccluded)}
        data-actor-occluders={occludingIds.join(" ")}
        data-exploration-paused={String(paused)}
        data-exploration-flags={state.flags.join(" ")}
        data-camera-x={camera.x.toFixed(2)}
        data-camera-y={camera.y.toFixed(2)}
        data-camera-zoom={camera.zoom.toFixed(3)}
      >
        <div
          className="engine-world"
          style={{
            width: scene.bounds.width,
            height: scene.bounds.height,
            transform: `translate(${-camera.x * scale}px, ${-camera.y * scale}px) scale(${scale})`,
          }}
        >
          {scene.backgroundSrc ? (
            <img className="engine-background" src={scene.backgroundSrc} alt="" draggable={false} />
          ) : null}
          <div className="engine-shade" aria-hidden="true" />

          <svg
            className="engine-ground"
            viewBox={`0 0 ${scene.bounds.width} ${scene.bounds.height}`}
            aria-hidden="true"
          >
            {scene.walkablePolygons.map((polygon, index) => (
              <polygon key={index} points={pointsFor(polygon)} />
            ))}
          </svg>

          {scene.obstacles.map((obstacle) => {
            const bounds = polygonBounds(obstacle.polygon);
            const isBarrier = obstacle.kind === "BARRIER";
            const unlocked = isBarrier && !!obstacle.barrierId && unlockedIds.includes(obstacle.barrierId);
            const gradientId = "engine-rock-" + obstacle.id.replace(/[^a-zA-Z0-9_-]/g, "-");
            const rockFill = !isBarrier ? { fill: `url(#${gradientId})` } : undefined;
            return (
              <svg
                key={obstacle.id}
                className={`engine-obstacle ${isBarrier ? "engine-obstacle--barrier" : "engine-obstacle--static"}${unlocked ? " engine-obstacle--unlocked" : ""}`}
                data-exploration-obstacle={obstacle.id}
                data-obstacle-kind={obstacle.kind}
                data-barrier-id={obstacle.barrierId}
                data-barrier-state={isBarrier ? (unlocked ? "unlocked" : "locked") : undefined}
                aria-hidden="true"
                viewBox={`0 0 ${bounds.width} ${bounds.height}`}
                preserveAspectRatio="none"
                style={{
                  left: bounds.minX,
                  top: bounds.minY,
                  width: bounds.width,
                  height: bounds.height,
                  zIndex: zIndexById.get(obstacle.id) ?? 5,
                }}
              >
                {!isBarrier ? (
                  <defs>
                    <linearGradient id={gradientId} x1="0" y1="0" x2="0.65" y2="1">
                      <stop offset="0" stopColor="#61788d" />
                      <stop offset="0.55" stopColor="#334558" />
                      <stop offset="1" stopColor="#1a2836" />
                    </linearGradient>
                  </defs>
                ) : null}
                <polygon points={pointsFor(obstacle.polygon, bounds)} style={rockFill} vectorEffect="non-scaling-stroke" />
                {isBarrier && !unlocked ? (
                  <>
                    <line x1={bounds.width / 2} y1="0" x2={bounds.width / 2} y2={bounds.height} vectorEffect="non-scaling-stroke" />
                    <line x1="0" y1={bounds.height * 0.28} x2={bounds.width} y2={bounds.height * 0.28} vectorEffect="non-scaling-stroke" />
                    <line x1="0" y1={bounds.height * 0.62} x2={bounds.width} y2={bounds.height * 0.62} vectorEffect="non-scaling-stroke" />
                  </>
                ) : null}
              </svg>
            );
          })}

          {scene.occluders.map((occluder) => {
            const bounds = polygonBounds(occluder.polygon);
            const gradientId = "engine-occluder-" + occluder.id.replace(/[^a-zA-Z0-9_-]/g, "-");
            return (
              <svg
                key={occluder.id}
                className="engine-occluder"
                data-occluder-id={occluder.id}
                data-occluding-actor={String(occludingIds.includes(occluder.id))}
                aria-hidden="true"
                viewBox={`0 0 ${bounds.width} ${bounds.height}`}
                preserveAspectRatio="none"
                style={{
                  left: bounds.minX,
                  top: bounds.minY,
                  width: bounds.width,
                  height: bounds.height,
                  zIndex: zIndexById.get(occluder.id) ?? 7,
                }}
              >
                <defs>
                  <linearGradient id={gradientId} x1="0" y1="0" x2="0.5" y2="1">
                    <stop offset="0" stopColor="#315b5e" />
                    <stop offset="0.6" stopColor="#17353d" />
                    <stop offset="1" stopColor="#0a1d25" />
                  </linearGradient>
                </defs>
                <polygon
                  points={pointsFor(occluder.polygon, bounds)}
                  style={{ fill: `url(#${gradientId})` }}
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            );
          })}

          {scene.interactables.map((target) => {
            const consumed =
              state.collectedIds.includes(target.id) ||
              (target.kind === "MECHANISM" && state.activatedIds.includes(target.id));
            if (target.kind === "COLLECTIBLE" && consumed) return null;
            const ready = requirementsMet(state, target);
            const objectState = consumed ? "used" : ready ? "available" : "locked";
            const nearby = proximity?.target.id === target.id;
            return (
              <div
                key={target.id}
                className={`engine-object engine-object--${target.kind.toLowerCase()}${nearby ? " engine-object--near" : ""}${consumed ? " engine-object--used" : ""}`}
                data-exploration-object={target.id}
                data-object-kind={target.kind}
                data-object-state={objectState}
                aria-hidden="true"
                style={{
                  left: target.position.x,
                  top: target.position.y,
                  zIndex: zIndexById.get(target.id) ?? 6,
                }}
              >
                <InteractableArt target={target} activated={consumed} ready={ready} />
                <span className="engine-object__label">{target.label}</span>
              </div>
            );
          })}

          <div
            className="engine-actor"
            data-exploration-actor={actorName}
            data-actor-facing={state.facing}
            data-actor-motion={motion}
            data-actor-depth={state.position.y.toFixed(2)}
            style={{ left: state.position.x, top: state.position.y, zIndex: zIndexById.get("actor") ?? 10 }}
          >
            <div className="engine-actor__shadow" aria-hidden="true" />
            <div
              className="engine-actor__body"
              style={{
                height: scene.actor.displayHeight ?? 138,
                transform: state.facing === "LEFT" ? "scaleX(-1)" : undefined,
              }}
            >
              <SceneCompanion name="Max" art={actorArt} state={companionState} />
            </div>
          </div>
        </div>

        {paused ? (
          <div className="engine-pause-overlay" aria-hidden="true">
            <span>Pausa</span>
          </div>
        ) : null}
      </div>

      <div className="engine-hud" aria-label="Progreso de la demo">
        <span className={`engine-chip${crystalDone ? " engine-chip--done" : ""}`} data-objective="crystal" data-complete={String(crystalDone)}>
          Cristal de equilibrio
        </span>
        <span className={`engine-chip${gateOpen ? " engine-chip--done" : ""}`} data-objective="gate" data-complete={String(gateOpen)}>
          Compuerta de la pasarela
        </span>
        <span className={`engine-chip${gateOpen ? " engine-chip--done" : ""}`} data-objective="portal" data-complete={String(gateOpen)}>
          Acceso a la aventura de Max
        </span>
      </div>

      <p className="engine-status" role="status" aria-live="polite">{statusText}</p>

      <div className="engine-controls">
        <div className="engine-dpad" role="group" aria-label="Mover a Max">
          <span aria-hidden="true" />
          <button
            type="button"
            aria-label="Mover arriba"
            data-exploration-direction="up"
            onPointerDown={(event) => handleDirectionDown("up", event)}
            onPointerUp={() => handleDirectionUp("up")}
            onPointerCancel={() => handleDirectionUp("up")}
            onLostPointerCapture={() => handleDirectionUp("up")}
            onClick={(event) => { if (event.detail === 0) engine.nudge("up"); }}
          >
            ↑
          </button>
          <span aria-hidden="true" />
          <button
            type="button"
            aria-label="Mover izquierda"
            data-exploration-direction="left"
            onPointerDown={(event) => handleDirectionDown("left", event)}
            onPointerUp={() => handleDirectionUp("left")}
            onPointerCancel={() => handleDirectionUp("left")}
            onLostPointerCapture={() => handleDirectionUp("left")}
            onClick={(event) => { if (event.detail === 0) engine.nudge("left"); }}
          >
            ←
          </button>
          <button
            type="button"
            aria-label="Mover abajo"
            data-exploration-direction="down"
            onPointerDown={(event) => handleDirectionDown("down", event)}
            onPointerUp={() => handleDirectionUp("down")}
            onPointerCancel={() => handleDirectionUp("down")}
            onLostPointerCapture={() => handleDirectionUp("down")}
            onClick={(event) => { if (event.detail === 0) engine.nudge("down"); }}
          >
            ↓
          </button>
          <button
            type="button"
            aria-label="Mover derecha"
            data-exploration-direction="right"
            onPointerDown={(event) => handleDirectionDown("right", event)}
            onPointerUp={() => handleDirectionUp("right")}
            onPointerCancel={() => handleDirectionUp("right")}
            onLostPointerCapture={() => handleDirectionUp("right")}
            onClick={(event) => { if (event.detail === 0) engine.nudge("right"); }}
          >
            →
          </button>
        </div>

        <div className="engine-actions" role="group" aria-label="Acciones de exploración">
          <button
            type="button"
            className="button button--primary engine-interact"
            data-exploration-interact={proximity?.target.id ?? "none"}
            data-interact-ready={String(Boolean(proximity?.canInteract))}
            aria-label={interactLabel}
            disabled={!proximity?.canInteract}
            onClick={() => engine.interact()}
          >
            {interactVisible}
            <span className="engine-key" aria-hidden="true">E</span>
          </button>
          <button
            type="button"
            className="button button--ghost"
            data-exploration-pause
            aria-pressed={paused}
            onClick={engine.togglePause}
          >
            {paused ? "Reanudar" : "Pausar"}
          </button>
          <button type="button" className="button button--ghost" data-exploration-reset onClick={engine.reset}>
            Reiniciar demo
          </button>
        </div>
      </div>

      <p className="engine-help">
        Teclado: WASD o flechas para mover a Max; E para interactuar. En pantalla táctil, mantén pulsado el mando direccional.
      </p>
    </div>
  );
}
