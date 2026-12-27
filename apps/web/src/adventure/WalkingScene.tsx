import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Hero, Spot, Stone } from "@sylzei/content-schemas";
import { heroHeight, PARALLAX, stackOrder, type Point, type Scene } from "../content/torre/escenas.js";
import { Actor, hasBody, type ActorPose } from "./Actor.js";
import { asset } from "./asset.js";
import type { CastArt, CastId } from "./cast-art.js";
import { Motes } from "./Motes.js";
import { StoneLights } from "./StoneLights.js";
import { isWalkable, walkRoute } from "./scene-walk.js";
import { cameraFrame, cameraLeft, clamp, facingOf, HERO_SPEED, labelPosition, type Facing } from "./walk-frame.js";
import "./walking-scene.css";

const asPercent = (n: number) => `${n}%`;
const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TOP_BAR = 72, BUBBLE_GAP = 6;
/** Over the leaning stone of the Torre, in % of the picture. */
const SLAB: Point = [79, 24];

export interface Companion { id: CastId; at: Point }
export interface Talk { who: string; pose: ActorPose; bubble: React.ReactNode }
type Goal = { stand: Point; spot?: Spot };

export function WalkingScene({ sceneId, scene, sceneAssetRoot, hero, start, spots, guide, onArrive, companions = [], talk, art, lights, shadows, motes, onWalk, lookAt, slab, bond }: {
  sceneId: string; scene: Scene; sceneAssetRoot?: string; hero: Hero; start: Point; spots: readonly Spot[]; guide?: Spot;
  onArrive: (input: { type: "ARRIVE"; spotId: string }) => void;
  companions?: readonly Companion[];
  /** Who speaks now. The bubble hangs over them; nobody walks meanwhile. */
  talk?: Talk;
  art?: CastArt;
  lights?: { notes: readonly Stone[]; sure: number };
  /** Where the shadows stand, when the script calls them. */
  shadows?: readonly Point[];
  motes?: string;
  onWalk?: () => void;
  /** A place (x) worth keeping in view while they talk. */
  lookAt?: number;
  /** The leaning stone is lit and speaks. */
  slab?: boolean;
  /** Syn: the thread between whoever plays and their Sylzei. */
  bond?: boolean;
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
  const [destination, setDestination] = useState<Goal | null>(null);
  const [occupied, setOccupied] = useState<string | null>(null);
  const [facing, setFacing] = useState<Facing>("izquierda");
  const [tapped, setTapped] = useState<{ at: Point; key: number } | null>(null);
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

  const target = destination?.spot ?? guide;
  const { width, height } = size;
  const stageWidth = Math.max(width, height * scene.width / scene.height);
  const stageHeight = stageWidth * scene.height / scene.width;
  const heroX = point[0] * stageWidth / 100;
  const speaker = companions.find(c => c.id === talk?.who);
  // A speaker off to one side comes into view; otherwise the camera looks towards the goal.
  const voiceX = (speaker ? speaker.at[0] : talk?.who === "nulls" && shadows?.length ? shadows[0]![0] : talk?.who === "static" && slab ? SLAB[0] : point[0]) * stageWidth / 100;
  const edge = Math.min(280, width / 2);
  const slabTalks = talk?.who === "static" && slab;
  const desired = slabTalks
    // The slab and whoever listens to it, both in the picture.
    ? clamp((voiceX + point[0] * stageWidth / 100 - width) / 2, 0, stageWidth - width)
    : talk
    ? clamp(clamp(lookAt === undefined ? voiceX - width / 2 : (voiceX + lookAt * stageWidth / 100 - width) / 2, voiceX - width + edge, voiceX - edge), 0, stageWidth - width)
    : cameraLeft(heroX, (destination?.stand[0] ?? target?.at[0] ?? point[0]) * stageWidth / 100, width, stageWidth);
  // On wide, low screens the picture is taller than the window: follow the feet.
  const lift = clamp(point[1] * stageHeight / 100 - height * .8, 0, Math.max(0, stageHeight - height));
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
      const next = cameraFrame(lastOffset.current, aim.current, Math.max(0, time - previous), reducedMotion());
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
  // The hero turns to whoever is speaking.
  const speakerX = speaker?.at[0];
  useEffect(() => {
    if (speakerX !== undefined) setFacing(speakerX > current.current[0] ? "derecha" : "izquierda");
  }, [speakerX]);

  function cancel() {
    if (walkFrame.current !== null) cancelAnimationFrame(walkFrame.current);
    walkFrame.current = null;
    setDestination(null);
  }

  function go(to: Goal) {
    if (talk || (to.spot && to.spot.id === occupied && !destination)) return;
    const route = walkRoute(scene, current.current, to.stand);
    if (!route) return;
    if (walkFrame.current !== null) cancelAnimationFrame(walkFrame.current);
    onWalk?.();
    setDestination(to);
    const ends = route.slice(1);
    let segment = 0, covered = 0, previous: number | undefined;
    function step(time: number) {
      let budget = reducedMotion() ? Infinity : Math.min(time - (previous ?? time), 40) * HERO_SPEED;
      previous = time;
      while (segment < ends.length) {
        const a = route![segment]!, b = ends[segment]!, span = length(a, b);
        if (span) setFacing(old => facingOf(a, b, old));
        if (covered + budget < span) {
          covered += budget;
          current.current = [a[0] + (b[0] - a[0]) * (covered / span), a[1] + (b[1] - a[1]) * (covered / span)];
          setOccupied(null);
          setPoint(current.current);
          walkFrame.current = requestAnimationFrame(step);
          return;
        }
        budget -= span - covered;
        segment++;
        covered = 0;
      }
      current.current = to.stand;
      setPoint(to.stand);
      walkFrame.current = null;
      setDestination(null);
      if (!to.spot) return;
      focusOnGuide.current = viewport.current?.contains(document.activeElement) ?? false;
      setOccupied(to.spot.id);
      arrived.current({ type: "ARRIVE", spotId: to.spot.id });
    }
    if (reducedMotion()) step(performance.now());
    else walkFrame.current = requestAnimationFrame(step);
  }

  function tapGround(event: React.MouseEvent) {
    if (talk || (event.target as Element).closest("button")) return;
    const box = viewport.current!.getBoundingClientRect();
    const at: Point = [(event.clientX - box.left + offset) / stageWidth * 100, (event.clientY - box.top + lift) / stageHeight * 100];
    if (!isWalkable(scene, at)) return;
    setTapped({ at, key: event.timeStamp });
    go({ stand: at });
  }

  const tallAt = (y: number) => heroHeight(scene, y) / 100 * stageHeight;
  const toScreen = ([x, y]: Point): Point => [x * stageWidth / 100 - offset, y * stageHeight / 100 - lift];
  const bodyBox = (at: Point) => { const [x, y] = toScreen(at), tall = tallAt(at[1]); return { x, y: y - tall / 2, width: tall * 1.1, height: tall }; };
  const present = companions.filter(c => hasBody(c.id, art));
  const blockers = [bodyBox(point), ...present.map(c => bodyBox(c.at))];
  const labels = (talk ? [] : [...spots]).sort((a, b) => Number(b.id === target?.id) - Number(a.id === target?.id)).flatMap(spot => {
    if (spot.id === occupied) return [];
    const [x, y] = toScreen(spot.at);
    // Clear of the goal at the bottom.
    const p = labelPosition([x, y + 34], { width, height: height - 84 }, blockers, spot.id === target?.id);
    if (!p) return [];
    blockers.push(p);
    return [{ spot, p }];
  });
  const trail = !talk && target && target.id !== occupied ? walkRoute(scene, point, target.stand) : null;
  const trailPoints = trail && target ? [...trail, target.at] : [];

  // Far things follow the camera and near ones move aside: that is what gives depth.
  const middle = (offset + width / 2) / stageWidth * 100, half = width / 2 / stageWidth * 100, calm = reducedMotion();
  const drift = (layer: Scene["layers"][number]) => calm ? 0
    : layer.plane === "far" ? (middle - 50) * PARALLAX.far
      : layer.plane === "near" ? (layer.x + layer.w / 2 < 50 ? -(middle - Math.min(half, 50)) : Math.max(100 - half, 50) - middle) * PARALLAX.near : 0;

  const speakerAt = talk && (talk.who === hero ? point : speaker && hasBody(speaker.id, art) ? speaker.at : talk.who === "nulls" && shadows?.length ? shadows[0] : undefined);
  return (
    <div className="torre-walk-viewport" tabIndex={-1} ref={viewport} onClick={tapGround} onKeyDown={event => { if (event.key === "Escape") cancel(); }}>
      <div className="torre-walk-stage" data-scene-id={sceneId} style={{ width: stageWidth, height: stageHeight, left: -offset, top: -lift }}>
        {sceneAssetRoot && scene.layers.map(layer => (
          <img key={layer.id} className="torre-walk-layer" src={`${asset(sceneAssetRoot)}/${sceneId}/${layer.id}.webp`} alt="" draggable={false}
            style={{ left: asPercent(layer.x), top: asPercent(layer.y), width: asPercent(layer.w), height: asPercent(layer.h), zIndex: stackOrder(layer),
              transform: drift(layer) ? `translateX(${drift(layer) / 100 * stageWidth}px)` : undefined }} />
        ))}
        {lights && <StoneLights {...lights} />}
        {slab && <Slab />}
        {companions.map(c => hasBody(c.id, art) && <CompanionBody key={c.id} who={c.id} at={c.at} art={art} tallAt={tallAt} aside={!talk}
          lookAt={talk && talk.who !== c.id && companions.some(o => o.id === talk.who) ? companions.find(o => o.id === talk.who)!.at[0] : point[0]}
          pose={talk?.who === c.id ? talk.pose : "quieto"} />)}
        {art?.shadow && shadows?.map(([x, y], i) => <img key={i} className="torre-shadow" src={asset(art.shadow!)} alt="" draggable={false}
          style={{ left: asPercent(x), top: asPercent(y), height: tallAt(y) * .8, zIndex: stackOrder({ y }), animationDelay: `${i * .4}s` }} />)}
        <div className="torre-walk-actor" data-cast={hero} style={{ left: asPercent(point[0]), top: asPercent(point[1]), height: tallAt(point[1]), width: tallAt(point[1]) * 1.1, zIndex: stackOrder({ y: point[1] }) }}>
          <i className="torre-ground-shadow" />
          {!talk && <><i className="torre-you-ring" /><b className="torre-you" aria-hidden="true">Tú</b></>}
          <Actor who={hero} pose={destination ? "anda" : talk?.who === hero ? talk.pose : "quieto"} facing={facing} height={tallAt(point[1])} art={art} />
        </div>
        <svg className="torre-walk-trail" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          {trailPoints.slice(1).map((end, i) => {
            const a = trailPoints[i]!;
            return <line key={i} x1={a[0]} y1={a[1]} x2={end[0]} y2={end[1]} vectorEffect="non-scaling-stroke" />;
          })}
        </svg>
        {bond && <Bond from={[(offset + width / 2) / stageWidth * 100, (lift + height) / stageHeight * 100]} to={[point[0], point[1] - heroHeight(scene, point[1]) * .42]} />}
        {tapped && <i key={tapped.key} className="torre-tap" style={{ left: asPercent(tapped.at[0]), top: asPercent(tapped.at[1]) }} onAnimationEnd={() => setTapped(null)} />}
      </div>
      {motes && <Motes color={motes} />}
      {!talk && spots.map(spot => {
        const [x, y] = toScreen(spot.at);
        return spot.id !== occupied && x > -40 && x < width + 40 && <i key={spot.id} className="torre-walk-light" data-target-light={target?.id === spot.id || undefined}
          style={{ left: x, top: y }} aria-hidden="true" onClick={event => { event.stopPropagation(); go({ stand: spot.stand, spot }); }} />;
      })}
      {labels.map(({ spot, p }) => <button key={spot.id} type="button" className="torre-walk-spot" style={{ left: p.x, top: p.y, width: p.width }}
        data-spot-id={spot.id} data-edge={p.side ?? undefined} data-target={target?.id === spot.id || undefined}
        aria-label={spot.label} aria-current={target?.id === spot.id ? "location" : undefined}
        onKeyDown={event => { if (event.key === "Enter" && event.repeat) event.preventDefault(); }}
        onClick={() => go({ stand: spot.stand, spot })}>
        {p.side ? <span aria-hidden="true">{p.side === "left" ? "←" : "→"}</span> : <span>{spot.label}</span>}
      </button>)}
      {talk && <BubbleAt anchor={slabTalks ? toScreen(SLAB) : speakerAt && [toScreen(speakerAt)[0], toScreen(speakerAt)[1] - tallAt(speakerAt[1])]} size={size}>{talk.bubble}</BubbleAt>}
    </div>
  );
}

/** The stone wakes up by itself: somebody already has the answer. */
const Slab = () => <div className="torre-slab" data-slab><svg viewBox="0 0 220 210" aria-hidden="true"><g transform="rotate(-7 110 105)">
  <path d="M52 100h28v-22h30v-20h42" fill="none" stroke="#5ff2e2" strokeWidth="5" /><circle cx="152" cy="58" r="6" fill="#fff" />
  <rect x="70" y="118" width="84" height="34" rx="6" fill="none" stroke="#5ff2e2" strokeWidth="3" /><text x="112" y="143" textAnchor="middle" fill="#dffcf8" fontSize="22" fontWeight="700">LISTO</text>
  <path d="M40 170q18-12 36 0t36 0 36 0 30 0" fill="none" stroke="#8d6bff" strokeWidth="3" /></g></svg></div>;

function Bond({ from: [ax, ay], to: [bx, by] }: { from: Point; to: Point }) {
  const d = `M${ax} ${ay}C${ax - 6} ${ay - 16} ${bx + 7} ${by + 18} ${bx} ${by}`;
  return <svg className="torre-bond" data-bond viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={d} vectorEffect="non-scaling-stroke" /><path className="flow" d={d} vectorEffect="non-scaling-stroke" /></svg>;
}

/** Over the head of the speaker. With nobody to see, low in the middle. */
function BubbleAt({ anchor, size, children }: { anchor?: Point; size: { width: number; height: number }; children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 300, height: 120 });
  useLayoutEffect(() => {
    const measure = () => setBox({ width: ref.current!.offsetWidth, height: ref.current!.offsetHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(ref.current!);
    return () => watcher.disconnect();
  }, []);
  const [x, y] = anchor ?? [size.width / 2, size.height - 110];
  return <div ref={ref} className="torre-bubble-place" onClick={event => event.stopPropagation()} style={{
    left: clamp(x - box.width / 2, 12, Math.max(12, size.width - box.width - 12)),
    top: clamp(y - box.height - BUBBLE_GAP, Math.min(TOP_BAR, size.height - box.height - 12), size.height - box.height - 12),
  }}>{children}</div>;
}

/** Walks by itself when the script moves it. */
function CompanionBody({ who, at, pose, lookAt, tallAt, art, aside }: { who: CastId; at: Point; pose: ActorPose; lookAt: number; tallAt: (y: number) => number; art?: CastArt; aside: boolean }) {
  const now = useRef<Point>(at);
  const [point, setPoint] = useState<Point>(at);
  const [walking, setWalking] = useState(false);
  const [x, y] = at;
  useEffect(() => {
    const from = now.current, to: Point = [x, y], span = length(from, to);
    if (!span) return;
    let raf = 0;
    const start = performance.now(), time = reducedMotion() ? 0 : span / (HERO_SPEED * .87);
    setWalking(true);
    const tick = (t: number) => {
      const k = time ? Math.min(1, Math.max(0, t - start) / time) : 1;
      now.current = [from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k];
      setPoint(now.current);
      if (k < 1) raf = requestAnimationFrame(tick); else setWalking(false);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [x, y]);
  const tall = tallAt(point[1]) * (who === "pixel" ? .96 : 1);
  return <div className="torre-walk-actor torre-companion" data-cast={who} data-aside={aside || undefined}
    style={{ left: asPercent(point[0]), top: asPercent(point[1]), height: tall, width: tall * 1.1, zIndex: stackOrder({ y: point[1] }) }}>
    <i className="torre-ground-shadow" />
    <Actor who={who} pose={walking ? "anda" : pose} facing={(walking ? x : lookAt) > point[0] ? "derecha" : "izquierda"} height={tall} art={art} />
  </div>;
}
