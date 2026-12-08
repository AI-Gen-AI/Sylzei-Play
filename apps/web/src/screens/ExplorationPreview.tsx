import React, { useState } from "react";
import { ENVIRONMENT_ART } from "../content/media.js";
import "./exploration-preview.css";

type Companion = "Max" | "Nova";
type Point = { x: number; y: number };
const locations = [
  ["Mirador", "Raíces", "Núcleo"],
  ["Entrada", "Sendero", "Claro"],
] as const;
const portraits: Record<Companion, string> = {
  Max: "/assets/characters/SYL-MAX-05.webp",
  Nova: "/assets/characters/NOVA-EXPLORER.webp",
};
const start: Point = { x: 0, y: 1 };
const inside = (p: Point) => p.x >= 0 && p.x < 3 && p.y >= 0 && p.y < 2;
const near = (a: Point, b: Point) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
const directions = [
  { label: "Arriba", symbol: "↑", dx: 0, dy: -1, key: "ArrowUp" },
  { label: "Izquierda", symbol: "←", dx: -1, dy: 0, key: "ArrowLeft" },
  { label: "Derecha", symbol: "→", dx: 1, dy: 0, key: "ArrowRight" },
  { label: "Abajo", symbol: "↓", dx: 0, dy: 1, key: "ArrowDown" },
] as const;

export const ExplorationPreview: React.FC = () => {
  const [companion, setCompanion] = useState<Companion>("Max");
  const [point, setPoint] = useState<Point>(start);
  const [investigated, setInvestigated] = useState(false);
  const place = locations[point.y]![point.x]!;
  const atNucleus = place === "Núcleo";

  function moveTo(target: Point) {
    if (!inside(target) || !near(point, target)) return;
    setPoint(target);
    setInvestigated(false);
  }
  function move(dx: number, dy: number) {
    moveTo({ x: point.x + dx, y: point.y + dy });
  }

  return (
    <main className="exploration-preview">
      <a className="button button--ghost" href="/jugar">Volver a Sylzei Play</a>
      <p className="exploration-kicker">Prototipo interno · exploración 2D</p>
      <h1>Explora con tu Sylzei</h1>
      <p>Elige a Max o Nova. Avanza por los puntos conectados y llega al núcleo para investigarlo.</p>
      <div className="exploration-choices" role="group" aria-label="Elige tu personaje">
        {(["Max", "Nova"] as const).map(name => (
          <button key={name} type="button" className="exploration-choice" aria-pressed={name === companion}
            onClick={() => { setCompanion(name); setInvestigated(false); }}>
            <img src={portraits[name]} alt="" />{name}
          </button>
        ))}
      </div>
      <section className="exploration-scene" aria-label="Campo de los Ensayos" tabIndex={0}
        onKeyDown={event => {
          if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
          const direction = directions.find(d => d.key === event.key);
          if (!direction) return;
          event.preventDefault();
          move(direction.dx, direction.dy);
        }}>
        <div className="exploration-map" style={{ backgroundImage: "linear-gradient(0deg, #091323b3, #09132333), url(" + ENVIRONMENT_ART.campoEnsayos + ")" }}>
          {locations.flatMap((row, y) => row.map((name, x) => {
            const here = point.x === x && point.y === y;
            return (
              <div key={name} className={"exploration-cell" + (here ? " exploration-cell--here" : "")}>
                <button type="button" className="exploration-waypoint" aria-label={name}
                  aria-current={here ? "location" : undefined} disabled={!near(point, { x, y })}
                  onClick={() => moveTo({ x, y })}>{name}</button>
              </div>
            );
          }))}
          <div className="exploration-avatar" role="img" aria-label={companion + " en " + place}
            style={{ left: ((point.x + .5) / 3 * 100) + "%", top: ((point.y + .5) / 2 * 100) + "%" }}>
            <img src={portraits[companion]} alt="" />
            <span>{companion}</span>
          </div>
        </div>
        <div className="exploration-controls">
          <div role="group" aria-label="Dirección" className="exploration-direction">
            {directions.map(d => (
              <button key={d.key} type="button" aria-label={d.label} disabled={!inside({ x: point.x + d.dx, y: point.y + d.dy })}
                onClick={() => move(d.dx, d.dy)}>{d.symbol}</button>
            ))}
          </div>
          <button type="button" className="button button--primary" disabled={!atNucleus}
            onClick={() => setInvestigated(true)}>Investigar núcleo</button>
        </div>
        <p className="exploration-status" role="status" aria-live="polite">
          {investigated ? companion + " investiga el núcleo. Hay un misterio por resolver." :
            companion + " está en " + place + (atNucleus ? ". Ya puedes investigar." : ".")}
        </p>
      </section>
      <p className="exploration-note">Prueba de control: las imágenes son fichas provisionales, no animaciones finales. Este recorrido no guarda aprendizaje, concede evolución ni modifica partidas.</p>
    </main>
  );
};
