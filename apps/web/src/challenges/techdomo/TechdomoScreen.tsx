import React, { Suspense, lazy, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Hero, TeachFeature, TeachPiece, TeachPlace } from "@sylzei/content-schemas";

import { textOf, voiceOf } from "../../content/techdomo/frases.js";
import { TechdomoBoard, type TechdomoMachinePlacement, type TechdomoPlacement } from "./TechdomoBoard.js";
import { TECH_DOMO_LEVELS, startTechdomo, stepTechdomo, techdomoPhrases, type TechdomoSession } from "./session.js";
import { gameCue, primeGameAudio } from "../../utils/gameAudio.js";
import { deviceAudioMuted } from "./sound.js";
import type { Anchors } from "./stage/workshop.js";
import "./techdomo-screen.css";

// La escena se pide aparte: `three` no entra en el paquete de la aplicación.
const TechdomoStage = lazy(() => import("./stage/TechdomoStage.js").then((m) => ({ default: m.TechdomoStage })));

export interface TechdomoScreenProps {
  readonly level: number;
  readonly hero: Hero;
  readonly seed?: number;
  readonly onExit?: () => void;
  readonly onLevel?: (level: number) => void;
  /** Sin sonido si el adulto lo ha quitado. Los efectos son del sintetizador de la casa, sin grabaciones. */
  readonly muted?: boolean;
}

/** Lo que el tablero tiene que marcar en este momento. Se limpia al reintentar. */
interface Marks {
  readonly machine: readonly TechdomoMachinePlacement[];
  readonly lit: readonly number[];
  readonly crossed: readonly TeachFeature[];
  readonly extra?: { readonly piece: TeachPiece; readonly tray: TeachPlace };
  readonly rule: boolean;
  readonly refused?: number;
}
const NO_MARKS: Marks = { machine: [], lit: [], crossed: [], rule: false };

const speaker = (hero: Hero, who: "hero" | "pixel") => (who === "hero" ? (hero === "max" ? "Max" : "Nova") : "Pixel");

/** Dos piezas son la misma si coinciden en todo lo que se ve. */
const mismaPieza = (a: TeachPiece, b: TeachPiece) =>
  a.shape === b.shape && a.color === b.color && a.hole === b.hole && a.size === b.size && a.mark === b.mark;

