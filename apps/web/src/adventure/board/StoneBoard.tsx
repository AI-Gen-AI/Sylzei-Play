import React, { useLayoutEffect, useRef, useState } from "react";
import type { Stone } from "@sylzei/content-schemas";
import { BOARD_RATIO, BOARDS, type BoardId } from "../../content/torre/tableros.js";
import { asset } from "../asset.js";
import type { CastArt } from "../cast-art.js";
import { Mark } from "../StoneLights.js";
import "./stone-board.css";

/** `sure` is really there; `idea` is what somebody thinks; `copied` is the answer nobody has checked. */
export interface StoneView { note: Stone | null; look: "sure" | "ours" | "idea" | "copied" | "covered" | "empty"; mark?: "ask" | "lit" | "wrong" }
const says = (s: StoneView) => s.note ? `${s.note} ${s.note > 1 ? "ramas" : "rama"}${s.look === "idea" ? ", es una idea" : s.look === "copied" ? ", sin comprobar" : ""}` : s.look === "covered" ? "tapada" : "vacía";

/** The camera over the stones. It only draws: what each touch means belongs to the caller. */
export function StoneBoard({ board, heard, ours, onHeard, onOurs, art, dock }: {
  board: BoardId; heard: readonly StoneView[]; ours?: readonly StoneView[];
  onHeard?: (stone: number) => void; onOurs?: (stone: number) => void; art?: CastArt; dock: React.ReactNode;
}) {
  const root = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 390, height: 700 });
  useLayoutEffect(() => {
    const measure = () => setSize({ width: root.current!.clientWidth, height: root.current!.clientHeight });
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(root.current!);
    return () => watcher.disconnect();
  }, []);
  const place = BOARDS[board], [x0, y0, x1, y1] = place.frame, two = board === "mesa";
  // Every stone fits above the controls, whatever the screen.
  // A fixed room for them, so the stones never move under the finger.
  // On a phone lying down they go beside the stones instead of below.
  const side = size.height < 480 && size.width > size.height, view = side ? size.width - Math.min(300, size.width * .4) : size.width;
  const top = side ? 62 : 74, below = side ? 10 : 205, room = Math.max(120, size.height - top - below);
  const w = Math.min(view / (x1 - x0) * 100, room / (y1 - y0) * 100 * BOARD_RATIO), h = w / BOARD_RATIO;
  const free = Math.max(0, size.height - top - below - (y1 - y0) * h / 100);
  const y = Math.max(top - y0 * h / 100 + free / 2, h >= size.height ? size.height - h : -Infinity), x = Math.min(0, Math.max(size.width - w, size.width / 2 - (x0 + x1) / 200 * w));
  const left = side ? view / 2 - (x0 + x1) / 200 * w : w < size.width ? (size.width - w) / 2 : x;
  const picture = art?.boards?.[board];
  const row = (views: readonly StoneView[], [ry, rh]: readonly [number, number], act: ((i: number) => void) | undefined, name: string) => views.map((s, i) => <button key={`${name}${i}`} type="button" className="torre-stone"
    data-stone={name === "heard" ? i : undefined} data-ours={name === "ours" ? i : undefined} data-note={s.note ?? undefined} data-look={s.look} data-copied={s.look === "copied" || undefined} data-mark={s.mark} data-ask={s.mark === "ask" || undefined}
    disabled={!act} aria-label={`${name === "ours" ? "Tu fila, piedra" : "Piedra"} ${i + 1}: ${says(s)}`} onClick={() => act?.(i)}
    style={{ left: `${place.x[i]}%`, top: `${ry}%`, width: `${place.w}%`, height: `${rh}%`, fontSize: w * .036 }}>{s.note ? <Mark note={s.note} /> : null}</button>);
  return <div ref={root} className="torre-board" data-board={board} data-plain={!picture || undefined}>
    {picture && <img className="torre-board-blur" src={asset(picture)} alt="" />}
    <div className="torre-board-picture" style={{ width: w, height: h, left, top: y }}>
      {picture ? <img src={asset(picture)} alt="" draggable={false} style={{ maskImage: side ? "linear-gradient(90deg, #000 90%, #0000)" : y + h < size.height ? `linear-gradient(${y > 0 ? "#0000, #000 9%," : ""}#000 88%, #0000)` : undefined }} />
        : <i style={{ left: `${x0}%`, top: `${y0}%`, width: `${x1 - x0}%`, height: `${y1 - y0}%` }} />}
      {row(heard, place.heard, onHeard, "heard")}
      {two && ours && row(ours, place.ours, onOurs, "ours")}
    </div>
    <div className="torre-dock" data-side={side || undefined} style={side ? { width: size.width - view } : undefined}>{dock}</div>
  </div>;
}

/** The lights the child can place. */
export function Pieces({ upTo, onPick }: { upTo: number; onPick: (note: Stone) => void }) {
  return <div className="torre-pieces" role="group" aria-label="Luces">{Array.from({ length: upTo }, (_, i) => (i + 1) as Stone).map(note =>
    <button key={note} type="button" data-piece={note} aria-label={`${note} ${note > 1 ? "ramas" : "rama"}`} onClick={() => onPick(note)}><Mark note={note} /></button>)}</div>;
}
