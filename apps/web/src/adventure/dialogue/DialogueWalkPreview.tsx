import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { castLine, currentBeat, guideSpot, JOURNEY_POLICY, journeyGains, resumeStory, spotReady, startStory, stepStory, type StoryEffect, type StoryInput } from "@sylzei/core";
import type { Beat, Hero, JourneyEvent, Line, Stone, StoryScript, StoryState } from "@sylzei/content-schemas";
import type { Point } from "../../content/torre/escenas.js";
import type { zones } from "../../zones/registry.js";
import type { ActorPose, CastArt } from "../cast-art.js";
import { asset } from "../asset.js";
import { shuffle } from "./shuffle.js";
import { GoalIcon } from "../GoalIcon.js";
import { BoardPlay } from "../board/BoardPlay.js";
import { WorldMapView } from "../map/WorldMapView.js";
import { isBoard } from "../../content/torre/tableros.js";
import { notes, setMuted, voice } from "../sound/browser-sound.js";
import { WalkingScene, type Companion } from "../WalkingScene.js";
import { DialoguePanel, QuestionBubble } from "./DialoguePanel.js";
import { dialogueLines, type SpokenLine } from "./dialogue.js";

type Pack = Awaited<ReturnType<typeof zones.load>>;
type WalkState = { story: StoryState; cue: readonly SpokenLine[]; show: ReadonlyMap<string, readonly Stone[]>; occurrence: number; moments: readonly JourneyEvent[];
  /** An unchecked answer lies on the table. */ ready?: readonly Stone[];
  /** Where the light stopped. */ wrong?: { stone: number; note: Stone }; offerHint?: boolean;
  /** The child has already touched a stone in this moment. */ begun?: boolean;
  /** Sentences said while Syn joins them. */ bond: readonly string[] };

const songsIn = (lines: readonly Line[], hero: Hero) => lines.flatMap(line => { const cast = castLine(line, hero); return cast && line.show ? [[cast.voice, line.show] as const] : []; });

/** In memory only: this private walkthrough saves nothing. */
const momentOf = ({ award, assistance }: Extract<StoryEffect, { type: "AWARD" }>, hero: Hero, n: number): JourneyEvent => ({
  eventId: `preview-${n}`, slotId: "slot_1", characterId: `char.${hero}`, kind: award.kind, meritKey: award.meritKey, assistance,
  timestampIso: new Date(n * 1000).toISOString(), localDay: "1970-01-01",
});

function prepare(script: StoryScript, start: StoryState, before: Pick<WalkState, "occurrence" | "moments" | "ready" | "begun"> & { row?: readonly (Stone | null)[] }, effects: readonly StoryEffect[] = []): WalkState {
  let story = start;
  const pending: Line[] = [], moments = [...before.moments], bond: string[] = [];
  const row = before.row;
  let { ready } = before, wrong: WalkState["wrong"], offerHint = false;
  const take = (list: readonly StoryEffect[]) => {
    for (const effect of list) {
      if (effect.type === "SAY") pending.push(effect.line);
      if (effect.type === "REVEALED" && effect.separates) ready = undefined;
      if (effect.type === "WRONG_STONE") wrong = { stone: effect.stone, note: row![effect.stone]! };
      if (effect.type === "OFFER_HINT") offerHint = true;
      if (effect.type === "AWARD") moments.push(momentOf(effect, story.hero, moments.length));
    }
  };
  take(effects);
  if (effects.some(e => e.type === "AWARD" && e.award.kind === "TEACH")) bond.push(...pending.flatMap(line => castLine(line, story.hero)?.voice ?? []));
  for (let i = 0; i <= script.beats.length; i++) {
    const beat = currentBeat(script, story);
    const lines = beat.kind === "TALK" ? [...pending, ...beat.lines] : pending;
    const cue = dialogueLines(lines, story.hero);
    if (beat.kind === "TALK" && isBoard(beat.place)) ready = beat.lines.find(line => line.show)?.show ?? ready;
    if (beat.kind !== "TALK" || cue.length) return { ...before, ready, wrong, offerHint, bond, story, cue, show: new Map(songsIn(lines, story.hero)), moments };
    const next = stepStory(script, story, { type: "NEXT" });
    story = next.state;
    take(next.effects);
  }
  return { ...before, ready, wrong, offerHint, bond, story, cue: [], show: new Map(), moments };
}

