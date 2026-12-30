// Página de pruebas: monta la pantalla real de un nivel y la juega con la solución del motor,
// pulsando los mismos elementos que un niño. Sirve para sacar la captura de cada nivel ganado.
import React from "react";
import { createRoot } from "react-dom/client";
import { teachFamily } from "@sylzei/core";

import { TechdomoScreen } from "../src/challenges/techdomo/TechdomoScreen.js";

const params = new URLSearchParams(location.search);
const nivel = Number(params.get("nivel") ?? 1);
const semilla = Number(params.get("semilla") ?? 1);
const raiz = createRoot(document.getElementById("raiz")!);
raiz.render(<TechdomoScreen level={nivel} seed={semilla} />);

const espera = (ms: number) => new Promise((r) => setTimeout(r, ms));
const pinchar = (sel: string) => {
  const el = document.querySelector<HTMLElement>(sel);
  if (!el) return false;
  el.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
  el.click();
  return true;
};

/** Juega el nivel entero y devuelve si se ha ganado. */
async function jugar(): Promise<{ nivel: number; ganado: boolean; pasos: number }> {
  const c = teachFamily.generate(semilla, nivel);
  const acciones = teachFamily.solve(c);
  // Se pasan las frases de la entrada.
  for (let i = 0; i < 20 && document.querySelector("[data-techdomo-next]"); i++) {
    pinchar("[data-techdomo-next]");
    await espera(140);
  }
  let pasos = 0;
  for (const a of acciones) {
    if (a.kind === "place") {
      pinchar(`[data-piece="${a.piece}"]`);
      await espera(150);
      pinchar(`[data-tray="${a.place}"]`);
      await espera(220);
    } else if (a.kind === "check") {
      pinchar("[data-techdomo-check]");
      await espera(700);
    }
    pasos++;
  }
  // Se pasan las frases de la victoria hasta que salga el botón del nivel siguiente.
  for (let i = 0; i < 14 && !document.querySelector("[data-techdomo-next-level]"); i++) {
    if (!pinchar("[data-techdomo-next]")) break;
    await espera(200);
  }
  // En el 30 no hay nivel siguiente: la pantalla dice que están los treinta hechos.
  const ganado = !!document.querySelector("[data-techdomo-next-level]")
    || /treinta niveles/.test(document.body.textContent ?? "");
  document.title = ganado ? `ganado-${nivel}` : `fallado-${nivel}`;
  return { nivel, ganado, pasos };
}

(globalThis as unknown as { jugar: typeof jugar }).jugar = jugar;
