import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { castLine, currentBeat, guideSpot, resumeStory, spotReady, startStory, stepStory } from "@sylzei/core";
import type { Hero } from "@sylzei/content-schemas";
import { zones } from "../zones/registry.js";
import {DialogueWalkPreview} from "./dialogue/DialogueWalkPreview.js";
import {startPlaySessionBeat} from "../storage/play-session.js";
import { WalkingScene } from "./WalkingScene.js";
import { loadCastArt, type CastArt } from "./cast-art.js";
import { HeroGate } from "./HeroGate.js";
import "@fontsource/andika/400.css";
import "@fontsource/andika/700.css";
import "@fontsource/sansita-swashed/700.css";

type Pack = Awaited<ReturnType<typeof zones.load>>;

// This private test route leaves the regular entry and saved practices unchanged.
export function WalkingPreview() {
  // While this screen is open the rest of the app knows a game is being played; the beat stops by itself.
  useEffect(() => startPlaySessionBeat(), []);
  const [pack, setPack] = useState<Pack>();
  const [failed, setFailed] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let active = true;
    setFailed(false);
    void zones.load("torre").then(p => { if (active) setPack(p); }, () => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [attempt]);
  const query = new URLSearchParams(window.location.search);
  const hero = query.get("hero") === "nova" ? "nova" : "max";
  const gardens = query.get("scene") === "jardines";
  if (pack) return query.get("modo") === "dialogo" ? <Adventure pack={pack} chosen={query.has("hero") ? hero : undefined} inGardens={gardens} /> : <WalkFromPack pack={pack} hero={hero} gardens={gardens} />;
  return <main className="torre-walk-preview">
    <header className="torre-walk-heading"><a className="torre-walk-back" href="/jugar">Volver</a>
      {failed ? <><p role="alert">No se pudo abrir la vista previa.</p><button className="torre-walk-back" onClick={() => retry(v => v + 1)}>Reintentar</button></>
        : <p role="status">Abriendo la vista previa…</p>}</header>
  </main>;
}

/** Hero first, then the Torre or the Jardines. */
export function Adventure({ pack, chosen, inGardens = false }: { pack: Pack; chosen?: Hero; inGardens?: boolean }) {
  const [hero, setHero] = useState(chosen);
  const [art, setArt] = useState<CastArt>();
  useEffect(() => { void loadCastArt().then(setArt); }, []);
  if (!art) return null;
  if (!hero) return <HeroGate art={art} onPick={setHero} />;
  return <DialogueWalkPreview key={hero} pack={pack} hero={hero} gardens={inGardens} art={art}
    onLeave={chosen ? undefined : () => setHero(undefined)} />;
}

function WalkFromPack({pack,hero,gardens}: {pack: Pack; hero: Hero; gardens: boolean}) {
  const story = pack.story;
  const [state, setState] = useState(() => {
    const start = startStory(story, hero).state;
    // A test checkpoint, not an unlock or a saved story on the child's device.
    if (gardens) return resumeStory(story, { ...start, beatId: "jardines-paseo", opened: [...start.opened, "jardines"] }, hero).state;
    return stepStory(story, start, { type: "NEXT" }).state;
  });
  const beat = currentBeat(story, state);
  const [arrived, setArrived] = useState(false);
  const end = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => { if (arrived) end.current?.focus({preventScroll:true}); }, [arrived]);
  const place = pack.places[beat.place];
  const scene = place?.kind === "scene" && pack.scenes[place.sceneId];
  if (beat.kind !== "WALK" || place?.kind !== "scene" || !scene) return <a href="/jugar">Volver</a>;
  const guide = guideSpot(beat, state), goal = guide.goal && castLine(guide.goal, state.hero);
  return (
    <main className="torre-walk-preview" aria-label={story.title}>
      <header className="torre-walk-heading">
        <a className="torre-walk-back" href="/jugar">Volver</a>
        {arrived ? <p ref={end} className="torre-walk-arrival" role="status" tabIndex={-1}>{guide.label}</p>
          : <p aria-live="polite">{goal?.text ?? guide.label}</p>}
      </header>
      <WalkingScene key={place.sceneId} sceneId={place.sceneId} scene={scene} sceneAssetRoot={pack.sceneAssetRoot}
        hero={state.hero} start={[50, 92]} guide={guide}
        spots={arrived ? [] : beat.spots.filter(spot => spotReady(beat, state, spot))} onArrive={input => {
          const result = stepStory(story, state, input);
          if (currentBeat(story, result.state).kind === "WALK") setState(result.state);
          else setArrived(true);
        }} />
    </main>
  );
}
