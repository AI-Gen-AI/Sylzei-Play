import React from "react";
import type { Hero } from "@sylzei/content-schemas";
import { Actor } from "./Actor.js";
import { asset } from "./asset.js";
import type { CastArt } from "./cast-art.js";

const HEROES: readonly { id: Hero; name: string; about: string }[] = [
  { id: "nova", name: "Nova", about: "Se pregunta cómo funciona todo" },
  { id: "max", name: "Max", about: "Ve patrones en todas partes" },
];

/** Choosing also is the touch that lets Safari play the first sentence. */
export function HeroGate({ art, onPick }: { art: CastArt; onPick: (hero: Hero) => void }) {
  return <main className="torre-heroes" style={{ backgroundImage: `radial-gradient(circle at 50% 45%, #14271fb8, #0d1a17e6), url("${asset("/assets/environments/mapa/mundo.webp")}")` }}>
    <h1>Sylzei</h1>
    <p>Una luz del Nexo se ha apagado. ¿Con quién vas a descubrir por qué?</p>
    <div>{HEROES.map(h => <button key={h.id} type="button" data-hero={h.id} onClick={() => onPick(h.id)}>
      <span className="portrait"><Portrait who={h.id} art={art} /></span><strong>{h.name}</strong>{h.about}</button>)}</div>
  </main>;
}
function Portrait({ who, art }: { who: Hero; art: CastArt }) {
  const box = React.useRef<HTMLSpanElement>(null), [height, setHeight] = React.useState(180);
  React.useLayoutEffect(() => setHeight(Math.min(box.current!.clientHeight * .92, box.current!.clientWidth * .74)), []);
  return <span ref={box} style={{ position: "absolute", inset: 0, display: "block" }}><Actor who={who} pose="quieto" facing="izquierda" height={height} art={art} /></span>;
}
