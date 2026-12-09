import React,{useEffect,useRef,useState} from "react";
import {flushSync} from "react-dom";

/** Optional, ephemeral sound layer; never reads/writes learning state. */
export function ChallengeAudio({muted,successCount}:{muted:boolean;successCount:number}){
 const [enabled,setEnabled]=useState(false);
 const [failed,setFailed]=useState(false);
 const bedRef=useRef<HTMLAudioElement>(null);
 const cueRef=useRef<HTMLAudioElement>(null);
 const lastSuccess=useRef(successCount);
 const active=enabled&&!muted;
 useEffect(()=>{
  if(!active)return;
  const bed=bedRef.current,cue=cueRef.current;
  if(!bed||!cue)return;
  bed.volume=.35;cue.volume=.5;
  const stop=()=>{bed.pause();cue.pause();};
  const hide=()=>{if(document.hidden){stop();setEnabled(false);}};
  document.addEventListener("visibilitychange",hide);
  return()=>{stop();document.removeEventListener("visibilitychange",hide);};
 },[active]);
 useEffect(()=>{
  const changed=successCount!==lastSuccess.current;
  lastSuccess.current=successCount;
  const cue=cueRef.current;
  if(!changed||!active||!cue||document.hidden)return;
  cue.pause();cue.currentTime=0;
  void cue.play().catch(()=>{});
 },[successCount,active]);
 function toggle(){
  setFailed(false);
  if(active){setEnabled(false);return;}
  if(muted||document.hidden)return;
  // Mount the audio element and call play in the actual user gesture.
  flushSync(()=>setEnabled(true));
  const bed=bedRef.current;
  if(!bed)return;
  bed.volume=.35;
  void bed.play().catch(()=>{if(bedRef.current===bed){setFailed(true);setEnabled(false);}});
 }
 return <section className="story-audio" aria-label="Sonido del reto" data-challenge-audio={muted?"muted":active?"active":"off"}>
  {muted?<p>Audio silenciado según tu partida.</p>:<>
   <button type="button" className="button button--ghost" aria-pressed={active}
    onClick={toggle}>{active?"Silenciar ambiente y efectos":"Activar ambiente y efectos"}</button>
   {failed&&<p role="status">No se pudo iniciar el sonido. Puedes jugar sin él o intentarlo de nuevo.</p>}
   {active&&<>
    <audio ref={bedRef} data-sound="ambience" loop preload="none" src="/assets/media/max-ambient-v1.m4a" onError={()=>{setFailed(true);setEnabled(false);}}/>
    <audio ref={cueRef} data-sound="success" preload="none" src="/assets/media/max-success-v1.m4a"/>
   </>}
  </>}
  <small>El sonido es opcional; todos los retos pueden resolverse en silencio.</small>
 </section>;
}
