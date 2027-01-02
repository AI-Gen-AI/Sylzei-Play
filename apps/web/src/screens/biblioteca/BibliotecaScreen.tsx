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
export function BibliotecaScreen({ pack, hero, muted, saved, onAdvance, onFinish, gainOf }: {
  pack: ZonePack; hero: Hero; /** Si no se dice, manda el silencio del aparato. */ muted?: boolean;
  /** El punto guardado de esta partida, si lo hay. */
  saved?: StoryState | null;
  /** Cada vez que la historia avanza: quien la monta guarda. Con premio, cuando la pagina paga. */
  onAdvance?: (story: StoryState, award?: Award, assistance?: "A0" | "A1" | "A2") => void;
  onFinish?: () => void;
  /** Lo que de verdad suma un premio, con la ayuda usada y lo ya ganado. Lo calcula el motor. */
  gainOf?: (award: Award, assistance: "A0" | "A1" | "A2") => number;
}) {
  const zone = useMemo(() => startGrayZone(pack, hero, saved ?? null), [pack, hero, saved]);
  const [view, setView] = useState(() => zone.read());
  const refresh = useCallback((award?: Award, assistance: "A0" | "A1" | "A2" = "A0") => {
    setView(zone.read()); onAdvance?.(zone.state(), award, assistance);
  }, [zone, onAdvance]);
  /** La ayuda que se ha usado en este momento: la pista pedida cuenta. */
  const help = (level: number): "A0" | "A1" | "A2" => level >= 2 ? "A2" : level === 1 ? "A1" : "A0";

  const showAward = (paid?: Award, assistance: "A0" | "A1" | "A2" = "A0") => {
    if (!paid) return;
    const next = zone.read();
    const sparks = gainOf ? gainOf(paid, assistance) : sparksTotal(JOURNEY_POLICY.award[paid.kind] ?? { syl: 0, zei: 0, syn: 0 });
    // Un mérito ya pagado no suma nada: entonces no se dice nada.
    setAward(sparks > 0 ? { beatId: next.beatId, help: assistance, sparks } : null);
  };
  // Lo que dice la historia al fallar y al pedir pista: las frases del guion, no las del tablero.
  const [said, setSaid] = useState<{ miss: boolean; hint: 0 | 1 | 2 }>({ miss: false, hint: 0 });
  // La ayuda usada en este momento no se borra al cambiar una orden: el momento ya la gastó.
  const [usedHelp, setUsedHelp] = useState<0 | 1 | 2>(0);
  // Los puntos de la pagina, para decirlos justo al llegar al momento siguiente.
  const [award, setAward] = useState<{ beatId: string; sparks: number; help: "A0" | "A1" | "A2" } | null>(null);
  // Al cambiar de momento se empieza de cero.
  useEffect(() => { setSaid({ miss: false, hint: 0 }); setUsedHelp(0); }, [view.beatId]);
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
  // El primer bocadillo dice la frase del momento tambien al volver a una partida guardada: el efecto
  // de entrada solo pasa la primera vez, asi que sin esto el cuento empezaba con un relleno vacio.
  const lines = view.lines.length || beat.kind !== "TALK" ? view.lines : beat.lines.flatMap((line) => {
    const said = castLine(line, hero);
    return said ? [{ who: said.who, text: said.text, audioSrc: pack.voices[said.voice] ?? null }] : [];
  });
  // Suena al cambiar el momento, no en cada repintado. Avanzar corta la frase anterior.
  useEffect(() => {
    setMuted(silent);
    voice.sayAll([...lines.map((line) => line.audioSrc ? asset(line.audioSrc) : undefined), recording(asked)]);
  }, [view, silent]);
  useEffect(() => () => voice.stop(), []);

  function say(cue: "success" | "error") { gameCue(cue, silent); }

  // El sonido solo se abre con un gesto de verdad: el primer toque en la pantalla lo prepara.
  return <section className="biblioteca" data-biblioteca-phase={view.phase} data-biblioteca-help={usedHelp}
    onPointerDown={(event) => primeGameAudio(event.nativeEvent, silent)}>
    <header className="biblioteca__head">
      <p className="biblioteca__where">Biblioteca</p>
      <h1>{pack.story.title}</h1>
    </header>

    {(lines.length > 0 || beat.kind === "TALK") && <div className="biblioteca__talk" role="log" aria-live="polite">
      {lines.map((line, i) => <p key={i} className="biblioteca__line" data-who={line.who}>
        <strong>{NAME[line.who]}</strong> {line.text}
      </p>)}
    </div>}

      {award && award.beatId === view.beatId && <p className="biblioteca__award" data-biblioteca-award={award.sparks} data-biblioteca-award-help={award.help}>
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
          onClick={() => {
            zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "ARRIVE", spotId: spot.id } });
            refresh(spot.award); showAward(spot.award);
          }}>
          {spot.label}
        </button>
      </li>)}
    </ul>}

    {view.phase === "story" && beat.kind === "CHALLENGE" && <div className="biblioteca__board" data-case={beat.caseId}
      data-speaking={(said.miss || said.hint > 0) ? "" : undefined}>
      <p className="biblioteca__goal">{beat.goal?.text ?? "Lleva el carrito hasta la estrella."}</p>
      <OrdersAndPaths key={beat.id} challenge={ROUTES[Number(beat.caseId.split(".")[1]) - 1]!}
        muted={silent}
        onTell={(what) => {
          // La ayuda gastada se apunta para el premio; la voz sigue diciendo lo mismo que antes.
          if (what === "hint1") setUsedHelp((now) => (now >= 1 ? now : 1));
          if (what === "hint2") setUsedHelp(2);
          setSaid((now) => what === "edited" ? { miss: false, hint: 0 }
            : what === "failed" ? { ...now, miss: true }
            : { ...now, miss: false, hint: what === "hint2" ? 2 : 1 });
          if (what !== "edited") voice.say(recording(what === "failed" ? beat.miss : beat.hints[Math.min(what === "hint2" ? 2 : 1, beat.hints.length) - 1]));
        }}
        onSolved={() => {
          // Lo que paga la pagina sale de la tabla del juego, no de la pantalla.
          zone.dispatch({ type: "SOLVED", beatId: view.beatId });
          const next = zone.read();
          const used = help(usedHelp);
          const sparks = beat.award ? (gainOf ? gainOf(beat.award, used) : sparksTotal(JOURNEY_POLICY.award[beat.award.kind] ?? { syl: 0, zei: 0, syn: 0 })) : 0;
          setAward(sparks > 0 ? { beatId: next.beatId, sparks, help: used } : null);
          refresh(beat.award, help(usedHelp));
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
        onClick={() => {
          zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "PICK", option: i } });
          refresh(option.award); showAward(option.award);
        }}>
        {option.text}
      </button>)}
    </div>}

    {view.phase === "story" && beat.kind === "TEACH" && <div className="biblioteca__choice">
      <p className="biblioteca__goal">{beat.ask.text}</p>
      {teachOrder.map((i) => <button key={i} type="button" className="biblioteca__button" data-teach={i}
        onClick={() => {
          say(i === beat.answer ? "success" : "error");
          zone.dispatch({ type: "STORY", beatId: view.beatId, input: { type: "PICK", option: i } });
          const paid = i === beat.answer ? beat.award : undefined;
          refresh(paid); showAward(paid);
        }}>
        {beat.options[i]!.text}
      </button>)}
    </div>}
  </section>;
}
