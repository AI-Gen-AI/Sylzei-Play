import React, { useState } from "react";
import type { Hero } from "@sylzei/content-schemas";

import { TechdomoScreen } from "./TechdomoScreen.js";
import { TECH_DOMO_LEVELS } from "./session.js";

/**
 * La ruta del Techdomo: `/jugar/techdomo?nivel=7&semilla=3&hero=max`.
 * El nivel vive aquí para que «Nivel siguiente» avance de verdad; la pantalla no navega sola.
 */
export function TechdomoRoute() {
  const params = new URLSearchParams(window.location.search);
  const asked = Number(params.get("nivel") ?? 1);
  const [level, setLevel] = useState(() => (Number.isFinite(asked) ? Math.min(Math.max(Math.trunc(asked), 1), TECH_DOMO_LEVELS) : 1));
  const seed = Number(params.get("semilla") ?? 0) || undefined;
  const hero: Hero = params.get("hero") === "max" ? "max" : "nova";
  return <TechdomoScreen level={level} hero={hero} seed={seed}
    onExit={() => { window.location.href = "/jugar"; }}
    onLevel={(next) => setLevel(Math.min(next, TECH_DOMO_LEVELS))} />;
}
