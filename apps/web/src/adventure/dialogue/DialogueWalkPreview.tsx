import React,{useLayoutEffect,useRef,useState} from "react";
import {castLine,currentBeat,guideSpot,resumeStory,spotReady,startStory,stepStory,type StoryEffect} from "@sylzei/core";
import type {Hero, StoryScript, StoryState} from "@sylzei/content-schemas";
import type {zones} from "../../zones/registry.js";
import {WalkingScene} from "../WalkingScene.js";
import {DialoguePanel} from "./DialoguePanel.js";
import {dialogueLines,type SpokenLine} from "./dialogue.js";

type Pack=Awaited<ReturnType<typeof zones.load>>;
type WalkState={story:StoryState;cue:readonly SpokenLine[];occurrence:number;lastSpot?:string};

function prepare(script:StoryScript,start:StoryState,occurrence:number,lastSpot?:string,effects:readonly StoryEffect[]=[]):WalkState {
  let story=start;
  const pending=effects.flatMap(effect=>effect.type==="SAY"?[effect.line]:[]);
  for(let i=0;i<=script.beats.length;i++){
    const beat=currentBeat(script,story);
    const cue=dialogueLines(beat.kind==="TALK"?[...pending,...beat.lines]:pending,story.hero);
    if(beat.kind!=="TALK"||cue.length)return {story,cue,occurrence,lastSpot};
    const next=stepStory(script,story,{type:"NEXT"});
    story=next.state;
    pending.push(...next.effects.flatMap(effect=>effect.type==="SAY"?[effect.line]:[]));
  }
  return {story,cue:[],occurrence,lastSpot};
}

/** Private walkthrough; narrative runs in memory and only approved SAY/TALK lines are shown. */
export function DialogueWalkPreview({pack,hero,gardens}:{pack:Pack;hero:Hero;gardens:boolean}){
  const script=pack.story;
  const [active,setActive]=useState(()=>{
    const entry=startStory(script,hero).state;
    const story=gardens?resumeStory(script,{...entry,beatId:"jardines-llegada",opened:[...entry.opened,"jardines"]},hero).state:entry;
    return prepare(script,story,0);
  });
  const beat=currentBeat(script,active.story),busy=active.cue.length>0;
  const place=pack.places[beat.place];
  const scene=place?.kind==="scene"?pack.scenes[place.sceneId]:undefined;
  const guide=beat.kind==="WALK"&&!busy?guideSpot(beat,active.story):undefined;
  const goal=guide?.goal&&castLine(guide.goal,hero);
  const main=useRef<HTMLElement>(null);
  const end=useRef<HTMLParagraphElement>(null);
  useLayoutEffect(()=>{
    if(busy)return;
    (main.current?.querySelector<HTMLElement>("[data-target]")??end.current)?.focus({preventScroll:true});
  },[busy,active.occurrence]);
  const complete=()=>setActive(current=>{
    if(current!==active)return current;
    if(beat.kind!=="TALK")return {...current,cue:[],occurrence:current.occurrence+1};
    const next=stepStory(script,current.story,{type:"NEXT"});
    return prepare(script,next.state,current.occurrence+1,current.lastSpot,next.effects);
  });
  return <main ref={main} className="torre-walk-preview" aria-label={script.title}>
    <header className="torre-walk-heading"><a className="torre-walk-back" href="/jugar">Volver</a>
      {guide?<p>{goal?.text??guide.label}</p>:!busy&&<p ref={end} role="status" className="torre-walk-arrival" tabIndex={-1}>{active.lastSpot}</p>}
    </header>
    {busy&&<DialoguePanel beatId={`${beat.id}:${active.occurrence}`} lines={active.cue} onComplete={complete}/>}
    {place?.kind==="scene"&&scene&&<WalkingScene key={place.sceneId} sceneId={place.sceneId} scene={scene} sceneAssetRoot={pack.sceneAssetRoot}
      hero={hero} start={[50,92]} guide={guide} spots={beat.kind==="WALK"&&!busy?beat.spots.filter(spot=>spotReady(beat,active.story,spot)):[]}
      onArrive={input=>setActive(current=>{
        if(current!==active||busy||beat.kind!=="WALK")return current;
        const spot=beat.spots.find(s=>s.id===input.spotId);
        if(!spot||!spotReady(beat,current.story,spot))return current;
        const next=stepStory(script,current.story,input);
        return prepare(script,next.state,current.occurrence+1,spot.label,next.effects);
      })}/>}
  </main>;
}