/** How each scene is staged. Positions come from the approved mock-up, in % of the picture. */
const STAGE: Record<string, { start: Point; motes: string }> = {
  torre: { start: [66, 79], motes: "#fff3c4" },
  jardines: { start: [42, 87], motes: "#eaffc9" },
};
/** Back from the table: a little further away, so the answers do not cover the hero. */
const AFTER_TABLE = ["pregunta-del-heroe", "ensenar", "mapa-incompleto", "salida"];
const SHADOWS: readonly Point[] = [[78, 56], [85, 55]];

function companionsFor(scene: string, beatId: string, hero: Hero, speaking?: string): Companion[] {
  const buddy = hero === "max" ? "nova" : "max";
  if (scene === "jardines") return [{ id: buddy, at: [27, 90] }];
  const early = beatId === "llegada" || beatId === "patio";
  return [{ id: buddy, at: early ? [79, 76] : ["piedra-despierta", "piedra", "oferta", "oferta-decide", "respuesta-lista"].includes(beatId) ? [37, 88] : AFTER_TABLE.includes(beatId) ? [67, 84] : [65, 86] }, ...(beatId === "idea-de-pixel" || speaking === "pixel" ? [{ id: "pixel" as const, at: [75, 78] as const }] : [])];
}

const poseFor = (line: SpokenLine): ActorPose => /…|¿Y si/.test(line.text) ? "piensa" : /^¡/.test(line.text) ? "celebra" : "habla";
const calmPose = (line: SpokenLine, art: CastArt): ActorPose => {
  const clips = art[line.who as keyof CastArt] as Partial<Record<ActorPose, unknown>> | undefined, pose = poseFor(line);
  return clips?.[pose] ? pose : clips?.habla ? "habla" : "quieto";
};

function Leave({ onStay, onLeave }: { onStay: () => void; onLeave?: () => void }) {
  const stay = useRef<HTMLButtonElement>(null);
  useEffect(() => stay.current?.focus(), []);
  return <div className="torre-end" role="dialog" aria-modal="true" aria-label="¿Salir de la aventura?" onKeyDown={e => { if (e.key === "Escape") onStay(); }}><div>
    <h2>¿Salir de la aventura?</h2><p>La próxima vez empezarás desde el principio.</p>
    <nav><button ref={stay} type="button" className="torre-paper" data-stay onClick={onStay}>Seguir jugando</button>
      {onLeave ? <button type="button" className="torre-paper" onClick={onLeave}>Salir</button> : <a className="torre-paper" href="/jugar">Salir</a>}</nav>
  </div></div>;
}

/** What has just been won flies up to its counter. */
function Gain({ kind, total }: { kind: string; total: number }) {
  const before = useRef(total), [won, setWon] = useState({ amount: 0, total });
  useEffect(() => { if (total > before.current) setWon({ amount: total - before.current, total }); before.current = total; }, [total]);
  return won.amount ? <span key={won.total} className="torre-gain" data-gain={kind} aria-hidden="true" onAnimationEnd={() => setWon({ amount: 0, total })}>{`+${won.amount} ${kind[0]!.toUpperCase()}${kind.slice(1)}`}</span> : null;
}

