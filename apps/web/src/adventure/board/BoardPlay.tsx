import React, { useEffect, useRef, useState } from "react";
import { castLine, type StoryInput } from "@sylzei/core";
import type { Beat, Hero, Line, Stone, StoryState } from "@sylzei/content-schemas";
import type { BoardId } from "../../content/torre/tableros.js";
import { GoalIcon } from "../GoalIcon.js";
import { Actor, hasBody, type ActorPose } from "../Actor.js";
import type { CastArt, CastId } from "../cast-art.js";
import { DialoguePanel, QuestionBubble } from "../dialogue/DialoguePanel.js";
import { dialogueLines, type SpokenLine } from "../dialogue/dialogue.js";
import { notes as play } from "../sound/browser-sound.js";
import { Pieces, StoneBoard, type StoneView } from "./StoneBoard.js";

const NAMES: Record<string, string> = { max: "Max", nova: "Nova", pixel: "Pixel", static: "la pantalla" };
const branches = (n: number) => `${n} ${n > 1 ? "ramas" : "rama"}`;

export interface BoardPlayProps {
  board: BoardId; beat: Beat; story: StoryState; hero: Hero; art?: CastArt;
  /** What is still to be said before the child acts. */
  cue: readonly SpokenLine[]; cueId: string; onCue: () => void; onDelivery: (line: SpokenLine) => void;
  /** An answer laid on the table that nobody has checked. */
  ready?: readonly Stone[];
  /** The stone where the light stopped, while it is being explained. */
  wrong?: { stone: number; note: Stone };
  offerHint: boolean;
  /** The child already touched a stone here: the ideas are not told again. */
  begun: boolean;
  onInput: (input: StoryInput) => void;
  /** Lights the row stone by stone; the engine says where it stops. */
  onLight: () => void; lit: number;
  poseFor: (line: SpokenLine) => ActorPose;
}

export function BoardPlay(props: BoardPlayProps) {
  const { beat } = props;
  if (props.cue.length || beat.kind === "TALK") return <Talking {...props} />;
  if (beat.kind === "EXAMPLE") return <Example {...props} beat={beat} />;
  if (beat.kind === "IDEAS") return <Ideas {...props} beat={beat} />;
  if (beat.kind === "BUILD") return <Build {...props} beat={beat} />;
  return null;
}

type Of<K extends Beat["kind"]> = Omit<BoardPlayProps, "beat"> & { beat: Extract<Beat, { kind: K }> };
const bare = (look: StoneView["look"]): StoneView => ({ note: null, look });

/** The two rows as the story has them now. */
function rows({ board, beat, story, ready, wrong }: BoardPlayProps): { heard: StoneView[]; ours: StoneView[] } {
  if (beat.kind === "IDEAS" || beat.kind === "BUILD") {
    const state = story.board, known = (i: number) => i < beat.heard || !!state?.revealed.includes(i);
    const placed = (i: number): StoneView => wrong?.stone === i ? { note: wrong.note, look: "ours", mark: "wrong" } : ({ ...(state?.placed[i] ? { note: state.placed[i]!, look: known(i) ? "sure" as const : "ours" as const } : bare("empty")) });
    const heard = beat.notes.map((note, i): StoneView => known(i) ? { note, look: "sure" } : bare("covered"));
    const ours = beat.notes.map((_, i): StoneView => ready && beat.kind === "IDEAS" && i >= beat.heard ? { note: ready[i]!, look: "copied" } : placed(i));
    // On the tiles both rows are the same stones.
    return { heard: board === "baldosas" && beat.kind === "BUILD" ? ours : heard, ours };
  }
  return { heard: Array.from({ length: 6 }, (_, i) => i < 3 ? { note: (i + 1) as Stone, look: "sure" } : bare("covered")), ours: Array.from({ length: 6 }, (_, i) => ready ? { note: ready[i]!, look: i < 3 ? "sure" : "copied" } : bare("empty")) };
}

/** Who speaks stands beside the bubble, and who answers, at the other side: «your idea» is said to somebody. */
function Speech({ who, to, pose, art, children }: { who: string; to?: string; pose: ActorPose; art?: CastArt; children: React.ReactNode }) {
  const tall = window.innerWidth < 500 || window.innerHeight < 480 ? 88 : 128, body = hasBody(who as CastId, art);
  const listens = !!to && hasBody(to as CastId, art);
  return <div className="torre-dock-talk" data-two={listens || undefined}>{body && <div className="torre-dock-cast" data-cast={who} style={{ width: tall * 1.1, height: tall }}><i className="torre-ground-shadow" /><Actor who={who as CastId} pose={pose} facing="derecha" height={tall} art={art} /></div>}{children}
    {listens && <div className="torre-dock-cast" style={{ width: tall * 1.1, height: tall }}><i className="torre-ground-shadow" /><Actor who={to as CastId} pose="quieto" facing="izquierda" height={tall} art={art} /></div>}</div>;
}
const Goal = ({ line, hero, onDelivery }: { line?: Line; hero: Hero; onDelivery: (line: SpokenLine) => void }) => {
  const spoken = line && dialogueLines([line], hero)[0], said = useRef(false);
  useEffect(() => { if (spoken && !said.current) { said.current = true; onDelivery(spoken); } }, []);
  return spoken ? <div className="torre-walk-heading"><button type="button" className="torre-goal" title="Oírlo otra vez" onClick={() => onDelivery(spoken)}><GoalIcon /><span>{spoken.text}</span></button></div> : null;
};

