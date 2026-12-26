import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Hero, Spot } from "@sylzei/content-schemas";
import { heroHeight, stackOrder, type Point, type Scene } from "../content/torre/escenas.js";
import { Actor } from "./Actor.js";
import { walkRoute } from "./scene-walk.js";
import { cameraFrame, cameraLeft, facingOf, HERO_SPEED, labelPosition, type Facing } from "./walk-frame.js";
import "./walking-scene.css";

const asPercent = (n: number) => `${n}%`;
const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export function WalkingScene({ sceneId, scene, sceneAssetRoot, hero, start, spots, guide, onArrive }: {
  sceneId: string; scene: Scene; sceneAssetRoot?: string; hero: Hero; start: Point; spots: readonly Spot[]; guide?: Spot;
  onArrive: (input: { type: "ARRIVE"; spotId: string }) => void;
}) {
  const viewport = useRef<HTMLDivElement>(null);
  const walkFrame = useRef<number | null>(null);
  const current = useRef<Point>(start);
  const arrived = useRef(onArrive);
  const focusOnGuide = useRef(false);
  const lastOffset = useRef(0);
  const cameraRaf = useRef<number | null>(null);
  const [point, setPoint] = useState<Point>(start);
  const [size, setSize] = useState({ width: 390, height: 600 });
  const [offset, setOffset] = useState(0);
  const [destination, setDestination] = useState<Spot | null>(null);
  const [occupied, setOccupied] = useState<string | null>(null);
  const [facing, setFacing] = useState<Facing>("izquierda");
  arrived.current = onArrive;

  useLayoutEffect(() => {
    const element = viewport.current!;
    const measure = () => setSize({ width: element.clientWidth, height: element.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    return () => watcher.disconnect();
  }, []);
  useEffect(() => () => { if (walkFrame.current !== null) cancelAnimationFrame(walkFrame.current); }, []);

  const target = destination ?? guide;
  const { width, height } = size;
  const stageWidth = Math.max(width, height * scene.width / scene.height);
  const stageHeight = stageWidth * scene.height / scene.width;
  const desired = cameraLeft(point[0] * stageWidth / 100, (target?.at[0] ?? point[0]) * stageWidth / 100, width, stageWidth);
  const aim = useRef(desired);
  aim.current = desired;
  useLayoutEffect(() => {
    lastOffset.current = aim.current;
    setOffset(aim.current);
  }, [width, height]);
  // No animation loop while the camera is still. A new aim retargets the running loop.
  useLayoutEffect(() => {
    if (reducedMotion()) {
      if (cameraRaf.current !== null) cancelAnimationFrame(cameraRaf.current);
      cameraRaf.current = null;
      lastOffset.current = aim.current;
      setOffset(aim.current);
      return;
    }
    if (cameraRaf.current !== null || lastOffset.current === aim.current) return;
    let previous = performance.now();
    function tick(time: number) {
      const next = cameraFrame(lastOffset.current, aim.current, Math.max(0,time-previous), reducedMotion());
      previous = time;
      if (next !== lastOffset.current) { lastOffset.current = next; setOffset(next); }
      cameraRaf.current = next === aim.current ? null : requestAnimationFrame(tick);
    }
    cameraRaf.current = requestAnimationFrame(tick);
  }, [desired]);
  useLayoutEffect(() => () => {
    if (cameraRaf.current !== null) cancelAnimationFrame(cameraRaf.current);
    cameraRaf.current = null;
  }, []);
  useLayoutEffect(() => {
    if (!focusOnGuide.current || !occupied) return;
    const next = viewport.current?.querySelector<HTMLButtonElement>("[data-target]") ?? viewport.current;
    next?.focus({ preventScroll: true });
    focusOnGuide.current = false;
  }, [target?.id, occupied]);

  function cancel() {
    if (walkFrame.current !== null) cancelAnimationFrame(walkFrame.current);
    walkFrame.current = null;
    setDestination(null);
  }

  function go(spot: Spot) {
    if (spot.id === occupied && !destination) return;
    const route = walkRoute(scene, current.current, spot.stand);
    if (!route) return;
    if (walkFrame.current !== null) cancelAnimationFrame(walkFrame.current);
    setDestination(spot);
    const ends = route.slice(1);
    let segment = 0, covered = 0, previous: number | undefined;
    function step(time: number) {
      let budget = reducedMotion() ? Infinity : Math.min(time - (previous ?? time), 40) * HERO_SPEED;
      previous = time;
      while (segment < ends.length) {
        const a = route![segment]!, b = ends[segment]!, span = length(a, b);
        if (span) setFacing(old => facingOf(a,b,old));
        if (covered + budget < span) {
          covered += budget;
          current.current = [a[0]+(b[0]-a[0])*(covered/span),a[1]+(b[1]-a[1])*(covered/span)];
          setOccupied(null);
          setPoint(current.current);
          walkFrame.current = requestAnimationFrame(step);
          return;
        }
        budget -= span - covered;
        segment++;
        covered = 0;
      }
      current.current = spot.stand;
      setPoint(spot.stand);
      focusOnGuide.current = viewport.current?.contains(document.activeElement) ?? false;
      setOccupied(spot.id);
      walkFrame.current = null;
      setDestination(null);
      arrived.current({ type: "ARRIVE", spotId: spot.id });
    }
    if (reducedMotion()) step(performance.now());
    else walkFrame.current = requestAnimationFrame(step);
  }

  const heightPct = heroHeight(scene, point[1]);
  const actorSize = heightPct / 100 * stageHeight;
  const blockers = [{ x: point[0]*stageWidth/100-offset, y: point[1]*stageHeight/100-actorSize/2, width: actorSize*1.1, height: actorSize }];
  const labels = [...spots].sort((a,b) => Number(b.id===target?.id)-Number(a.id===target?.id)).flatMap(spot => {
    if (spot.id === occupied) return [];
    const p = labelPosition([spot.at[0]*stageWidth/100-offset, spot.at[1]*stageHeight/100], size, blockers, spot.id===target?.id);
    if (!p) return [];
    blockers.push(p);
    return [{spot, p}];
  });
  const trail = target && target.id !== occupied ? walkRoute(scene, point, target.stand) : null;
  const trailPoints = trail && target ? [...trail, target.at] : [];
  return (
    <div className="torre-walk-viewport" tabIndex={-1} ref={viewport} onKeyDown={event => { if (event.key === "Escape") cancel(); }}>
      <div className="torre-walk-stage" data-scene-id={sceneId} style={{ width: stageWidth, height: stageHeight, left: -offset }}>
        {sceneAssetRoot && scene.layers.map(layer => (
          <img key={layer.id} className="torre-walk-layer" src={`${sceneAssetRoot}/${sceneId}/${layer.id}.webp`} alt="" draggable={false}
            style={{ left: asPercent(layer.x), top: asPercent(layer.y), width: asPercent(layer.w), height: asPercent(layer.h), zIndex: stackOrder(layer) }} />
        ))}
        <div className="torre-walk-actor" style={{ left: asPercent(point[0]), top: asPercent(point[1]), height: asPercent(heightPct), width: actorSize*1.1, zIndex: stackOrder({ y: point[1] }) }}>
          <Actor hero={hero} pose={destination ? "anda" : "quieto"} facing={facing} />
        </div>
        <svg className="torre-walk-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {trailPoints.slice(1).map((end,i) => {
            const a = trailPoints[i]!;
            return <line key={i} x1={a[0]} y1={a[1]} x2={end[0]} y2={end[1]} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
      </div>
      {labels.map(({spot,p}) => <button key={spot.id} type="button" className="torre-walk-spot" style={{left:p.x, top:p.y, width:p.width}}
        data-spot-id={spot.id} data-edge={p.side ?? undefined} data-target={target?.id === spot.id || undefined}
        aria-label={spot.label} aria-current={target?.id === spot.id ? "location" : undefined}
        onKeyDown={event => { if (event.key === "Enter" && event.repeat) event.preventDefault(); }}
        onClick={() => go(spot)}>
        {p.side ? <span aria-hidden="true">{p.side === "left" ? "←" : "→"}</span> : spot.label}
      </button>)}
    </div>
  );
}
