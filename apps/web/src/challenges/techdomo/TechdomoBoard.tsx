import React from "react";
import type { TeachCase, TeachFeature, TeachPiece, TeachPlace } from "@sylzei/content-schemas";

import { describePiece, trayValues } from "./board.js";
import type { Anchors } from "./stage/workshop.js";
import "./techdomo-board.css";

export interface TechdomoPlacement {
  readonly piece: number;
  readonly place: TeachPlace;
}

/** Lo que la máquina ha colocado: los ejemplos, lo que ya puso y lo que dice tras un intento. */
export interface TechdomoMachinePlacement {
  readonly piece: number;
  readonly tray: TeachPlace;
}

export interface TechdomoBoardProps {
  readonly case: TeachCase;
  /** Todas las piezas que se dibujan: las del caso y las que traen los ejemplos de predecir. */
  readonly pieces?: readonly TeachPiece[];
  /** Lo que el niño ha puesto. */
  readonly placed: readonly TechdomoPlacement[];
  /** Dónde pone la máquina cada pieza tras un intento. */
  readonly machine?: readonly TechdomoMachinePlacement[];
  /** Piezas que brillan: las que sirven al tercer intento o la pista. */
  readonly lit?: readonly number[];
  /** Ideas que ya no encajan; se tachan. */
  readonly crossed?: readonly TeachFeature[];
  /** La pieza de justicia (AC-184): la que no estaba y descubre lo que la máquina aprendió mal. */
  readonly extra?: { readonly piece: TeachPiece; readonly tray: TeachPlace };
  /** La pista mira el rasgo: se encienden las bandejas. */
  readonly rule?: boolean;
  /** La pieza que acaba de volver porque su bandeja no era: se marca un momento. */
  readonly refused?: number;
  /** Dónde caen las cosas en la escena. Con anclas, los botones se ponen encima de la escena. */
  readonly anchors?: Anchors;
  readonly selected?: number;
  readonly busy?: boolean;
  readonly onSelect: (piece: number) => void;
  readonly onPlace: (place: TeachPlace) => void;
  readonly onRemove: (piece: number) => void;
  /** En el 7 el niño toca la pieza mal puesta; no hay bandejas que elegir. */
  readonly onTap?: (piece: number) => void;
  /** Arrastrar con el dedo: se suelta la pieza encima de una bandeja y va allí. */
  readonly onDrop?: (piece: number, place: TeachPlace) => void;
}

const COLOURS = ["#2f66d6", "#e89422", "#f49ac4"] as const;
const samePiece = (a: TeachPiece, b: TeachPiece) =>
  a.shape === b.shape && a.color === b.color && a.hole === b.hole && a.size === b.size && a.mark === b.mark;

