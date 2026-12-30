import { useCallback, useEffect, useMemo, useState } from "react";
import { castLine, guideSpot, JOURNEY_POLICY, ROUTES, sparksTotal } from "@sylzei/core";
import type { Award, Hero, Line, StoryState } from "@sylzei/content-schemas";
import type { ZonePack } from "../../../../../packages/content-schemas/src/zone.schema";
import { OrdersAndPaths } from "../../mechanics/routes/OrdersAndPaths";
import { readDevicePreference } from "../../storage/device-preferences";
import { startGrayZone } from "../../zones/gray-zone-session";
import { asset } from "../../adventure/asset";
import { setMuted, voice } from "../../adventure/sound/browser-sound";
import { gameCue, primeGameAudio } from "../../utils/gameAudio";
import "./biblioteca.css";

const NAME: Record<string, string> = { max: "Max", nova: "Nova", pixel: "Pixel", static: "Señal", nulls: "Los nulos" };
/** Quien habla de verdad: el héroe elegido o su compañero. */
const speakerName = (who: string, hero: Hero) => NAME[who === "hero" ? hero : who === "buddy" ? (hero === "max" ? "nova" : "max") : who] ?? "";

/** La Biblioteca contada: cada momento del guion, y en los retos el tablero de Órdenes y caminos. */
export function BibliotecaScreen({ pack, hero, muted, saved, onAdvance, onFinish }: {
  pack: ZonePack; hero: Hero; /** Si no se dice, manda el silencio del aparato. */ muted?: boolean;
  /** El punto guardado de esta partida, si lo hay. */
  saved?: StoryState | null;
  /** Cada vez que la historia avanza: quien la monta guarda. Con premio, cuando la pagina paga. */
  onAdvance?: (story: StoryState, award?: Award) => void;
  onFinish?: () => void;
}) {
  const zone = useMemo(() => startGrayZone(pack, hero, saved ?? null), [pack, hero, saved]);
  const [view, setView] = useState(() => zone.read());
  const refresh = useCallback((award?: Award) => { setView(zone.read()); onAdvance?.(zone.state(), award); }, [zone, onAdvance]);
  // Lo que dice la historia al fallar y al pedir pista: las frases del guion, no las del tablero.
  const [said, setSaid] = useState<{ miss: boolean; hint: 0 | 1 | 2 }>({ miss: false, hint: 0 });
  // Los puntos de la pagina, para decirlos justo al llegar al momento siguiente.
  const [award, setAward] = useState<{ beatId: string; sparks: number } | null>(null);
  const storedSilence = useMemo(() => readDevicePreference("audioMuted"), []);
  const silent = muted ?? storedSilence;
  const beat = zone.beat();
  // La razón buena no sale siempre la primera: se gira el orden con el nombre del momento.
  const teachOrder = useMemo(() => {
    if (beat.kind !== "TEACH") return [];
    const shift = [...beat.id].reduce((total, letter) => total + letter.charCodeAt(0), 0) % beat.options.length;
    return beat.options.map((_, i) => (i + shift) % beat.options.length);
  }, [beat]);

  // Lo que se pide en este momento: adónde ir, qué hacer o qué se pregunta. Se lee y se oye.
  const asked: Line | undefined = view.phase !== "story" ? undefined
    : beat.kind === "WALK" ? guideSpot(beat, zone.state()).goal
    : beat.kind === "CHALLENGE" ? beat.goal
    : beat.kind === "CHOICE" || beat.kind === "TEACH" ? beat.ask : undefined;
  const recording = (line: Line | undefined) => {
    const url = line && pack.voices[castLine(line, hero)?.voice ?? ""];
    return url && asset(url);
  };
  // Suena al cambiar el momento, no en cada repintado. Avanzar corta la frase anterior.
  useEffect(() => {
    setMuted(silent);
    voice.sayAll([...view.lines.map((line) => line.audioSrc ? asset(line.audioSrc) : undefined), recording(asked)]);
  }, [view, silent]);
  useEffect(() => () => voice.stop(), []);

  function say(cue: "success" | "error") { gameCue(cue, silent); }

  // El sonido solo se abre con un gesto de verdad: el primer toque en la pantalla lo prepara.
  return <section className="biblioteca" data-biblioteca-phase={view.phase}
    onPointerDown={(event) => primeGameAudio(event.nativeEvent, silent)}>
    <header className="biblioteca__head">
      <p className="biblioteca__where">Biblioteca</p>
      <h1>{pack.story.title}</h1>
    </header>

    {(view.lines.length > 0 || beat.kind === "TALK") && <div className="biblioteca__talk" role="log" aria-live="polite">
      {view.lines.map((line, i) => <p key={i} className="biblioteca__line" data-who={line.who}>
        <strong>{NAME[line.who]}</strong> {line.text}
      </p>)}
      {!view.lines.length && <p className="biblioteca__line biblioteca__quiet">…</p>}
    </div>}

      {award && award.beatId === view.beatId && <p className="biblioteca__award" data-biblioteca-award={award.sparks}>
        ¡Has ganado {award.sparks} {award.sparks === 1 ? "chispa" : "chispas"}!
      </p>}
    {view.phase === "finished" && <div className="biblioteca__done">
      <p>Fin del cuento. Las seis ramas están encendidas.</p>
      <button type="button" className="biblioteca__button" onClick={() => { say("success"); onFinish?.(); }}>Salir de la Biblioteca</button>
    </div>}

    {view.phase === "story" && beat.kind === "TALK" && <button type="button" className="biblioteca__button"
      onClick={() => { zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "NEXT" } }); refresh(); }}>Seguir</button>}

    {beat.kind === "WALK" && asked && <p className="biblioteca__goal">{asked.text}</p>}
    {view.phase === "story" && beat.kind === "WALK" && <ul className="biblioteca__spots">
      {beat.spots.map((spot) => <li key={spot.id}>
        <button type="button" className="biblioteca__button" data-spot={spot.id}
          onClick={() => { zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "ARRIVE", spotId: spot.id } }); refresh(); }}>
          {spot.label}
        </button>
      </li>)}
    </ul>}

    {view.phase === "story" && beat.kind === "CHALLENGE" && <div className="biblioteca__board" data-case={beat.caseId}>
      <p className="biblioteca__goal">{beat.goal?.text ?? "Lleva el carrito hasta la estrella."}</p>
      <OrdersAndPaths key={beat.id} challenge={ROUTES[Number(beat.caseId.split(".")[1]) - 1]!}
        muted={silent}
        onTell={(what) => {
          setSaid((now) => what === "edited" ? { miss: false, hint: 0 }
            : what === "failed" ? { ...now, miss: true }
            : { ...now, miss: false, hint: what === "hint2" ? 2 : 1 });
          if (what !== "edited") voice.say(recording(what === "failed" ? beat.miss : beat.hints[Math.min(what === "hint2" ? 2 : 1, beat.hints.length) - 1]));
        }}
        onSolved={() => {
          // Lo que paga la pagina sale de la tabla del juego, no de la pantalla.
          const sparks = beat.award ? sparksTotal(JOURNEY_POLICY.award[beat.award.kind] ?? { syl: 0, zei: 0, syn: 0 }) : 0;
          zone.dispatch({ type: "SOLVED", beatId: view.beatId });
          const next = zone.read();
          setAward(sparks ? { beatId: next.beatId, sparks } : null);
          refresh(beat.award);
        }} />
      {said.miss && <p className="biblioteca__said" data-biblioteca-miss>
        <strong>{speakerName(beat.miss.who, hero)}</strong> {beat.miss.text}
      </p>}
      {said.hint > 0 && <p className="biblioteca__said" data-biblioteca-hint={said.hint}>
        <strong>{speakerName(beat.hints[Math.min(said.hint, beat.hints.length) - 1]!.who, hero)}</strong> {beat.hints[Math.min(said.hint, beat.hints.length) - 1]!.text}
      </p>}
    </div>}

    {view.phase === "story" && beat.kind === "CHOICE" && <div className="biblioteca__choice">
      <p className="biblioteca__goal">{beat.ask.text}</p>
      {beat.options.map((option, i) => <button key={i} type="button" className="biblioteca__button" data-choice={i}
        onClick={() => { zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "PICK", option: i } }); refresh(); }}>
        {option.text}
      </button>)}
    </div>}

    {view.phase === "story" && beat.kind === "TEACH" && <div className="biblioteca__choice">
      <p className="biblioteca__goal">{beat.ask.text}</p>
      {teachOrder.map((i) => <button key={i} type="button" className="biblioteca__button" data-teach={i}
        onClick={() => { say(i === beat.answer ? "success" : "error"); zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "PICK", option: i } }); refresh(); }}>
        {beat.options[i]!.text}
      </button>)}
    </div>}
  </section>;
}