/** Private walkthrough; narrative runs in memory and nothing is saved on the child's device. */
export function DialogueWalkPreview({ pack, hero, gardens, art, onLeave }: { pack: Pack; hero: Hero; gardens: boolean; art: CastArt; onLeave?: () => void }) {
  const script = pack.story;
  const [active, setActive] = useState(() => {
    const entry = startStory(script, hero).state;
    const story = gardens ? resumeStory(script, { ...entry, beatId: "jardines-llegada", opened: [...entry.opened, "jardines"] }, hero).state : entry;
    return prepare(script, story, { occurrence: 0, moments: [] });
  });
  const [line, setLine] = useState<SpokenLine | null>(active.cue[0] ?? null);
  const [quiet, setQuiet] = useState(false);
  const points = useMemo(() => journeyGains(active.moments, JOURNEY_POLICY).reduce((sum, { gain }) => ({ syl: sum.syl + gain.syl, zei: sum.zei + gain.zei, syn: sum.syn + gain.syn }), { syl: 0, zei: 0, syn: 0 }), [active.moments]);
  const beat = currentBeat(script, active.story), talking = active.cue.length > 0;
  const ask = useMemo(() => !talking && (beat.kind === "CHOICE" || beat.kind === "TEACH") ? dialogueLines([beat.ask], hero)[0] : undefined, [talking, beat, hero]);
  const place = pack.places[beat.place];
  const scene = place?.kind === "scene" && !isBoard(beat.place) ? pack.scenes[place.sceneId] : undefined;
  const guide = beat.kind === "WALK" && !talking ? guideSpot(beat, active.story) : undefined;
  const goal = guide?.goal && castLine(guide.goal, hero);
  // The right reason is written first in the script. One order per visit, so a second try is not a new puzzle.
  const order = useMemo(() => beat.kind === "TEACH" ? shuffle(beat.options) : beat.kind === "CHOICE" ? beat.options.map((option, i) => [option, i] as const) : [], [beat]);
  // Nothing is saved yet, so a touch by mistake must not lose the afternoon.
  const [leaving, setLeaving] = useState(false), begun = active.occurrence > 0;
  const over = !talking && beat.kind === "END", board = isBoard(beat.place) ? beat.place : undefined, onMap = place?.kind === "map";
  // The Torre remembers what has already happened in it.
  const since = (id: string) => script.beats.findIndex(b => b.id === beat.id) >= script.beats.findIndex(b => b.id === id);
  const awake = since("piedra-despierta");
  const main = useRef<HTMLElement>(null);

  const deliver = useCallback((spoken: SpokenLine) => {
    setLine(spoken);
    const url = pack.voices[spoken.voice];
    voice.say(url && asset(url));
    const song = active.show.get(spoken.voice);
    if (song) notes(song.slice(3));
  }, [pack, active.show]);
  const sayGoal = useCallback(() => { const url = goal && pack.voices[goal.voice]; if (url) voice.say(asset(url)); }, [goal?.voice, pack]);

  useLayoutEffect(() => {
    if (talking) return;
    main.current?.querySelector<HTMLElement>("[data-target], [data-choice], [data-chapter-end] h2")?.focus({ preventScroll: true });
  }, [talking, active.occurrence]);
  // The goal is read aloud when it changes, not on every step.
  useEffect(() => { if (guide) sayGoal(); }, [guide?.id, active.occurrence]);
  useEffect(() => () => voice.stop(), []);

  const step = (current: WalkState, input: StoryInput) => {
    const next = stepStory(script, current.story, input);
    return prepare(script, next.state, { occurrence: current.occurrence + 1, moments: current.moments, ready: current.ready, row: current.story.board?.placed, begun: next.state.beatId === current.story.beatId }, next.effects);
  };
  const act = (input: StoryInput) => { voice.stop(); setActive(current => current === active ? step(current, input) : current); };
  // The engine says where the light stops; the screen only lets it be seen.
  const [lit, setLit] = useState(-1), lighting = useRef(0);
  useEffect(() => () => clearTimeout(lighting.current), []);
  const light = () => {
    if (lit >= 0) return;
    const result = step(active, { type: "CHECK" }), row = active.story.board!.placed, stop = result.wrong?.stone ?? row.length;
    voice.stop();
    const walk = (i: number) => {
      if (i < stop) { setLit(i); notes([row[i]!]); }
      lighting.current = window.setTimeout(() => { if (i < stop) walk(i + 1); else { setLit(-1); setActive(current => current === active ? result : current); } }, i < stop ? 260 : 350);
    };
    walk(0);
  };
  const complete = () => {
    voice.stop();
    setActive(current => current !== active ? current : beat.kind === "TALK" ? step(current, { type: "NEXT" }) : { ...current, cue: [], wrong: undefined, occurrence: current.occurrence + 1 });
  };
  const speaking = talking ? line ?? active.cue[0]! : ask;
  const song = speaking && active.show.get(speaking.voice);
  const inTorre = place?.kind === "scene" && place.sceneId === "torre";
  const shadows = ["sombras", "sombras-decide", "cual-era-la-pregunta"].includes(beat.id) ? SHADOWS : undefined;
  const stage = place?.kind === "scene" ? STAGE[place.sceneId] : undefined;

  return <main ref={main} className="torre-walk-preview" data-beat={beat.id} aria-label={script.title}>
    {place?.kind === "scene" && scene && <WalkingScene key={place.sceneId} sceneId={place.sceneId} scene={scene} sceneAssetRoot={pack.sceneAssetRoot}
      hero={hero} start={inTorre && AFTER_TABLE.includes(beat.id) ? [53, 83] : inTorre && since("ejemplo") ? [51, 94] : stage?.start ?? [50, 92]} motes={stage?.motes} art={art} guide={guide} shadows={shadows}
      companions={companionsFor(place.sceneId, beat.id, hero, speaking?.who)}
      lights={inTorre ? awake ? { notes: [1, 2, 3, 1, 2, 3], sure: 6 } : { notes: song ?? [1, 2, 3], sure: 3 } : undefined}
      slab={inTorre && awake} lookAt={inTorre && !awake ? 12 : undefined} bond={!!speaking && active.bond.includes(speaking.voice)}
      onWalk={() => voice.stop()}
      talk={speaking && { who: speaking.who, pose: calmPose(speaking, art), bubble: ask
        ? <QuestionBubble line={ask} onDelivery={deliver} />
        : <DialoguePanel beatId={`${beat.id}:${active.occurrence}`} lines={active.cue} onComplete={complete} onDelivery={deliver} /> }}
      spots={beat.kind === "WALK" && !talking ? beat.spots.filter(spot => !spot.activity && spotReady(beat, active.story, spot)) : []}
      onArrive={input => setActive(current => {
        if (current !== active || talking || beat.kind !== "WALK") return current;
        const spot = beat.spots.find(s => s.id === input.spotId);
        return spot && spotReady(beat, current.story, spot) ? step(current, input) : current;
      })} />}
    {board && <BoardPlay key={`${beat.id}:${talking}`} board={board} beat={beat} story={active.story} hero={hero} art={art} cue={active.cue} cueId={`${beat.id}:${active.occurrence}`} onCue={complete} onDelivery={deliver}
      ready={active.ready} wrong={active.wrong} offerHint={!!active.offerHint} begun={!!active.begun} onInput={act} onLight={light} lit={lit} poseFor={spoken => calmPose(spoken, art)} />}
    {onMap && <WorldMapView hero={hero} art={art} start="torre" open={["ciudadela", "techdomo", "torre", "jardines"]} travel={["jardines"]} onTravel={to => act({ type: "ARRIVE", spotId: to })} />}
    <header className="torre-bar">
      {onLeave ? <button type="button" className="torre-paper" onClick={() => begun && !over ? setLeaving(true) : onLeave()}>Volver</button>
        : <a className="torre-paper" href="/jugar" onClick={e => { if (begun && !over) { e.preventDefault(); setLeaving(true); } }}>Volver</a>}
      <button type="button" className="torre-paper" aria-pressed={!quiet} aria-label="Sonido" onClick={() => { setMuted(!quiet); setQuiet(!quiet); }}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9z" /><path className="wave" d="M16 9a4 4 0 0 1 0 6M18.500 6.500a8 8 0 0 1 0 11" /></svg></button>
      <dl className="torre-points" aria-label="Energía">{(["syl", "zei", "syn"] as const).map(kind => <div key={kind} data-kind={kind}>
        <Gain kind={kind} total={points[kind]} /><dt>{kind[0]!.toUpperCase() + kind.slice(1)}</dt><dd key={points[kind]} data-up={points[kind] > 0 || undefined}>{points[kind]}</dd></div>)}</dl>
    </header>
    {guide && <div className="torre-walk-heading"><button type="button" className="torre-goal" title="Oírlo otra vez" onClick={sayGoal}>
      <GoalIcon /><span>{goal?.text ?? guide.label}</span></button></div>}
    {ask && (beat.kind === "CHOICE" || beat.kind === "TEACH") && <div className="torre-choices">{order.map(([option, i]) => <button key={option.text} type="button" className="torre-paper" data-choice data-tempting={"tempting" in option && option.tempting || undefined}
      onClick={() => act({ type: "PICK", option: i })}>{option.text}</button>)}</div>}
    {leaving && <Leave onStay={() => setLeaving(false)} onLeave={onLeave} />}
    {over && <div className="torre-end" data-chapter-end><div>
      <h2 tabIndex={-1}>Continuará…</h2>
      <p>Has reunido {points.syl + points.zei + points.syn} de energía. La próxima aventura será «La semilla impaciente».</p>
      <nav>{onLeave ? <button type="button" className="torre-paper" onClick={onLeave}>Elegir personaje</button> : <a className="torre-paper" href="/jugar">Volver</a>}</nav>
    </div></div>}
  </main>;
}
