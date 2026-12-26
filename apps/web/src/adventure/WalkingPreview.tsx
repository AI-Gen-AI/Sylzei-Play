import React, { useLayoutEffect, useRef, useState } from "react";
import { castLine, currentBeat, guideSpot, spotReady, startStory, stepStory } from "@sylzei/core";
import { TORRE } from "../content/torre/guion.js";
import { WalkingScene } from "./WalkingScene.js";

// The separate route exercises walking; the regular entry and existing saved practices stay unchanged.
export function WalkingPreview() {
  const [state, setState] = useState(() => stepStory(TORRE, startStory(TORRE, "max").state, { type: "NEXT" }).state);
  const beat = currentBeat(TORRE, state);
  const [arrived, setArrived] = useState(false);
  const end = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => { if (arrived) end.current?.focus({preventScroll:true}); }, [arrived]);
  if (beat.kind !== "WALK" || (beat.place !== "torre" && beat.place !== "jardines")) return <a href="/jugar">Volver</a>;
  const guide = guideSpot(beat, state), goal = guide.goal && castLine(guide.goal, state.hero);
  return (
    <main className="torre-walk-preview" aria-label={TORRE.title}>
      <header className="torre-walk-heading">
        <a className="torre-walk-back" href="/jugar">Volver</a>
        {arrived ? <p ref={end} className="torre-walk-arrival" role="status" tabIndex={-1}>{guide.label}</p>
          : <p aria-live="polite">{goal?.text ?? guide.label}</p>}
      </header>
      <WalkingScene sceneId={beat.place} hero={state.hero} start={[50, 92]} guide={guide}
        spots={arrived ? [] : beat.spots.filter(spot => spotReady(beat, state, spot))} onArrive={input => {
          const result = stepStory(TORRE, state, input);
          if (currentBeat(TORRE, result.state).kind === "WALK") setState(result.state);
          else setArrived(true);
        }} />
    </main>
  );
}
