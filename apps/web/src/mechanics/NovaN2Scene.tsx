import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import type {CausalDagParams} from "@sylzei/content-schemas";
import {NovaAnimatedCompanion,type NovaMotion} from "./NovaAnimatedCompanion.js";
import type {CompanionState} from "./SceneCompanion.js";
import n2Art from "./scene-contract/scene-nova-art-v01.json";
import n3Art from "./scene-contract/scene-nova-n3-v01.json";
import {adaptNovaN2,adaptNovaN3,cameraFor,conduitPowered} from "./scene-contract/scene-n2-adapter.mjs";
import {logical,route,atDistance,type Point} from "./scene-contract/scene-contract.mjs";
import "./nova-n2-scene.css";

const assetRoot="/assets/environments/dp06-nova-n2-v01/";
const n2Scene=adaptNovaN2(n2Art),n3Scene=adaptNovaN3(n3Art);
const sceneFor=(transfer:boolean)=>transfer?n3Scene:n2Scene;
const artFor=(transfer:boolean)=>transfer?n3Art:n2Art;
export function matchesRelayScene(params:CausalDagParams,transfer:boolean){
 const art=artFor(transfer);
 const ids=new Set(params.nodes.map(n=>n.id)),edges=new Set(params.edges.map(e=>e.fromPrecondition+"/"+e.toStep));
 return ids.size===art.stations.length&&params.nodes.length===art.stations.length&&art.stations.every(s=>ids.has(s.id))&&params.edges.length===art.conduits.length&&edges.size===art.conduits.length&&art.conduits.every(e=>edges.has(e.from+"/"+e.to));
}
export type WalkPlan={path:Point[];lengthPx:number;progress:number};
const distance=(a:Point,b:Point)=>Math.hypot((b[0]-a[0])*12.8,(b[1]-a[1])*7.2);
export function support(id:string|null,transfer=false):Point{
 const scene=sceneFor(transfer);
 return id===null?scene.actor_spawn:scene.stations.find(s=>s.id===id)!.approach;
}
function prefix(plan:WalkPlan):Point[]{
 const current=atDistance(plan.path,plan.progress);
 let d=plan.lengthPx*plan.progress;
 const visited:Point[]=[plan.path[0]!];
 for(let i=1;i<plan.path.length;i++){
  const a=plan.path[i-1]!,b=plan.path[i]!,len=distance(a,b);
  if(d<len){visited.push(current);break;}
  visited.push(b);d-=len;
 }
 return visited;
}
// A retarget first retraces only the traversed safe path to the last confirmed support.
// No teleport, no new collision shortcuts, and no arrival/evidence from sprite playback.
export function planWalk(from:string|null,to:string|null,interrupted:WalkPlan|null,transfer=false):WalkPlan{
 const next=route(sceneFor(transfer),from,to).path;
 const path=interrupted?[...prefix(interrupted).reverse(),...next.slice(1)]:next;
 const clean=path.filter((p,i)=>i===0||distance(path[i-1]!,p)>1e-6);
 return {path:clean,lengthPx:clean.slice(1).reduce((s,p,i)=>s+distance(clean[i]!,p),0),progress:0};
}
export function walkPoint(plan:WalkPlan,progress:number):Point{return atDistance(plan.path,progress);}