/** Escena provisional con formas simples: enseña el caso, mueve piezas y reacciona. Sin arte ni dependencias. */
export function TechdomoBoard({ case: c, pieces: todas, placed, machine = [], lit = [], crossed = [], extra, rule = false, refused, anchors, selected, busy = false, onSelect, onPlace, onRemove, onTap, onDrop }: TechdomoBoardProps) {
  // Arrastre con el dedo: se apunta dónde se cogió y, al soltar, se mira qué hay debajo.
  const arrastre = React.useRef<{ piece: number; x: number; y: number } | null>(null);
  const soltar = (e: React.PointerEvent) => {
    const d = arrastre.current;
    arrastre.current = null;
    if (!d || !onDrop) return;
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 14) return; // fue un toque, no un arrastre
    const bajo = document.elementFromPoint(e.clientX, e.clientY)?.closest("[data-tray]") as HTMLElement | null;
    const place = bajo?.getAttribute("data-tray") as TeachPlace | null;
    if (place) onDrop(d.piece, place);
  };
  const piezas = todas ?? c.pieces;
  const values = trayValues(c);
  const labelOf = (place: TeachPlace) =>
    place === "UNSURE" ? "el estante de no se puede saber" : `la bandeja de lo ${values[place === "RIGHT" ? 1 : 0]}`;
  const at = (piece: number) => placed.find((x) => x.piece === piece)?.place;
  // En el 7 las piezas ya están puestas y las que pone la máquina ya se ven en su bandeja:
  // ninguna de las dos se repite en la caja.
  const inBox = c.mode === "SPOT" ? [] : c.pieces.map((_, i) => i)
    .filter((i) => at(i) === undefined && !machine.some((m) => m.piece === i));
  const exampleOf = (piece: TeachPiece) => c.mode === "PREDICT" && c.examples.some((e) => samePiece(e.piece, piece));

  // Las piezas que ya vienen puestas en una bandeja: las del 7 y los ejemplos de predecir. No se repiten en la caja.
  const casePlace = (i: number): TeachPlace | undefined => {
    if (c.mode === "SPOT") return c.trays[i];
    if (c.mode === "PREDICT") {
      const piece = piezas[i]!;
      const ex = c.examples.find((e) => samePiece(e.piece, piece));
      if (ex) return ex.tray;
      const sh = c.shown.find((s) => samePiece(s.piece, piece));
      if (sh) return sh.tray;
    }
    return undefined;
  };

  const shownIn = (place: TeachPlace) => {
    const items: React.ReactNode[] = [];
    if (c.mode === "SPOT") {
      c.pieces.forEach((piece, i) => {
        if (c.trays[i] !== place) return;
        items.push(<li key={`case-${i}`} data-case-piece={i} data-place={place}>
          <button type="button" className="techdomo-piece" data-piece={i} disabled={busy}
            aria-label={describePiece(piece, c.features)} onClick={() => onTap?.(i)}>
            <Piece piece={piece}/>
          </button>
        </li>);
      });
    }
    if (c.mode === "PREDICT") {
      c.examples.forEach((e, k) => {
        if (e.tray !== place) return;
        items.push(<li key={`example-${k}`} data-example={k} data-place={place}>
          <span className="techdomo-chip"><Piece piece={e.piece}/></span>
        </li>);
      });
      c.shown.forEach((s, k) => {
        if (s.tray !== place) return;
        items.push(<li key={`shown-${k}`} data-machine-piece={k} data-place={place}>
          <span className="techdomo-chip"><Piece piece={s.piece}/></span>
        </li>);
      });
    }
    machine.forEach((m) => {
      if (m.tray !== place) return;
      const piece = c.pieces[m.piece]!;
      items.push(<li key={`machine-${m.piece}`} data-machine-piece={m.piece} data-place={place}>
        <span className="techdomo-chip" role="img" aria-label={`${describePiece(piece, c.features)}, puesta por la máquina`}>
          <Piece piece={piece}/><i className="techdomo-machine" aria-hidden="true"/>
        </span>
      </li>);
    });
    if (extra && extra.tray === place) {
      items.push(<li key="machine-extra" data-machine-piece="extra" data-place={place}>
        <span className="techdomo-chip" role="img" aria-label={`${describePiece(extra.piece, c.features)}, puesta por la máquina`}>
          <Piece piece={extra.piece}/><i className="techdomo-machine" aria-hidden="true"/>
        </span>
      </li>);
    }
    placed.forEach((x) => {
      if (x.place !== place) return;
      items.push(<li key={`child-${x.piece}`} data-placed={x.piece} data-place={place}>
        <button type="button" className="techdomo-piece" data-piece={x.piece} data-lit={lit.includes(x.piece) || undefined}
          aria-label={`${describePiece(c.pieces[x.piece]!, c.features)}, en ${labelOf(place)}`}
          disabled={busy} onClick={() => onRemove(x.piece)}>
          <Piece piece={c.pieces[x.piece]!}/>
        </button>
      </li>);
    });
    return items;
  };

  // Con anclas, los botones se ponen encima de la escena: lo que se toca es lo que se ve.
  if (anchors) {
    const at = (rect: { x: number; y: number; w: number; h: number }) =>
      ({ position: "absolute" as const, left: `${rect.x}px`, top: `${rect.y}px`, inlineSize: `${rect.w}px`, blockSize: `${rect.h}px` });
    const isPlaced = (i: number) => placed.some((x) => x.piece === i);
    const isMachine = (i: number) => machine.some((x) => x.piece === i);
    return <section className="techdomo-board techdomo-board--stage" aria-label="La máquina del Techdomo"
      onPointerUp={soltar} onPointerCancel={() => { arrastre.current = null; }}>
      {/* Las bandejas van debajo: si una pieza cae dentro, la pieza es lo que se toca. */}
      {c.mode === "SPOT" && rule && (["LEFT", "RIGHT"] as const).map((place) => (anchors.trays[place] ? (
        // En el 7 no se coloca nada, pero la pista sí enciende las bandejas: se marca sin recibir el dedo.
        <span key={`rule-${place}`} className="techdomo-hot techdomo-hot--case" style={at(anchors.trays[place]!)}
          data-tray={place} data-rule="on" aria-hidden="true" />
      ) : null))}
      {c.mode !== "SPOT" && (["LEFT", "RIGHT"] as const).map((place) => (anchors.trays[place] ? (
        <button key={place} type="button" className="techdomo-hot techdomo-hot--tray" style={at(anchors.trays[place]!)}
          data-tray={place} data-ready={selected !== undefined || undefined} data-rule={rule || undefined}
          aria-label={place === "LEFT" ? `Bandeja de lo ${values[0]}` : `Bandeja de lo ${values[1]}`}
          disabled={busy || selected === undefined} onClick={() => onPlace(place)} />
      ) : null))}
      {c.mode === "PREDICT" && c.unsure && anchors.trays.UNSURE ? (
        <button type="button" className="techdomo-hot techdomo-hot--shelf" style={at(anchors.trays.UNSURE)}
          data-tray="UNSURE" data-ready={selected !== undefined || undefined}
          aria-label="Estante de no se puede saber"
          disabled={busy || selected === undefined} onClick={() => onPlace("UNSURE")}>
          <span className="techdomo-unsure" aria-hidden="true">?</span>
        </button>
      ) : null}
      <div className="techdomo-box">
        {piezas.map((piece, i) => {
          const rect = anchors.pieces[i];
          if (!rect) return null;
          const mine = isPlaced(i);
          const fixedPlace = casePlace(i);
          // Las que traen los ejemplos de predecir no están en el caso: solo se miran en su bandeja.
          if (i >= c.pieces.length) return (
            <span key={i} className="techdomo-hot techdomo-hot--case" style={{ ...at(rect), pointerEvents: "none" }} data-case-piece={i} data-place={fixedPlace} role="img"
              aria-label={`${describePiece(piece, c.features)}, en ${labelOf(fixedPlace ?? "LEFT")}`} />
          );
          // Lo que ya está en una bandeja se toca ahí, no en la caja. En el 7 se toca para señalar la mala;
          // en predecir solo se mira.
          if (fixedPlace !== undefined) return c.mode === "SPOT" ? (
            // En el 7 la pieza se toca: `disabled` la dejaría fuera del dedo (Chrome no la cuenta),
            // así que se marca ocupada y el manejador no hace nada mientras habla Pixel.
            <button key={i} type="button" className="techdomo-hot" style={at(rect)}
              data-piece={i} data-case-piece={i} data-place={fixedPlace}
              aria-label={`${describePiece(piece, c.features)}, en ${labelOf(fixedPlace)}`}
              aria-disabled={busy || undefined} onClick={() => { if (!busy) onTap?.(i); }} />
          ) : (
            <span key={i} className="techdomo-hot techdomo-hot--case" style={{ ...at(rect), pointerEvents: "none" }} data-case-piece={i} data-place={fixedPlace} role="img"
              aria-label={`${describePiece(piece, c.features)}, en ${labelOf(fixedPlace)}`} />
          );
          if (isMachine(i)) return null;
          return (
            <button key={i} type="button" className="techdomo-hot"
              // AC-195: con una pieza elegida, el toque dentro de la bandeja la coloca aunque haya otra
              // puesta debajo; por eso la puesta deja pasar el toque mientras hay algo elegido.
              style={{ ...at(rect), pointerEvents: selected !== undefined && mine ? "none" : undefined }}
              onPointerDown={(e) => { arrastre.current = { piece: i, x: e.clientX, y: e.clientY }; }}
              data-piece={i} data-placed={mine ? i : undefined} data-place={mine ? placed.find((x) => x.piece === i)!.place : undefined} data-selected={selected === i || undefined}
              data-lit={lit.includes(i) || undefined} data-refused={refused === i || undefined}
              aria-pressed={selected === i} disabled={busy}
              aria-label={`${describePiece(piece, c.features)}${mine ? `, en ${labelOf(placed.find((x) => x.piece === i)!.place)}` : ""}`}
              onClick={() => (mine ? onRemove(i) : onSelect(i))} />
          );
        })}
        {machine.map((m) => (anchors.pieces[m.piece] ? (
          <span key={`m-${m.piece}`} className="techdomo-hot techdomo-hot--machine" style={{ ...at(anchors.pieces[m.piece]!), pointerEvents: "none" }}
            data-machine-piece={m.piece} data-place={m.tray} role="img"
            aria-label={`${describePiece(c.pieces[m.piece]!, c.features)}, puesta por la máquina`} />
        ) : null))}
      </div>
    </section>;
  }

  const cell = (place: TeachPlace, label: string, glyph: React.ReactNode) => (
    <div className="techdomo-cell" key={place}>
      <button type="button" className="techdomo-tray" data-tray={place} data-ready={selected !== undefined || undefined} data-rule={rule || undefined}
        aria-label={label} disabled={busy || selected === undefined} onClick={() => onPlace(place)}>{glyph}</button>
      <ol className="techdomo-tray-pieces" aria-label={`Piezas en ${label.toLowerCase()}`}>{shownIn(place)}</ol>
    </div>
  );

  return <section className="techdomo-board" aria-label="La máquina del Techdomo">
    <div className="techdomo-trays" data-count={c.mode === "PREDICT" && c.unsure ? 3 : 2}>
      {cell("LEFT", `Bandeja de lo ${values[0]}`, <Glyph feature={c.target} value={0}/>)}
      {cell("RIGHT", `Bandeja de lo ${values[1]}`, <Glyph feature={c.target} value={1}/>)}
      {c.mode === "PREDICT" && c.unsure && cell("UNSURE", "Estante de no se puede saber", <span className="techdomo-unsure" aria-hidden="true">?</span>)}
    </div>
    {crossed.length > 0 && <ul className="techdomo-crossed" aria-label="Ideas que no encajan">
      {crossed.map((f) => <li key={f} data-crossed={f} aria-label={FEATURE_WORDS[f]}>
        <span className="techdomo-crossed-glyphs" aria-hidden="true"><Glyph feature={f} value={0}/><Glyph feature={f} value={1}/></span>
      </li>)}
    </ul>}
    {inBox.length > 0 && <ol className="techdomo-box" aria-label="Piezas en la caja">
      {inBox.map((i) => <li key={i}>
        <button type="button" className="techdomo-piece" data-piece={i} data-selected={selected === i || undefined}
          data-lit={lit.includes(i) || undefined} data-refused={refused === i || undefined} aria-pressed={selected === i} disabled={busy}
          aria-label={describePiece(c.pieces[i]!, c.features)} onClick={() => onSelect(i)}>
          <Piece piece={c.pieces[i]!}/>
        </button>
      </li>)}
    </ol>}
  </section>;
}

