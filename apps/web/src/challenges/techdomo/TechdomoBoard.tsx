import React from "react";
import type { TeachCase, TeachFeature, TeachPiece, TeachPlace } from "@sylzei/content-schemas";

import { describePiece, trayValues } from "./board.js";
import "./techdomo-board.css";

export interface TechdomoBoardProps {
  readonly case: TeachCase;
  readonly placed: readonly { readonly piece: number; readonly place: TeachPlace }[];
  /** Piezas que brillan: las que sirven al tercer intento o la pista. */
  readonly lit?: readonly number[];
  /** Ideas que ya no encajan; se tachan. */
  readonly crossed?: readonly TeachFeature[];
  readonly selected?: number;
  readonly busy?: boolean;
  readonly onSelect: (piece: number) => void;
  readonly onPlace: (place: TeachPlace) => void;
  readonly onRemove: (piece: number) => void;
}

const COLOURS = ["#2f66d6", "#e89422", "#f49ac4"] as const;

/** Escena provisional con formas simples: enseña el caso, mueve piezas y reacciona. Sin arte ni dependencias. */
export function TechdomoBoard({ case: c, placed, lit = [], crossed = [], selected, busy = false, onSelect, onPlace, onRemove }: TechdomoBoardProps) {
  const at = (piece: number) => placed.find((x) => x.piece === piece)?.place;
  const inBox = c.pieces.map((_, i) => i).filter((i) => at(i) === undefined);
  const values = trayValues(c);
  const piecesIn = (place: TeachPlace) => placed.filter((x) => x.place === place);
  const cell = (place: TeachPlace, label: string, glyph: React.ReactNode) => (
    <div className="techdomo-cell" key={place}>
      <button type="button" className="techdomo-tray" data-tray={place} aria-label={label} disabled={busy || selected === undefined}
        onClick={() => onPlace(place)}>{glyph}</button>
      <ol className="techdomo-tray-pieces" aria-label={`Piezas en ${label.toLowerCase()}`}>
        {piecesIn(place).map(({ piece }) => <li key={piece} data-placed={piece} data-place={place}>
          <button type="button" className="techdomo-piece" data-piece={piece} data-lit={lit.includes(piece) || undefined}
            aria-label={`${describePiece(c.pieces[piece]!, c.features)}, en ${label.toLowerCase()}`}
            disabled={busy} onClick={() => onRemove(piece)}>
            <Piece piece={c.pieces[piece]!}/>
          </button>
        </li>)}
      </ol>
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
    <ol className="techdomo-box" aria-label="Piezas en la caja">
      {inBox.map((i) => <li key={i}>
        <button type="button" className="techdomo-piece" data-piece={i} data-selected={selected === i || undefined}
          data-lit={lit.includes(i) || undefined} aria-pressed={selected === i} disabled={busy}
          aria-label={describePiece(c.pieces[i]!, c.features)} onClick={() => onSelect(i)}>
          <Piece piece={c.pieces[i]!}/>
        </button>
      </li>)}
    </ol>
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