type Props={transfer:boolean;revealed:boolean;params:CausalDagParams;selected:string[];current:string|null;target:string|null;moving:boolean;busy:boolean;blocked:string|null;point:Point;state:CompanionState;motion:NovaMotion;onMotionDone:(id:number)=>void;onInspect:(i:number)=>void;onCancel:()=>void;children:React.ReactNode};
export function NovaRelayScene({transfer,revealed,params,selected,current,target,moving,busy,blocked,point,state,motion,onMotionDone,onInspect,onCancel,children}:Props){
 const art=artFor(transfer);
 const view=useRef<HTMLDivElement>(null),context=useRef<HTMLDivElement>(null);
 const [size,setSize]=useState({width:0,height:0});
 const {width,height}=size;
 useLayoutEffect(()=>{const el=view.current;if(!el)return;const measure=()=>setSize({width:el.clientWidth,height:el.clientHeight});measure();const ro=new ResizeObserver(measure);ro.observe(el);return()=>ro.disconnect();},[]);
 const camera=cameraFor(width||1280),k=(width||1)/camera.w;
 const [x,y]=logical(point),[aw,ah]=art.actor_display_frame as Point;
 const actorX=x-aw*105/192,actorY=y-ah*147/154;
 const actorRect={left:(actorX-camera.x)*k,top:(actorY-camera.y)*k,right:(actorX+aw-camera.x)*k,bottom:(actorY+ah-camera.y)*k};
 const active=target??current;
 const station=art.stations.find(s=>s.id===active);
 const contextW=252;
 const contextX=Math.max(8,Math.min(width-contextW-8,station?(station.base[0]!-camera.x)*k-contextW/2:(width-contextW)/2));
 const box=(s:typeof art.stations[number])=>{
  const [bx,by]=s.base as Point,[w,h]=s.display_size as Point,[a,b]=s.anchor_ratio as Point;
  return {x:bx-w*a,y:by-h*b,w,h};
 };
 const hitBox=(s:typeof art.stations[number])=>{
  const b=box(s),w=Math.max(44,b.w*k),h=Math.max(44,b.h*k);
  return {left:(b.x+b.w/2-camera.x)*k-w/2,top:(b.y+b.h/2-camera.y)*k-h/2,width:w,height:h};
 };
 const labelBox=(s:typeof art.stations[number])=>{
  const b=hitBox(s),offset=4,halfWidth=55,heightTag=27;
  const center=Math.max(halfWidth+offset,Math.min(width-halfWidth-offset,b.left+b.width/2));
  const above=b.top-heightTag-offset;
  const top=Math.max(offset,Math.min(height-heightTag-offset,above>=offset?above:b.top+b.height+offset));
  const left=center-halfWidth,right=center+halfWidth,bottom=top+heightTag;
  return {left:center,top,visible:height>heightTag+2*offset&&!(left<actorRect.right&&right>actorRect.left&&top<actorRect.bottom&&bottom>actorRect.top)};
 };
 useEffect(()=>{const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&moving){e.preventDefault();onCancel();}};window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[moving,onCancel]);
 return <div className="n2-art-shell">
  <div ref={view} className="nova-network n2-art-view" data-nova-world="lab" data-n2-art={!transfer} data-n3-art={transfer} role="group" aria-label={transfer?"Dispositivos de la nueva red":"Dispositivos del laboratorio"} style={{aspectRatio:camera.w+"/"+camera.h}}>
   <div className="n2-art-world" style={{transform:"scale("+k+") translate("+(-camera.x)+"px,"+(-camera.y)+"px)"}}>
    <img className="n2-art-background" src={assetRoot+art.background} alt="" draggable={false}/>
    <svg className="n2-art-conduits" viewBox="0 0 1280 720" aria-hidden="true">
     {art.conduits.filter(e=>revealed||conduitPowered(e,selected)).map(e=><g key={e.from+"-"+e.to}><polyline className="n2-conduit-base" points={e.path.map(p=>p.join(",")).join(" ")}/><polyline className="n2-conduit-flow" points={e.path.map(p=>p.join(",")).join(" ")} data-relay-wire={e.from+"-"+e.to} data-powered={conduitPowered(e,selected)}/></g>)}
    </svg>
    {art.stations.map(s=>{const [bx,by]=s.base as Point,[w,h]=s.footprint as Point,b=box(s),on=selected.includes(s.id);return <React.Fragment key={s.id}>
     <span className="n2-art-shadow" style={{left:bx-w/2,top:by-h/2,width:w,height:h}}/>
     <span className="n2-art-halo" data-connected={on} data-current={active===s.id} data-blocked={blocked===s.id} style={{left:bx-w/2-5,top:by-h/2-5,width:w+10,height:h+10}}/>
     <div className="n2-art-machine" data-machine={s.id} data-connected={on} data-blocked={blocked===s.id} style={{left:b.x,top:b.y,width:b.w,height:b.h,zIndex:Math.round(by)+10}}><img src={assetRoot+s.asset} alt="" draggable={false}/></div>
    </React.Fragment>;})}
    <span className="n2-art-shadow" style={{left:x-31,top:y-11,width:62,height:22}}/>
    <div className="nova-scene-companion n2-art-actor" data-nova-position={current??"spawn"} data-nova-target={moving?(target??"spawn"):undefined} data-ground-x={x.toFixed(2)} data-ground-y={y.toFixed(2)} style={{left:actorX,top:actorY,width:aw,height:ah,zIndex:Math.round(y)+10}} aria-label={moving?"Nova se desplaza":"Nova en el laboratorio"}><NovaAnimatedCompanion state={state} motion={motion} onDone={onMotionDone}/></div>
   </div>
   <div className="n2-art-hits">
    {art.stations.map(s=>{const i=params.nodes.findIndex(n=>n.id===s.id),on=selected.includes(s.id),tag=labelBox(s);return <React.Fragment key={s.id}><button className="nova-module n2-art-hit" data-nova-module={s.id} data-nova-selected={on?s.id:undefined} data-here={active===s.id} data-connection-state={on?"connected":blocked===s.id?"needs-review":"idle"} style={hitBox(s)} aria-label={params.nodes[i]?.label??s.name} aria-pressed={active===s.id} aria-description={on?"Conectado":blocked===s.id?"Sin señal":"Investigar dispositivo"} disabled={busy||i<0} onClick={()=>onInspect(i)}/><span className="n2-art-label" data-here={active===s.id} data-connected={on} style={{left:tag.left,top:tag.top}} hidden={!tag.visible} aria-hidden="true">{s.name}{on?" ✓":""}</span></React.Fragment>;})}
   </div>
  </div>
  <div ref={context} className="n2-art-context" style={{left:contextX}}>{children}{moving&&<button type="button" className="button button--ghost" onClick={onCancel} disabled={busy}>Cancelar desplazamiento</button>}</div>
  <nav className="n2-art-options" aria-label="Elegir dispositivo">{art.stations.map(s=>{const i=params.nodes.findIndex(n=>n.id===s.id),on=selected.includes(s.id);return <button type="button" className="button button--ghost" key={s.id} data-station-option={s.id} aria-pressed={active===s.id} disabled={busy||i<0} onClick={()=>onInspect(i)}>{s.name}{on?" · Conectado":blocked===s.id?" · Sin señal":""}</button>;})}</nav>
 </div>;
}
