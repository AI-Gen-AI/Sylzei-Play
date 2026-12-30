import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ROUTES, routeFamily } from "@sylzei/core";
import type { Hero } from "@sylzei/content-schemas";
import { BibliotecaScreen } from "../src/screens/biblioteca/BibliotecaScreen.js";
import { BibliotecaRun } from "../src/screens/biblioteca/BibliotecaRun.js";
import { createMemoryAdventureStore } from "../src/storage/adventure-store.js";
import { zones } from "../src/zones/registry.js";
import type { ZonePack } from "../../../packages/content-schemas/src/zone.schema.js";

// Contar los osciladores que se crean es la forma de saber que el efecto se pidió de verdad.
const cues = { count: 0 };
const Audio = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
if (Audio) {
  const original = Audio.prototype.createOscillator;
  Audio.prototype.createOscillator = function patched(this: AudioContext) { cues.count += 1; return original.call(this); };
}
(window as unknown as { __sylzeiCues: () => number }).__sylzeiCues = () => cues.count;

declare global {
  interface Window {
    /** La solución que la propia familia da a un tablero, para que la prueba lo juegue de verdad. */
    sylzeiSolve?: (level: number) => unknown[];
    /** La razón buena de la pregunta de la nota, para poder probar la equivocada a propósito. */
    sylzeiTeachAnswer?: () => number;
    /** Las frases del guion de un tablero, para comparar lo que dice la pantalla con el guion. */
    sylzeiScript?: (level: number) => { miss: string; hints: string[] } | null;
  }
}
window.sylzeiSolve = (level: number) => routeFamily.solve(ROUTES[level - 1]!);

const hero: Hero = new URLSearchParams(location.search).get("hero") === "nova" ? "nova" : "max";
// Sin decir nada, la pantalla lee el silencio del aparato; la prueba puede forzarlo.
const sound = new URLSearchParams(location.search).get("sound");
// Atajo solo para la prueba: abrir la zona en un momento concreto en vez de jugar hasta él.
const jump = new URLSearchParams(location.search).get("beat");
const muted = sound === "on" ? false : sound === "off" ? true : undefined;

// El guardado de verdad en memoria: montar, jugar y volver a montar tiene que retomar.
const memoryStore = createMemoryAdventureStore();
let remounts = 0;
(window as unknown as { __sylzeiRemount?: () => void }).__sylzeiRemount = () => { remounts += 1; render(); };
/** Lo último que se guardó en la partida, para comprobar qué se apunta de verdad. */
(window as unknown as { __sylzeiLastMoment?: () => Promise<unknown> }).__sylzeiLastMoment = async () => {
  const saved = await memoryStore.load("slot_1" as never, hero, "adv.biblioteca.cuento");
  return saved.events.at(-1) ?? null;
};

function Fixture() {
  const [pack, setPack] = useState<ZonePack | null>(null);
  // Atajo de prueba: saltar de tablero sin recargar la pagina.
  const [start, setStart] = useState<string | null>(jump);
  (window as unknown as { __sylzeiGoTo?: (beat: string) => void }).__sylzeiGoTo = setStart;
  if (!pack) {
    void zones.load("biblioteca").then((loaded) => {
      const teach = loaded.story.beats.find((beat) => beat.kind === "TEACH");
      window.sylzeiTeachAnswer = () => (teach?.kind === "TEACH" ? teach.answer : -1);
      window.sylzeiScript = (level) => {
        const beat = loaded.story.beats.find((item) => item.id === `pagina-${level}`);
        return beat?.kind === "CHALLENGE" ? { miss: beat.miss.text, hints: beat.hints.map((line) => line.text) } : null;
      };
      setPack(jump && loaded.story.beats.some((beat) => beat.id === jump) ? { ...loaded, story: { ...loaded.story, start: jump } } : loaded);
    });
    return <p>Cargando la Biblioteca…</p>;
  }
  const story = start ? { ...pack.story, start } : pack.story;
  return <BibliotecaScreen key={start ?? "inicio"} pack={{ ...pack, story }} hero={hero} muted={muted} />;
}
const runMode = new URLSearchParams(location.search).get("run") === "1";
const root = createRoot(document.getElementById("fixture")!);
function render() {
  root.render(runMode
    ? <BibliotecaRun key={remounts} hero={hero} slotId={"slot_1" as never} store={memoryStore} />
    : <Fixture/>);
}
render();