function Talking(props: BoardPlayProps) {
  const [line, setLine] = useState(props.cue[0]!);
  const { heard, ours } = rows(props);
  return <StoneBoard board={props.board} heard={heard} ours={ours} art={props.art} dock={<Speech who={line.who} to={props.cue.find(l => l.who !== line.who)?.who} pose={props.poseFor(line)} art={props.art}>
    <DialoguePanel beatId={props.cueId} lines={props.cue} onComplete={props.onCue} onDelivery={spoken => { setLine(spoken); props.onDelivery(spoken); }} /></Speech>} />;
}

/** One sentence of a guided moment. */
function Say({ line, hero, art, poseFor, onDelivery, onNext }: { line: Line; onNext: () => void } & Pick<BoardPlayProps, "hero" | "art" | "poseFor" | "onDelivery">) {
  const [lines] = useState(() => dialogueLines([line], hero));
  return <Speech who={lines[0]!.who} pose={poseFor(lines[0]!)} art={art}><DialoguePanel beatId={line.text} lines={lines} onComplete={onNext} onDelivery={onDelivery} /></Speech>;
}
function Ask({ line, hero, art, poseFor, onDelivery }: { line: Line } & Pick<BoardPlayProps, "hero" | "art" | "poseFor" | "onDelivery">) {
  const [spoken] = useState(() => dialogueLines([line], hero)[0]!);
  return <Speech who={spoken.who} pose={poseFor(spoken)} art={art}><QuestionBubble line={spoken} onDelivery={onDelivery} /></Speech>;
}

type Step = "offer" | "listen" | "question" | "ideaA" | "ideaB" | "look" | "answer" | "fill" | "miss" | "summary" | "onwards";
/** An easy one solved together before the first challenge. */
function Example({ beat, ...props }: Of<"EXAMPLE">) {
  const [step, setStep] = useState<Step>("offer"), [last, setLast] = useState<Stone | null>(null);
  const { song: { notes, heard: n }, say } = beat, settled = ["answer", "fill", "miss", "summary", "onwards"].includes(step);
  const idea = step === "ideaA" ? notes[n]! : step === "ideaB" ? 3 : null;
  const heard = notes.map((note, i): StoneView => i < n || (i === n && settled) ? { note, look: "sure" }
    : i === n && idea ? { note: idea as Stone, look: "idea" }
      : i === n + 1 && last ? { note: last, look: "ours", mark: step === "miss" ? "wrong" : undefined }
        : { ...bare("covered"), mark: (i === n && step === "look") || (i === n + 1 && (step === "answer" || step === "fill")) ? "ask" : undefined });
  const next: Partial<Record<Step, Step>> = { listen: "question", question: "ideaA", ideaA: "ideaB", ideaB: "look", miss: "fill", summary: "onwards" };
  useEffect(() => {
    if (step === "listen") play(notes.slice(0, n), .43);
    if (idea) play([idea]);
    if (step === "answer") play([notes[n]!]);
    if (step === "miss") play(notes.slice(0, n + 1), .43);
    if (step === "summary") play(notes, .3);
  }, [step]);
  const chat = { ...props, key: step };
  return <StoneBoard board={props.board} heard={heard} art={props.art} onHeard={step === "look" ? i => { if (i === n) setStep("answer"); } : undefined} dock={
    step === "offer" ? <><Ask {...chat} line={say.offer} /><div className="torre-choices">
      <button type="button" className="torre-paper" data-choice onClick={() => setStep("listen")}>Sí, enséñame</button>
      <button type="button" className="torre-paper" data-choice onClick={() => props.onInput({ type: "NEXT" })}>Ya sé jugar</button></div></>
      : step === "look" ? <Ask {...chat} line={say.look} />
        : step === "answer" || step === "fill" ? <><Ask {...chat} key="answer" line={say.answer} /><Pieces upTo={3} onPick={note => { setLast(note); play([note]); setStep(note === notes[n + 1] ? "summary" : "miss"); }} /></>
          : <Say {...chat} line={say[step]} onNext={() => { if (step === "miss") setLast(null); if (step === "onwards") props.onInput({ type: "NEXT" }); else setStep(next[step]!); }} />} />;
}

