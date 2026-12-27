import React, { useEffect, useRef } from "react";
import type { Facing } from "./walk-frame.js";
import { asset } from "./asset.js";
import type { ActorPose, CastArt, CastId } from "./cast-art.js";
export type { ActorPose } from "./cast-art.js";

const still: Partial<Record<CastId, string>> = {
  max: "/assets/companions/max-explorer.png",
  nova: "/assets/companions/nova-explorer.png",
};
export const hasBody = (who: CastId, art?: CastArt) => !!still[who] || !!art?.[who]?.quieto;

/** A single visual adapter; no motion is simulated when the approved asset is missing. */
export function Actor({ who, pose, facing, height, art }: { who: CastId; pose: ActorPose; facing: Facing; height: number; art?: CastArt }) {
  const clips = art?.[who];
  if (clips?.quieto) return <Sprite clips={clips} pose={clips[pose] ? pose : "quieto"} facing={facing} height={height} />;
  return still[who] ? <img className="torre-actor-image" data-facing={facing} src={asset(still[who])} alt="" draggable={false} /> : null;
}

function Sprite({ clips, pose, facing, height }: { clips: NonNullable<CastArt[CastId]>; pose: ActorPose; facing: Facing; height: number }) {
  const box = useRef<HTMLDivElement>(null);
  // Walking up or down keeps the side it was facing.
  const side = useRef<"left" | "right">("left");
  if (facing === "izquierda") side.current = "left";
  if (facing === "derecha") side.current = "right";
  useEffect(() => {
    const clip = clips[pose]!, node = box.current!.querySelector<HTMLElement>(`[data-pose="${pose}"]`)!;
    const cycle = clip.bounce ? 2 * clip.frames - 2 : clip.frames, rows = Math.ceil(clip.frames / clip.columns);
    const from = performance.now() - (pose === "quieto" ? Math.random() * 3000 : 0);
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0, last = -1;
    const draw = (now: number) => {
      const at = calm ? 0 : Math.floor(Math.max(0, now - from) / 1000 * clip.fps) % cycle, frame = at < clip.frames ? at : cycle - at;
      if (frame !== last) {
        last = frame;
        const column = frame % clip.columns, row = Math.floor(frame / clip.columns);
        node.style.backgroundPosition = `${clip.columns > 1 ? column / (clip.columns - 1) * 100 : 0}% ${rows > 1 ? row / (rows - 1) * 100 : 0}%`;
      }
      if (!calm) raf = requestAnimationFrame(draw);
    };
    draw(performance.now());
    return () => cancelAnimationFrame(raf);
  }, [clips, pose]);
  return <div ref={box} className="torre-actor-sprite" data-facing={facing}>
    {(Object.entries(clips) as [ActorPose, NonNullable<(typeof clips)[ActorPose]>][]).map(([name, c]) => {
      const s = height / c.tall;
      return <div key={name} data-pose={name} style={{
        // All sheets stay loaded, so changing pose never blinks.
        opacity: name === pose ? 1 : 0,
        width: c.w * s, height: c.h * s, left: `calc(50% - ${c.ax * s}px)`, top: height - c.ay * s,
        backgroundImage: `url("${asset(c.src)}")`, backgroundSize: `${c.columns * 100}% ${Math.ceil(c.frames / c.columns) * 100}%`,
        transformOrigin: `${c.ax * s}px 0`, transform: side.current === c.looks ? undefined : "scaleX(-1)",
      }} />;
    })}
  </div>;
}
