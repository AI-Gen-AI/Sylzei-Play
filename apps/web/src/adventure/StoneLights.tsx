import React from "react";
import type { Stone } from "@sylzei/content-schemas";
import { TILES } from "../content/torre/losas.js";

/** A stem of light with as many branches as the note says. */
export function Mark({ note }: { note: Stone }) {
  const buds = Array.from({ length: note }, (_, i) => { const y = 150 - i * 20, s = i % 2 ? 1 : -1; return { y, s, x: 50 + s * 31 }; });
  const d = `M50 176V${150 - note * 18}` + buds.map(({ x, y, s }) => `M50 ${y}Q${50 + s * 8} ${y - 20} ${x} ${y - 25}`).join("");
  return <svg className="torre-mark" viewBox="0 0 100 186" aria-hidden="true"><path className="halo" d={d} /><path className="branch" d={d} />{buds.map(b => <circle key={b.y} cx={b.x} cy={b.y - 25} r="7" />)}</svg>;
}

/** Light carved on the tiles. From `sure` on, it is only an idea, in gold and dashed. */
export function StoneLights({ notes, sure }: { notes: readonly Stone[]; sure: number }) {
  return <>{notes.slice(0, TILES.length).map((note, i) => {
    const [x, y] = TILES[i]!, size = .75 + i * .07;
    return <div key={`${i}-${note}-${i >= sure}`} data-stone-light={note} data-idea={i >= sure || undefined} className="torre-stone-light" aria-hidden="true"
      style={{ left: `${x - 4 * size}%`, top: `${y - 8 * size}%`, width: `${8 * size}%`, height: `${16 * size}%`, animationDelay: `${i >= sure ? (i - sure) * .2 : 0}s` }}><Mark note={note} /></div>;
  })}</>;
}