/** Two ideas fit. Which stone tells them apart? */
function Ideas({ beat, ...props }: Of<"IDEAS">) {
  const [told, setTold] = useState(props.begun ? 2 : 0), [seen, setSeen] = useState<number | null>(null), [asked, setAsked] = useState<number | null>(null);
  const showing = told < 2 ? told : seen;
  const base = rows({ ...props, beat });
  const heard = base.heard.map((s, i): StoneView => s.look !== "covered" ? s
    : showing !== null && asked === null ? { note: beat.ideas[showing]!.notes[i]!, look: ideaLook(showing), mark: told < 2 ? undefined : "ask" } : { ...s, mark: asked === i || (asked === null && told === 2) ? "ask" : undefined });
  function ideaLook(k: number): StoneView["look"] { return beat.ideas[k]!.line.who === "static" ? "copied" : "idea"; }
  useEffect(() => { if (showing !== null && asked === null) play(beat.ideas[showing]!.notes.slice(beat.heard)); }, [showing]);
  const chat = { hero: props.hero, art: props.art, poseFor: props.poseFor, onDelivery: props.onDelivery };
  const who = (k: number) => NAMES[castLine(beat.ideas[k]!.line, props.hero)!.who]!;
  const options = (text: (k: number) => string, act: (k: number) => void) => <div className="torre-choices">{[0, 1].map(k => <button key={k} type="button" className="torre-paper" data-choice={asked !== null || undefined} data-idea-button={asked === null || undefined}
    data-tempting={beat.ideas[k]!.line.who === "static" || undefined} aria-pressed={asked === null ? seen === k : undefined} onClick={() => act(k)}>{text(k)}</button>)}</div>;
  return <StoneBoard board={props.board} heard={heard} ours={base.ours} art={props.art} onHeard={told < 2 || asked !== null ? undefined : i => {
    // If both ideas say the same there is nothing to guess: the engine explains it.
    if (i < beat.heard || props.story.board?.revealed.includes(i) || beat.ideas[0].notes[i] === beat.ideas[1].notes[i]) props.onInput({ type: "REVEAL", stone: i });
    else { setSeen(null); setAsked(i); }
  }} dock={told < 2 ? <Say key={told} {...chat} line={beat.ideas[told]!.line} onNext={() => setTold(told + 1)} />
    : asked !== null ? <><Ask {...chat} line={beat.say.predict} />{options(k => `${branches(beat.ideas[k]!.notes[asked]!)}, como dice ${who(k)}`, () => { play([beat.notes[asked]!]); props.onInput({ type: "REVEAL", stone: asked }); })}</>
      : <><Goal line={beat.goal} hero={props.hero} onDelivery={props.onDelivery} />{options(k => `Ver la idea de ${who(k)}`, k => { setSeen(k); props.onDelivery(dialogueLines([beat.ideas[k]!.line], props.hero)[0]!); })}</>} />;
}

function Build({ beat, ...props }: Of<"BUILD">) {
  const board = props.story.board!, fixed = (i: number) => i < beat.heard || board.revealed.includes(i);
  const gap = (from = 0) => { const at = board.placed.findIndex((n, i) => i >= from && n === null); return at < 0 ? null : at; };
  const [chosen, choose] = useState<number | null>(null), [changing, setChanging] = useState(false);
  const active = props.lit >= 0 ? null : chosen ?? gap(), full = gap() === null;
  const base = rows({ ...props, beat });
  const light = (list: StoneView[]) => list.map((s, i): StoneView => ({ ...s, mark: i <= props.lit ? "lit" : i === active || (changing && !fixed(i)) ? "ask" : s.mark }));
  const tap = (i: number) => {
    if (props.lit >= 0) return;
    if (fixed(i)) { play([beat.notes[i]!]); return; }
    // A second touch takes the light away.
    if ((chosen === i || changing) && board.placed[i] !== null) props.onInput({ type: "PLACE", stone: i, note: null });
    setChanging(false);
    choose(i);
  };
  const two = props.board === "mesa";
  return <StoneBoard board={props.board} heard={two ? base.heard : light(base.heard)} ours={light(base.ours)} art={props.art} onHeard={tap} onOurs={tap} dock={props.lit >= 0 ? null : <>
    <Goal line={beat.goal} hero={props.hero} onDelivery={props.onDelivery} />
    {active !== null && <Pieces upTo={4} onPick={note => { play([note]); props.onInput({ type: "PLACE", stone: active, note }); choose(null); }} />}
    <div className="torre-choices">
      {full && <button type="button" className="torre-paper" data-choice data-main onClick={props.onLight}>Encender la fila</button>}
      {full ? <button type="button" className="torre-paper" data-choice aria-pressed={changing} onClick={() => { choose(null); setChanging(!changing); }}>{changing ? "Toca la luz" : "Cambiar una luz"}</button>
        : <button type="button" className="torre-paper" data-choice data-offer={props.offerHint || undefined} onClick={() => props.onInput({ type: "HINT" })}>Pista</button>}
    </div></>} />;
}