/** Pantalla de prueba del Techdomo: frases aprobadas, tablero y botones. No guarda nada. */
export function TechdomoScreen({ level, hero, seed, onExit, onLevel, muted: asked }: TechdomoScreenProps) {
  // El silencio del aparato manda: si el adulto lo ha apagado, no suena nada.
  const [muted, setMuted] = useState(() => asked ?? deviceAudioMuted());
  useEffect(() => {
    const read = () => setMuted(asked ?? deviceAudioMuted());
    read();
    window.addEventListener("storage", read);
    return () => window.removeEventListener("storage", read);
  }, [asked]);
  const [session, setSession] = useState<TechdomoSession>(() => startTechdomo(level, seed ?? (Date.now() >>> 0)));
  const [said, setSaid] = useState(0);
  const [marks, setMarks] = useState<Marks>(NO_MARKS);
  const [selected, setSelected] = useState<number>();
  const [anchors, setAnchors] = useState<Anchors | undefined>(undefined);
  const bubble = useRef<HTMLButtonElement>(null);
  const phrases = techdomoPhrases(session);
  const talking = said < phrases.length;
  const line = talking ? phrases[said]! : null;

  // Cambiar de nivel es empezar de cero: ni frases dichas, ni marcas, ni pieza elegida. Se hace al pintar y no
  // en un efecto: un efecto corre también al abrir, llega tarde y se traga el primer toque.
  const [shown, setShown] = useState({ level, seed });
  if (shown.level !== level || shown.seed !== seed) {
    setShown({ level, seed });
    setSession(startTechdomo(level, seed ?? (Date.now() >>> 0)));
    setSaid(0);
    setMarks(NO_MARKS);
    setSelected(undefined);
  }

  useLayoutEffect(() => {
    bubble.current?.focus({ preventScroll: true });
  }, [said, session.phase]);

  /** Un paso de la sesión: se dicen sus frases desde el principio y se marcan sus efectos. */
  function move(result: ReturnType<typeof stepTechdomo>, keep: "none" | "machine" | "lit") {
    if (result.session.phase === "won") gameCue("success", muted);
    else if (result.session.phase === "failed") gameCue("error", muted);
    else if (result.effects.length) gameCue("place", muted);
    const classified = result.effects.find((e) => e.kind === "classified") as { placements: readonly TechdomoMachinePlacement[] } | undefined;
    const crossed = result.effects.find((e) => e.kind === "crossed") as { features: readonly TeachFeature[] } | undefined;
    const extra = result.effects.find((e) => e.kind === "extra") as { piece: TeachPiece } | undefined;
    const lit = result.effects.find((e) => e.kind === "lit") as { pieces: readonly number[] } | undefined;
    const rule = result.effects.some((e) => e.kind === "rule");
    const refused = result.effects.find((e) => e.kind === "refused") as { piece: number } | undefined;
    setSession(result.session);
    setSaid(0);
    setMarks((before) => ({
      machine: classified?.placements ?? (keep === "none" ? [] : before.machine),
      crossed: crossed?.features ?? (keep === "none" ? [] : before.crossed),
      extra: extra === undefined ? (keep === "none" ? undefined : before.extra) : extraAt(result.session, extra.piece),
      lit: lit?.pieces ?? (keep === "lit" ? before.lit : []),
      rule: rule || (keep === "lit" && before.rule),
      refused: refused?.piece,
    }));
  }

  function advance() {
    if (said + 1 < phrases.length) { setSaid(said + 1); return; }
    if (session.phase === "intro") move(stepTechdomo(session, { kind: "begin" }), "none");
    else if (session.phase === "failed") move(stepTechdomo(session, { kind: "retry" }), "none");
    // Una frase suelta (la pista, por ejemplo) se pasa y se calla: el tablero vuelve a estar libre.
    else setSaid(phrases.length);
  }

  const placed: readonly TechdomoPlacement[] = useMemo(
    () => session.play.placed.map((x) => ({ piece: x.piece, place: x.place })),
    [session.play.placed],
  );
  const ready = session.case.mode === "TEACH" ? placed.length === session.case.slots
    : session.case.mode === "PREDICT" ? placed.length === session.case.pieces.length : false;
  // Lo que ya viene puesto en las bandejas: en el 7, las piezas del caso; en predecir, los ejemplos y lo que
  // la máquina ha colocado delante. La escena lo dibuja para que se vea qué hay en cada bandeja.
  const pieces = useMemo<readonly TeachPiece[]>(() => {
    const c = session.case;
    if (c.mode !== "PREDICT") return c.pieces;
    const vistas = [...c.examples, ...c.shown].map((s) => s.piece);
    const fuera = vistas.filter((p) => !c.pieces.some((q) => mismaPieza(q, p)));
    return [...c.pieces, ...fuera];
  }, [session.case]);
  // El hueco de cada bandeja enseña el rasgo que decide, y solo ese: si la regla es la forma, cada bandeja
  // lleva su forma; si es el agujero, un agujero; si el tamaño, grande o pequeño; si el dibujo, rayas;
  // si el color, una mancha de ese color. Antes, con cualquier regla, salían un cuadrado y un círculo.
  const hints = useMemo(() => {
    const c = session.case;
    const base = { shape: 0, color: 0, hole: 0, size: 0, mark: 0 };
    const de = (valor: 0 | 1) => {
      if (c.target === "shape") return [{ ...base, shape: valor }];
      if (c.target === "hole") return [{ ...base, shape: 0, hole: valor }];
      if (c.target === "size") return [{ ...base, shape: 0, size: valor }];
      if (c.target === "mark") return [{ ...base, shape: 0, mark: valor }];
      return [{ ...base, shape: 0, color: valor, filled: true }];
    };
    return { LEFT: de(0), RIGHT: de(1) };
  }, [session.case]);
  const fixed = useMemo<readonly { readonly piece: number; readonly place: TeachPlace }[]>(() => {
    const c = session.case;
    const indexOf = (p: TeachPiece) => pieces.findIndex((q) => mismaPieza(q, p));
    if (c.mode === "SPOT") return c.pieces.map((_, i) => ({ piece: i, place: c.trays[i]! }));
    if (c.mode === "PREDICT") {
      return [...c.examples.map((e) => ({ piece: indexOf(e.piece), place: e.tray })),
        ...c.shown.map((s) => ({ piece: indexOf(s.piece), place: s.tray }))]
        .filter((x) => x.piece >= 0);
    }
    return [];
  }, [session.case, pieces]);
  const won = session.phase === "won";
  // En predecir el botón no enseña: comprueba lo que el niño ha predicho.
  const checkLabel = session.case.mode === "PREDICT" ? "Comprobar" : "Enseñar";
  const check = !won && session.case.mode !== "SPOT"
    ? <button type="button" className="techdomo-screen__big" data-techdomo-check
        // Se coloca por su centro y crece hacia los lados: en el móvil el disco es pequeño y el texto
        // se salía. Así la palabra cabe siempre y sigue centrada en su disco.
        // Se coloca por su centro y crece hacia los lados. Y baja por debajo de la última pieza: el botón
        // no puede tapar nada de lo que hay que mirar para decidir.
        style={anchors ? (() => {
          const bajo = Math.max(anchors.button.y + anchors.button.h / 2,
            ...Object.values(anchors.pieces).map((r) => r.y + r.h + 12 + anchors.button.h / 2));
          return { left: `${anchors.button.x + anchors.button.w / 2}px`, top: `${bajo}px`, minInlineSize: `${anchors.button.w}px`, minBlockSize: `${anchors.button.h}px`, transform: "translate(-50%, -50%)" };
        })() : undefined}
        disabled={talking || !ready} onClick={() => move(stepTechdomo(session, { kind: "check" }), "none")}>{checkLabel}</button>
    : null;
  const canAdvance = talking;

  return <main className="techdomo-screen" data-techdomo-muted={muted || undefined} onPointerDown={(e) => primeGameAudio(e.nativeEvent, muted)}>
    <header className="techdomo-screen__head">
      {onExit && <button type="button" className="torre-walk-back techdomo-screen__back" onClick={onExit} aria-label="Volver">‹</button>}
      <ol className="techdomo-screen__dots" aria-label={`Nivel ${session.level} de ${TECH_DOMO_LEVELS}`}>
        {Array.from({ length: 10 }, (_, i) => (
          <li key={i} data-dot={i} data-on={i < ((session.level - 1) % 10) + 1 || undefined} aria-current={i === (session.level - 1) % 10 ? "step" : undefined} />
        ))}
      </ol>
      <p className="techdomo-screen__mode" aria-live="polite">{session.case.mode === "SPOT" ? "Encuentra la pieza mal puesta" : session.case.mode === "PREDICT" ? "¿Dónde la pondrá?" : "Enséñale con dos piezas"}</p>
    </header>
    {line && <section className="techdomo-screen__bubble" aria-label="Lo que dicen">
      <strong>{speaker(hero, line.who)}</strong>
      <p data-techdomo-line>{textOf(line)}</p>
      {canAdvance && <button type="button" ref={bubble} data-techdomo-next onClick={advance}>Siguiente</button>}
      <span className="techdomo-screen__voice" data-voice={voiceOf(line, hero)} aria-hidden="true"/>
    </section>}
    <div className="techdomo-screen__stage">
      <Suspense fallback={null}>
        <TechdomoStage case={session.case} pieces={pieces} placed={placed} fixed={fixed} hints={hints}
          unsure={session.case.mode === "PREDICT" && session.case.unsure}
          machine={marks.machine.map((m) => ({ piece: m.piece, place: m.tray as TeachPlace }))}
          mood={won ? "happy" : session.phase === "failed" ? "wrong" : selected !== undefined ? "look" : "sleep"}
          onAnchors={setAnchors} />
      </Suspense>
    <TechdomoBoard case={session.case} pieces={pieces} placed={placed} machine={marks.machine} lit={marks.lit} crossed={marks.crossed}
      extra={marks.extra} rule={marks.rule} refused={marks.refused} anchors={anchors} selected={selected} busy={talking || won}
      onSelect={(piece) => { gameCue("rotate", muted); setSelected(selected === piece ? undefined : piece); }}
      onPlace={(place: TeachPlace) => {
        if (selected === undefined) return;
        const result = stepTechdomo(session, { kind: "place", piece: selected, place });
        move(result, "machine");
        // Si la bandeja no era, la pieza vuelve marcada y la elección sigue: se puede probar la otra.
        if (!result.effects.some((e) => e.kind === "refused")) setSelected(undefined);
      }}
      onRemove={(piece) => { move(stepTechdomo(session, { kind: "remove", piece }), "machine"); setSelected(undefined); }}
      onDrop={(piece, place) => { move(stepTechdomo(session, { kind: "place", piece, place }), "machine"); setSelected(undefined); }}
      onTap={(piece) => {
        const c = session.case;
        if (c.mode !== "SPOT") return;
        move(stepTechdomo(session, { kind: "place", piece, place: c.pieces[piece]![c.target] === 0 ? "LEFT" : "RIGHT" }), "machine");
      }} />
    </div>
    <div className="techdomo-screen__actions">
      {!won && <button type="button" className="techdomo-screen__hint" data-techdomo-hint
        disabled={talking} onClick={() => move(stepTechdomo(session, { kind: "hint" }), "lit")}>Una pista</button>}
      {won && !talking && session.level < TECH_DOMO_LEVELS && <button type="button" className="techdomo-screen__big" data-techdomo-next-level
        onClick={() => onLevel?.(session.level + 1)}>Nivel {session.level + 1}</button>}
      {won && !talking && session.level >= TECH_DOMO_LEVELS && <p role="status">Los treinta niveles están hechos.</p>}
    </div>
    {/* Capa fija: el botón de enseñar no cambia de sitio en el árbol, solo de coordenadas. */}
    <div className="techdomo-screen__layer">{check}</div>
  </main>;
}

/** La pieza de justicia va a la bandeja que le toca según lo que la máquina entendió mal. */
function extraAt(session: TechdomoSession, piece: TeachPiece): { piece: TeachPiece; tray: TeachPlace } {
  const learned = session.learned ?? session.case.target;
  return { piece, tray: piece[learned] === 0 ? "LEFT" : "RIGHT" };
}
