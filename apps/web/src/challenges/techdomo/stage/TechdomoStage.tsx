import React, { useEffect, useRef } from "react";
import type { TeachCase, TeachPiece, TeachPlace } from "@sylzei/content-schemas";

import { createWorkshop, type Anchors, type PieceLook, type StageState } from "./workshop.js";
import type { Mood } from "./look.js";
import "./techdomo-stage.css";

export interface TechdomoStageProps {
  readonly case: TeachCase;
  /** Todas las piezas que se dibujan, incluidas las que traen los ejemplos de predecir. */
  readonly pieces?: readonly TeachPiece[];
  readonly placed: readonly { readonly piece: number; readonly place: TeachPlace }[];
  readonly machine: readonly { readonly piece: number; readonly place: TeachPlace }[];
  /** El hueco dibujado en cada bandeja: dice qué va dentro sin leer nada. */
  readonly hints?: { readonly LEFT: readonly PieceLook[]; readonly RIGHT: readonly PieceLook[] };
  /** En predecir con «no se puede saber» se dibuja el estante de la interrogación. */
  readonly unsure?: boolean;
  /** Piezas que ya vienen puestas de fábrica: los ejemplos de predecir y las del 7. Se dibujan en su bandeja. */
  readonly fixed?: readonly { readonly piece: number; readonly place: TeachPlace }[];
  readonly mood: Mood;
  /** Dónde caen en pantalla las bandejas, las piezas y el botón. Sin WebGL, `undefined`. */
  readonly onAnchors: (anchors: Anchors | undefined) => void;
}

/** La escena del taller: mesa, máquina, bandejas, estante y botón. Se toca con el tablero de encima. */
export function TechdomoStage({ case: c, pieces, placed, machine, fixed = [], hints, unsure = false, mood, onAnchors }: TechdomoStageProps) {
  const host = useRef<HTMLDivElement>(null);
  const taller = useRef<ReturnType<typeof createWorkshop> | undefined>(undefined);
  const state = useRef<StageState | undefined>(undefined);
  const avisar = useRef(onAnchors);
  const ultimo = useRef<string>("");
  avisar.current = onAnchors;

  const dibujo = pieces ?? c.pieces;
  const looks = dibujo.map((p) => ({ shape: p.shape, color: p.color, hole: p.hole, size: p.size, mark: p.mark }));
  state.current = {
    pieces: looks, mood, unsure, hints,
    placed: placed.map((p) => ({ piece: p.piece, place: p.place as "LEFT" | "RIGHT" | "UNSURE" })),
    machine: [...fixed, ...machine].map((p) => ({ piece: p.piece, place: p.place as "LEFT" | "RIGHT" | "UNSURE" })),
  };

  useEffect(() => {
    if (!host.current) return;
    try {
      taller.current = createWorkshop(host.current);
    } catch {
      avisar.current(undefined);
      return;
    }
    const publicar = (next: Anchors) => {
      const firma = JSON.stringify(next);
      if (firma === ultimo.current) return;
      ultimo.current = firma;
      avisar.current(next);
    };
    const onResize = () => {
      const t = taller.current, el = host.current;
      if (!t || !el || !state.current) return;
      const width = el.clientWidth || 1, height = el.clientHeight || 1;
      t.resize(width, height);
      t.paint(state.current);
      t.renderer.render(t.scene, t.camera);
      publicar(t.anchors(state.current, width, height));
    };
    onResize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      taller.current?.dispose();
      taller.current = undefined;
      avisar.current(undefined);
      ultimo.current = "";
    };
  }, []);

  useEffect(() => {
    const t = taller.current, el = host.current;
    if (!t || !el || !state.current) return;
    const width = el.clientWidth || 1, height = el.clientHeight || 1;
    t.resize(width, height);
    t.paint(state.current);
    t.renderer.render(t.scene, t.camera);
    const next = t.anchors(state.current, width, height);
    const firma = JSON.stringify(next);
    if (firma !== ultimo.current) { ultimo.current = firma; avisar.current(next); }
  }, [placed, machine, mood, c]);

  return <div className="techdomo-stage" ref={host} data-techdomo-stage aria-hidden="true"/>;
}