/** El nombre de la idea se dibuja con su icono; la palabra solo la lee el lector de pantalla. */
const FEATURE_WORDS: Readonly<Record<TeachFeature, string>> = { shape: "La forma", color: "El color", hole: "El agujero", size: "El tamaño", mark: "El dibujo" };

export function Glyph({ feature, value }: { feature: TeachFeature; value: 0 | 1 }) {
  if (feature === "color") return <span className="techdomo-glyph" aria-hidden="true" style={{ background: COLOURS[value] }}/>;
  if (feature === "hole") return <span className="techdomo-glyph techdomo-glyph--hole" data-hole={value} aria-hidden="true"/>;
  if (feature === "size") return <span className="techdomo-glyph techdomo-glyph--size" data-size={value} aria-hidden="true"/>;
  if (feature === "mark") return <span className="techdomo-glyph techdomo-glyph--mark" data-mark={value} aria-hidden="true"/>;
  return <span className="techdomo-glyph" data-shape={value} aria-hidden="true"/>;
}

export function Piece({ piece }: { piece: TeachPiece }) {
  return <span className="techdomo-shape" data-shape={piece.shape} data-size={piece.size} data-mark={piece.mark}
    data-hole={piece.hole} style={{ background: COLOURS[piece.color] }} aria-hidden="true"/>;
}
