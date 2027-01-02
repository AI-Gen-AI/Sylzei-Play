import React,{useEffect,useRef,useState} from "react";
import {SceneCompanion,type CompanionState} from "./SceneCompanion.js";
import "./nova-animated-companion.css";

export type NovaMotion={kind:"idle"|"walk"|"activate";id:number};
export const NOVA_WALK_MS=620;
const specs={idle:{frames:48,loop:true},walk:{frames:23,loop:true},activate:{frames:48,loop:false}} as const;
const WIDTH=192,HEIGHT=154,COLS=8,FPS=12;
const prefix="/assets/companions/nova-runtime-v02/";

export function NovaAnimatedCompanion({state,motion,onDone}:{state:CompanionState;motion:NovaMotion;onDone:(id:number)=>void}){
 const canvas=useRef<HTMLCanvasElement>(null);
 const cache=useRef(new Map<NovaMotion["kind"],Promise<HTMLImageElement|null>>());
 const [reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const [readyKey,setReadyKey]=useState("");
 const key=motion.kind+":"+motion.id;
 const ready=readyKey===key&&!reduced;
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const change=()=>setReduced(media.matches);
  media.addEventListener("change",change);change();
  return()=>media.removeEventListener("change",change);
 },[]);
 function load(kind:NovaMotion["kind"]){
  const found=cache.current.get(kind);
  if(found)return found;
  const p=new Promise<HTMLImageElement|null>(resolve=>{
   const img=new Image();
   const finish=(value:HTMLImageElement|null)=>{clearTimeout(timeout);img.onload=null;img.onerror=null;resolve(value);};
   const timeout=window.setTimeout(()=>finish(null),4000);
   img.onload=()=>finish(img.naturalWidth===WIDTH*COLS&&img.naturalHeight===Math.ceil(specs[kind].frames/COLS)*HEIGHT?img:null);
   img.onerror=()=>finish(null);
   img.src=prefix+kind+"-mobile.webp";
  });
  cache.current.set(kind,p);
  void p.then(img=>{if(!img&&cache.current.get(kind)===p)cache.current.delete(kind);});
  return p;
 }
 useEffect(()=>{
  setReadyKey("");
  if(reduced){if(motion.kind!=="idle")onDone(motion.id);return;}
  let cancelled=false,raf=0,timer=0,last=-1;
  const requestedAt=performance.now(),kind=motion.kind,clip=specs[kind];
  if(kind!=="idle")timer=window.setTimeout(()=>onDone(motion.id),kind==="walk"?NOVA_WALK_MS:clip.frames*1000/FPS+1200);
  if(kind==="idle"){void load("walk");void load("activate");}
  void load(kind).then(img=>{
   if(cancelled)return;
   if(!img||!canvas.current){if(kind==="activate")onDone(motion.id);return;}
   const node=canvas.current,ctx=node.getContext("2d");
   if(!ctx){if(kind==="activate")onDone(motion.id);return;}
   const start=kind==="walk"?requestedAt:performance.now();
   if(kind==="activate"){clearTimeout(timer);timer=window.setTimeout(()=>onDone(motion.id),clip.frames*1000/FPS);}
   function draw(now:number){
    if(cancelled||!ctx)return;
    const raw=Math.floor(Math.max(0,now-start)*FPS/1000);
    const frame=clip.loop?raw%clip.frames:Math.min(raw,clip.frames-1);
    if(frame!==last){
     ctx.clearRect(0,0,WIDTH,HEIGHT);
     ctx.drawImage(img!,frame%COLS*WIDTH,Math.floor(frame/COLS)*HEIGHT,WIDTH,HEIGHT,0,0,WIDTH,HEIGHT);
     node.dataset.novaFrame=String(frame);
     if(last===-1)setReadyKey(key);
     last=frame;
    }
    raf=requestAnimationFrame(draw);
   }
   draw(performance.now());
  });
  return()=>{cancelled=true;cancelAnimationFrame(raf);clearTimeout(timer);};
 },[motion.kind,motion.id,key,reduced,onDone]);
 return <SceneCompanion name="Nova" art={prefix+"fallback.png"} state={state} hideFallback={ready}>
  <canvas ref={canvas} width={WIDTH} height={HEIGHT} aria-hidden="true" className="nova-sprite"
   data-nova-sprite="" data-nova-animation={motion.kind} data-nova-ready={ready}
   style={{visibility:ready?"visible":"hidden"}}/>
 </SceneCompanion>;
}
