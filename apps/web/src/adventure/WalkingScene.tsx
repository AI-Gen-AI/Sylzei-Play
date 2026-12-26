import React, { useEffect, useRef, useState } from "react";
import type { Hero, Spot } from "@sylzei/content-schemas";
import { heroHeight, SCENES, stackOrder, type Point } from "../content/torre/escenas.js";
import { Actor } from "./Actor.js";
import { walkRoute } from "./scene-walk.js";
import "./walking-scene.css";

type SceneName = keyof typeof SCENES;
const asPercent = (n: number) => `${n}%`;
const between = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

export function WalkingScene({ sceneId, hero, start, spots, guide, onArrive }: {
  sceneId: SceneName; hero: Hero; start: Point; spots: readonly Spot[]; guide: Spot;
  onArrive: (input: { type: "ARRIVE"; spotId: string }) => void;
}) {
  const scene = SCENES[sceneId];
  const viewport = useRef<HTMLDivElement>(null);
  const frame = useRef<number | null>(null);
  const current = useRef<Point>(start);
  const arrived = useRef(onArrive);
  const [point, setPoint] = useState<Point>(start);
  const [viewportSize, setViewportSize] = useState({ width: 390, height: 844 });
  const [destination, setDestination] = useState<Spot | null>(null);
  arrived.current = onArrive;

  useEffect(() => {
    const element = viewport.current;
    if (!element) return;
    const measure = () => setViewportSize({ width: element.clientWidth, height: window.innerHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => () => { if (frame.current !== null) cancelAnimationFrame(frame.current); }, []);

  function cancel() {
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    frame.current = null;
    setDestination(null);
  }

  function go(spot: Spot) {
    // Keep the previous route if the new point has no legal path.
    const route = walkRoute(scene, current.current, spot.stand);
    if (!route) return;
    if (frame.current !== null) cancelAnimationFrame(frame.current);
    setDestination(spot);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const ends = route.slice(1);
    let segment = 0, covered = 0, previous: number | undefined;
    function step(time: number) {
      let budget = reduced ? Infinity : Math.min(time - (previous ?? time), 40) * 0.031;
      previous = time;
      while (segment < ends.length) {
        const a = route![segment]!, b = ends[segment]!, span = length(a, b);
        if (covered + budget < span) {
          covered += budget;
          current.current = [a[0] + (b[0] - a[0]) * (covered / span), a[1] + (b[1] - a[1]) * (covered / span)];
          setPoint(current.current);
          frame.current = requestAnimationFrame(step);
          return;
        }
        budget -= span - covered;
        segment++;
        covered = 0;
      }
      current.current = spot.stand;
      setPoint(spot.stand);
      frame.current = null;
      setDestination(null);
      arrived.current({ type: "ARRIVE", spotId: spot.id });
    }
    frame.current = requestAnimationFrame(step);
  }

  const target = destination ?? guide;
  const { width, height } = viewportSize;
  const portraitWidth = height > width ? Math.min(width * 2.7, height * .70 * scene.width / scene.height) : 0;
  const stageWidth = Math.max(width, 540, portraitWidth);
  const offset = between(((point[0] + target.at[0]) / 2 / 100) * stageWidth - width / 2, 0, stageWidth - width);
  const targetsStyle = (spot: Spot) => ({
    left: between(spot.at[0] * stageWidth / 100, offset + 60, offset + width - 60), top: asPercent(spot.at[1]),
  });
  return (
    <div className="torre-walk-viewport" ref={viewport} onKeyDown={event => { if (event.key === "Escape") cancel(); }}>
      <div className="torre-walk-stage" style={{ width: stageWidth, aspectRatio: `${scene.width} / ${scene.height}`, left: -offset }}>
        {scene.layers.map(layer => (
          <img key={layer.id} className="torre-walk-layer" src={`/assets/environments/${sceneId}/${layer.id}.webp`} alt="" draggable={false}
            style={{ left: asPercent(layer.x), top: asPercent(layer.y), width: asPercent(layer.w), height: asPercent(layer.h), zIndex: stackOrder(layer) }} />
        ))}
        <div className="torre-walk-actor" style={{ left: asPercent(point[0]), top: asPercent(point[1]), height: asPercent(heroHeight(scene, point[1])), zIndex: stackOrder({ y: point[1] }) }}>
          <Actor hero={hero} pose={destination ? "anda" : "quieto"} />
        </div>
        <svg className="torre-walk-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {walkRoute(scene, point, target.stand)?.slice(1).map((end, i, remaining) => {
            const a = i === 0 ? point : remaining[i - 1]!;
            return <line key={i} x1={a[0]} y1={a[1]} x2={end[0]} y2={end[1]} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {spots.map(spot => (
          <button key={spot.id} type="button" className="torre-walk-spot" style={targetsStyle(spot)} data-target={target.id === spot.id || undefined}
            aria-current={target.id === spot.id ? "location" : undefined} onClick={() => go(spot)}>{spot.label}</button>
        ))}
      </div>
    </div>
  );
}
