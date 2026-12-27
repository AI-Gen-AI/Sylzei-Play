import React, { useLayoutEffect, useRef, useState } from "react";
import type { Hero, TeachPlace } from "@sylzei/content-schemas";

import { textOf, voiceOf } from "../../content/techdomo/frases.js";
import { TechdomoBoard, type TechdomoMachinePlacement, type TechdomoPlacement } from "./TechdomoBoard.js";
import { TECH_DOMO_LEVELS, startTechdomo, stepTechdomo, techdomoPhrases, type TechdomoSession } from "./session.js";
import "./techdomo-screen.css";

export interface TechdomoScreenProps {
  readonly level: number;
  readonly hero: Hero;
  readonly seed?: number;
  readonly onExit?: () => void;
  readonly onLevel?: (level: number) => void;
}

const speaker = (hero: Hero, who: "hero" | "pixel") => (who === "hero" ? (hero === "max" ? "Max" : "Nova") : "Pixel");

/** Pantalla de prueba del Techdomo: frases aprobadas, tablero y botón de enseñar. No guarda nada. */
export function TechdomoScreen({ level, hero, seed, onExit, onLevel }: TechdomoScreenProps) {
  const [session, setSession] = useState<TechdomoSession>(() => startTechdomo(level, seed ?? (Date.now() >>> 0)));
  const [machine, setMachine] = useState<readonly TechdomoMachinePlacement[]>([]);
  const [selected, setSelected] = useState<number>();
  const [said, setSaid] = useState(0);
  const bubble = useRef<HTMLButtonElement>(null);
  const phrases = techdomoPhrases(session);
  const talking = said < phrases.length;
  const line = talking ? phrases[said]! : null;

  useLayoutEffect(() => {
    bubble.current?.focus({ preventScroll: true });
  }, [said, session.phase]);

  function advance() {
    if (said + 1 < phrases.length) { setSaid(said + 1); return; }
    setSaid(0);
    if (session.phase === "intro") setSession(stepTechdomo(session, { kind: "begin" }).session);
    else if (session.phase === "failed") {
      setMachine([]);
      setSession(stepTechdomo(session, { kind: "retry" }).session);
    }
  }

  function apply(result: ReturnType<typeof stepTechdomo>) {
    setSession(result.session);
    const classified = result.effects.find((e) => e.kind === "classified") as { placements: readonly TechdomoMachinePlacement[] } | undefined;
    if (classified) setMachine(classified.placements);
  }

  const placed: readonly TechdomoPlacement[] = session.play.placed.map((x) => ({ piece: x.piece, place: x.place }));
  const lit = session.attempt >= 3 ? session.case.pieces.map((_, i) => i).filter((i) => !placed.some((x) => x.piece === i)) : [];
  const crossed = session.phase === "failed" && session.case.mode === "PREDICT" ? session.case.features : [];
  const ready = session.case.mode === "TEACH" ? placed.length === session.case.slots
    : session.case.mode === "PREDICT" ? placed.length === session.case.pieces.length : false;
  const won = session.phase === "won";

  return <main className="techdomo-screen">
    <header className="techdomo-screen__head">
      {onExit && <button type="button" className="torre-walk-back" onClick={onExit}>Volver</button>}
      <p>Nivel {session.level} de {TECH_DOMO_LEVELS}</p>
      <p aria-live="polite">{session.case.mode === "SPOT" ? "Encuentra la pieza mal puesta" : session.case.mode === "PREDICT" ? "¿Dónde la pondrá?" : "Enséñale con dos piezas"}</p>
    </header>
    {line && <section className="techdomo-screen__bubble" aria-label="Lo que dicen">
      <strong>{speaker(hero, line.who)}</strong>
      <p data-techdomo-line>{textOf(line)}</p>
      <button type="button" ref={bubble} data-techdomo-next onClick={advance}>Siguiente</button>
      <span className="techdomo-screen__voice" data-voice={voiceOf(line, hero)} aria-hidden="true"/>
    </section>}
    <TechdomoBoard case={session.case} placed={placed} machine={machine} lit={lit} crossed={crossed}
      selected={selected} busy={talking || won}
      onSelect={(piece) => setSelected(selected === piece ? undefined : piece)}
      onPlace={(place: TeachPlace) => {
        if (selected === undefined) return;
        apply(stepTechdomo(session, { kind: "place", piece: selected, place }));
        setSelected(undefined);
      }}
      onRemove={(piece) => apply(stepTechdomo(session, { kind: "remove", piece }))}
      onTap={(piece) => {
        const c = session.case;
        if (c.mode !== "SPOT") return;
        apply(stepTechdomo(session, { kind: "place", piece, place: c.pieces[piece]![c.target] === 0 ? "LEFT" : "RIGHT" }));
      }} />
    <div className="techdomo-screen__actions">
      {!won && session.case.mode !== "SPOT" && <button type="button" className="torre-walk-back" data-techdomo-check
        disabled={talking || !ready} onClick={() => apply(stepTechdomo(session, { kind: "check" }))}>Enseñar</button>}
      {!won && <button type="button" className="torre-walk-back" data-techdomo-hint
        disabled={talking} onClick={() => apply(stepTechdomo(session, { kind: "hint" }))}>Una pista</button>}
      {won && session.level < TECH_DOMO_LEVELS && <button type="button" className="torre-walk-back" data-techdomo-next-level
        disabled={talking} onClick={() => onLevel?.(session.level + 1)}>Nivel {session.level + 1}</button>}
      {won && session.level >= TECH_DOMO_LEVELS && <p role="status">Los treinta niveles están hechos.</p>}
    </div>
  </main>;
}
