import React, { useEffect, useState } from "react";
import type { Hero } from "@sylzei/content-schemas";

import { TechdomoScene } from "./TechdomoScene.js";
import { startTechdomo } from "../session.js";
import "./techdomo-scene-preview.css";

/** Vista suelta de la escena, para compararla con la maqueta y medirla. `/jugar/techdomo/escena?nivel=1`. */
export function TechdomoScenePreview() {
  const params = new URLSearchParams(window.location.search);
  const level = Math.min(Math.max(Number(params.get("nivel") ?? 1) || 1, 1), 30);
  const hero: Hero = params.get("hero") === "max" ? "max" : "nova";
  const session = startTechdomo(level, Number(params.get("semilla") ?? 1) || 1);
  const [fps, setFps] = useState(0);

  useEffect(() => {
    let frames = 0;
    let since = performance.now();
    let handle = requestAnimationFrame(function count() {
      frames += 1;
      const now = performance.now();
      if (now - since >= 500) {
        setFps(Math.round((frames * 1000) / (now - since)));
        frames = 0;
        since = now;
      }
      handle = requestAnimationFrame(count);
    });
    return () => cancelAnimationFrame(handle);
  }, []);

  return <main className="techdomo-preview">
    <header className="techdomo-preview__head">
      <p>Escena del Techdomo · nivel {level} · {hero === "max" ? "Max" : "Nova"}</p>
      <p data-fps={fps}>{fps} fotogramas por segundo</p>
    </header>
    <div className="techdomo-preview__stage">
      <TechdomoScene case={session.case} placed={[]} machine={[]} lit={[]} />
    </div>
    <p className="techdomo-preview__note">Sin botones: aquí solo se mira la escena. El tablero con el que se juega es el de la pantalla.</p>
  </main>;
}
