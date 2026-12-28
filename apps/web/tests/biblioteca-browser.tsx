import { useState } from "react";
import { createRoot } from "react-dom/client";
import { ROUTES, routeFamily } from "@sylzei/core";
import type { Hero } from "@sylzei/content-schemas";
import { BibliotecaScreen } from "../src/screens/biblioteca/BibliotecaScreen.js";
import { zones } from "../src/zones/registry.js";
import type { ZonePack } from "../../../packages/content-schemas/src/zone.schema.js";

declare global {
  interface Window {
    /** La solución que la propia familia da a un tablero, para que la prueba lo juegue de verdad. */
    sylzeiSolve?: (level: number) => unknown[];
    /** La razón buena de la pregunta de la nota, para poder probar la equivocada a propósito. */
    sylzeiTeachAnswer?: () => number;
  }
}
window.sylzeiSolve = (level: number) => routeFamily.solve(ROUTES[level - 1]!);

const hero: Hero = new URLSearchParams(location.search).get("hero") === "nova" ? "nova" : "max";
// Sin decir nada, la pantalla lee el silencio del aparato; la prueba puede forzarlo.
const sound = new URLSearchParams(location.search).get("sound");
const muted = sound === "on" ? false : sound === "off" ? true : undefined;

function Fixture() {
  const [pack, setPack] = useState<ZonePack | null>(null);
  if (!pack) {
    void zones.load("biblioteca").then((loaded) => {
      const teach = loaded.story.beats.find((beat) => beat.kind === "TEACH");
      window.sylzeiTeachAnswer = () => (teach?.kind === "TEACH" ? teach.answer : -1);
      setPack(loaded);
    });
    return <p>Cargando la Biblioteca…</p>;
  }
  return <BibliotecaScreen pack={pack} hero={hero} muted={muted} />;
}
createRoot(document.getElementById("fixture")!).render(<Fixture/>);
