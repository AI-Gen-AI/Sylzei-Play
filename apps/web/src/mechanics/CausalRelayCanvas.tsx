import React,{useCallback,useEffect,useRef,useState} from "react";
import type {CausalDagParams} from "@sylzei/content-schemas";
import {evaluateCausalDagR2,type RubricEvaluationResult} from "@sylzei/core";
import type {CompanionState} from "./SceneCompanion.js";
import {NovaAnimatedCompanion,NOVA_WALK_MS,type NovaMotion} from "./NovaAnimatedCompanion.js";
import {ENVIRONMENT_ART} from "../content/media.js";
import {evaluateRelayActivation,NOVA_CONTENT_VERSION} from "../content/nova-adventure.js";
import {RelayDeviceArt} from "./SceneObjects.js";
import "./nova-relay.css";
import {NovaN2Scene,matchesN2,planWalk,support,walkPoint,type WalkPlan} from "./NovaN2Scene.js";
import type {Point} from "./scene-contract/scene-contract.mjs";

import type {NovaAction} from "../storage/nova-story.js";
export interface CausalRelayCanvasProps {
 params:CausalDagParams;
 selected:string[];
 revealed:boolean;
 transfer:boolean;
 busy:boolean;
 onAction:(action:NovaAction)=>Promise<boolean|null>;
 onAdvance:()=>void;
}
const shortLabels:Record<string,string>={stabilize_core:"Núcleo",channel_a:"Canal A",channel_b:"Canal B",calibrate_emitter:"Emisor",source:"Fuente",filter:"Filtro",sensor:"Sensor",terminal:"Terminal"};
const scenePositions:Record<string,{x:number;y:number}>={stabilize_core:{x:50,y:17},channel_a:{x:21,y:50},channel_b:{x:79,y:50},calibrate_emitter:{x:50,y:83},source:{x:24,y:23},filter:{x:76,y:23},sensor:{x:24,y:76},terminal:{x:76,y:76}};
// Fixed safe waypoints alongside devices, outside the dependency lines and hit areas.
const companionPositions:Record<string,{x:number;y:number}>={stabilize_core:{x:21,y:17},channel_a:{x:50,y:50},channel_b:{x:50,y:50},calibrate_emitter:{x:79,y:83},source:{x:50,y:11},filter:{x:50,y:11},sensor:{x:50,y:89},terminal:{x:50,y:89}};
const deviceDescriptions:Record<string,string>={
 stabilize_core:"El núcleo inicia la conexión.",channel_a:"Este canal transmite la energía del núcleo.",
 channel_b:"Este canal abre otra ruta de energía.",calibrate_emitter:"El emisor ilumina la Ciudadela.",source:"Una fuente de energía para esta red.",filter:"El filtro prepara la conexión.",sensor:"El sensor comprueba que la conexión está lista.",terminal:"El terminal permite completar la red."
};
export function CausalRelayCanvas({params,selected,revealed,transfer,busy,onAction,onAdvance}:CausalRelayCanvasProps){
 const [journey,setJourney]=useState<{position:number;target:number|null;revision:number}>({position:transfer?0:-1,target:null,revision:0});
 const journeyRef=useRef(journey);
 const [groundPoint,setGroundPoint]=useState<Point>(()=>support(null));
 const walk=useRef<WalkPlan|null>(null);
 const idAt=(i:number)=>params.nodes[i]?.id??null;
 const [saveFailed,setSaveFailed]=useState(false);
 const contextStatus=useRef<HTMLParagraphElement>(null);
 const returnFocus=useRef(false);
 useEffect(()=>{
  if(!busy&&returnFocus.current){returnFocus.current=false;contextStatus.current?.focus({preventScroll:true});}
 },[busy,selected]);

 const [reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const moving=journey.target!==null;
 const position=journey.target??journey.position;
 function updateJourney(next:typeof journey){journeyRef.current=next;setJourney(next);}
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const change=()=>setReduced(media.matches);
  media.addEventListener("change",change);change();
  return()=>media.removeEventListener("change",change);
 },[]);
 const inFlight=useRef(false);
 const [scan,setScan]=useState(false);
 const [outcome,setOutcome]=useState<RubricEvaluationResult|null>(null);
 const [blockedId,setBlockedId]=useState<string|null>(null);
 const [motion,setMotion]=useState<NovaMotion>({kind:"idle",id:0});
 const seq=useRef(0);
 function animate(kind:NovaMotion["kind"]){setMotion({kind,id:++seq.current});}
 // Sprite playback never authorizes arrival or learning.
 const onMotionDone=useCallback((id:number)=>setMotion(current=>current.id===id&&current.kind==="activate"?{kind:"idle",id}:current),[]);
 useEffect(()=>{
  if(journey.target===null)return;
  const revision=journey.revision;
  const arrive=()=>{
   const current=journeyRef.current;
   if(current.revision!==revision||current.target===null)return;
   if(!transfer){setGroundPoint(support(idAt(current.target)));walk.current=null;}
   updateJourney({position:current.target,target:null,revision});
   animate("idle");
  };
  if(reduced){arrive();return;}
  if(!transfer&&walk.current){
   const plan=walk.current,duration=plan.lengthPx/600*1000;
   if(duration<1){arrive();return;}
   const start=performance.now();
   let raf=0;
   const tick=(now:number)=>{
    if(journeyRef.current.revision!==revision||walk.current!==plan)return;
    const p=Math.min(1,(now-start)/duration);
    plan.progress=p;setGroundPoint(walkPoint(plan,p));
    if(p===1)arrive();else raf=requestAnimationFrame(tick);
   };
   raf=requestAnimationFrame(tick);
   return()=>cancelAnimationFrame(raf);
  }
  const timer=window.setTimeout(arrive,NOVA_WALK_MS);
  return()=>clearTimeout(timer);
 },[journey.target,journey.revision,reduced]);

 const active=params.nodes[position]??params.nodes[0];
 const hasStation=position>=0;
 const label=(id:string)=>params.nodes.find(n=>n.id===id)?.label??"Dispositivo";
 const powered=selected.length>0&&evaluateCausalDagR2(params,selected).outcomeBand==="SATISFIED";
 const missing=blockedId?params.edges.filter(e=>e.toStep===blockedId&&!selected.includes(e.fromPrecondition)).map(e=>e.fromPrecondition):[];
 const at=(id:string)=>scenePositions[id]??{x:50,y:50};
 function inspect(i:number){
  if(inFlight.current||busy||!params.nodes[i])return;
  const current=journeyRef.current;
  if(current.target===i)return;
  const revision=current.revision+1;
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduce||(current.target===null&&current.position===i)){
   if(!transfer){walk.current=null;setGroundPoint(support(idAt(i)));}
   updateJourney({position:i,target:null,revision});
   animate("idle");
  }else{
   if(!transfer)walk.current=planWalk(idAt(current.position),idAt(i),walk.current);
   updateJourney({position:current.position,target:i,revision});
   animate("walk");
  }
  setSaveFailed(false);setBlockedId(null);setOutcome(null);
 }
 function cancelTravel(){
  const current=journeyRef.current;
  if(current.target!==null){
   if(!transfer&&!reduced){
    if(current.target===current.position)return;
    walk.current=planWalk(idAt(current.position),idAt(current.position),walk.current);
    updateJourney({position:current.position,target:current.position,revision:current.revision+1});
    animate("walk");
   }else{
    if(!transfer){walk.current=null;setGroundPoint(support(idAt(current.position)));}
    updateJourney({position:current.position,target:null,revision:current.revision+1});
    animate("idle");
   }
  }
 }
 async function run(action:NovaAction){
  if(inFlight.current||busy||(!transfer&&journeyRef.current.target!==null))return;
  const current=journeyRef.current;
  if(action.kind==="activate"&&(current.target!==null||params.nodes[current.position]?.id!==action.id||selected.includes(action.id)))return;
  if(action.kind!=="activate")cancelTravel();
  if(!transfer&&action.kind==="activate"&&document.activeElement?.classList.contains("nova-check"))returnFocus.current=true;
  inFlight.current=true;setSaveFailed(false);
  try{
   const result=await onAction(action);
   if(result===null){setSaveFailed(true);return;}
   if(action.kind==="activate"){
    const evaluation=evaluateRelayActivation(params,selected,action.id).evaluation;
    setOutcome(evaluation);setBlockedId(result?action.id:null);
    animate(result?"idle":"activate");
   }else if(action.kind==="help"){setScan(true);}
   else{
    animate("idle");setOutcome(null);setBlockedId(null);
    const previous=action.kind==="undo"?params.nodes.findIndex(n=>n.id===selected.at(-2)):0;
    if(transfer)updateJourney({position:previous>=0?previous:0,target:null,revision:journeyRef.current.revision+1});
    if(action.kind==="reset")setScan(false);
   }
  }finally{inFlight.current=false;}
 }
 function activate(){if(active&&journeyRef.current.position>=0&&journeyRef.current.target===null&&!selected.includes(active.id))void run({kind:"activate",id:active.id});}
 if(!active||(!transfer&&!matchesN2(params)))return <p role="alert">El relé no está disponible.</p>;
 const p=companionPositions[active.id]??{x:50,y:50};
 const bodyState:CompanionState=moving?"approach":powered?"result":blockedId?"blocked":busy?"working":motion.kind==="activate"?"interacting":"idle";
 const connected=hasStation&&selected.includes(active.id);
 const contextPanel=<div className="nova-inspect" data-device-context={hasStation?active.id:"spawn"} aria-label={hasStation?"Acciones de "+label(active.id):"Elige un dispositivo"}>
  <div className="nova-context-object">{transfer&&<RelayDeviceArt kind={active.id==="source"?"stabilize_core":active.id==="terminal"?"calibrate_emitter":active.id} active={connected} blocked={blockedId===active.id}/>}
   <div><strong>{hasStation?label(active.id):"Elige un dispositivo"}</strong><p ref={contextStatus} tabIndex={-1} role="status">{moving?(journey.target===journey.position?"Nova vuelve al último punto confirmado.":"Nova se acerca al dispositivo."):busy?"Comprobando y guardando…":saveFailed?"No se ha guardado. Puedes volver a intentarlo.":!hasStation?"Toca una máquina para acercarte con Nova.":connected?"Este dispositivo ya está conectado. Elige otro dispositivo.":deviceDescriptions[active.id]??"Investiga la conexión."}</p></div>
  </div>
  <button type="button" className="button button--primary nova-check" hidden={!transfer&&(!hasStation||connected)&&!moving} disabled={busy||moving||!hasStation||connected} aria-description={"Activar "+label(active.id)} onClick={activate}>Activar dispositivo</button>
 </div>;

 return <section className="nova-relay" aria-label="Laboratorio de Nova" data-relay-powered={powered} data-nova-transfer={transfer} data-nova-n2-art={!transfer} data-nova-content-version={NOVA_CONTENT_VERSION} data-nova-travel={moving?"TRAVELLING":"ARRIVED"}>
  <header className="nova-intro">
   <strong>{transfer?"¡Una red diferente!":"¡Devuelve la luz a la Ciudadela!"}</strong>
   <p>{transfer?"Investiga esta nueva red. Experimenta antes de pedir ayuda.":"Toca un dispositivo para investigarlo. Después actívalo."}</p>
   <div className="nova-progress" role="status"><span>{selected.length}/{params.requiredTargetSteps.length} conectados</span><span>{powered?"Red restaurada":moving?"En camino":busy?"Guardando":connected?"Conectado":hasStation?"Investigando":"Explorando"}</span></div>
  </header>
  <div className="nova-world-frame" data-nova-composition="" data-world-powered={powered} data-n2-art={!transfer}>
  {!transfer?<NovaN2Scene params={params} selected={selected} current={idAt(journey.position)} target={journey.target===null?null:idAt(journey.target)} moving={moving} busy={busy} blocked={blockedId} point={groundPoint} state={bodyState} motion={motion} onMotionDone={onMotionDone} onInspect={inspect} onCancel={cancelTravel}>{contextPanel}</NovaN2Scene>:
  <div className="nova-network" data-nova-world="lab" role="group" aria-label="Dispositivos del relé"
    style={{backgroundImage:"linear-gradient(180deg,#07192955,#071929b3),url("+ENVIRONMENT_ART.ciudadela+")"}}>
   <svg className="nova-wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {params.edges.map(edge=>{
     const a=at(edge.fromPrecondition),b=at(edge.toStep);
     const on=selected.includes(edge.fromPrecondition)&&selected.includes(edge.toStep);
     const ready=revealed&&selected.includes(edge.fromPrecondition)&&!selected.includes(edge.toStep);
     if(transfer&&!revealed&&!on)return null;
     return <g key={edge.fromPrecondition+"-"+edge.toStep}>
      <line className="nova-wire-base" x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
      <line className="nova-wire-flow" data-relay-wire={edge.fromPrecondition+"-"+edge.toStep}
       data-powered={on} data-ready={ready} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
     </g>;
    })}
   </svg>
   {params.nodes.map((node,i)=>{
    const on=selected.includes(node.id),here=position===i,blocked=blockedId===node.id;
    const loc=at(node.id);
    return <button type="button" className="nova-module" key={node.id} data-nova-module={node.id}
      data-nova-selected={on?node.id:undefined} data-here={here} data-connection-state={on?"connected":blocked?"needs-review":"idle"}
      style={{left:loc.x+"%",top:loc.y+"%"}} aria-label={node.label} aria-pressed={here} disabled={busy}
      aria-description={on?"Conectado":blocked?"Faltan dependencias":"Investigar dispositivo"} onClick={()=>inspect(i)}>
      <RelayDeviceArt kind={node.id==="source"?"stabilize_core":node.id==="terminal"?"calibrate_emitter":node.id} active={on} blocked={blocked}/>
      <strong>{shortLabels[node.id]??node.label}</strong>
      <span className="nova-module-state">{on?"✓ Conectado":blocked?"Falta conexión":here?(moving?"Destino":"Investigar"):"Inactivo"}</span>
    </button>;
   })}
   <div className="nova-scene-companion" data-nova-position={params.nodes[journey.position]?.id} data-nova-target={moving?active.id:undefined} style={{left:p.x+"%",top:p.y+"%",transitionDuration:(moving&&!reduced?NOVA_WALK_MS:0)+"ms"}} aria-label={moving?"Nova se dirige a "+label(active.id):"Nova junto a "+label(active.id)}>
    <NovaAnimatedCompanion state={bodyState} motion={motion} onDone={onMotionDone}/>
   </div>
  </div>}
   {powered&&<div className="nova-world-restored" role="status">{transfer?"Nueva red conectada":"Ciudadela iluminada"}</div>}
  {transfer&&contextPanel}
  {powered?<div className="nova-feedback" data-relay-outcome="SATISFIED" role="status"><strong>¡Relé restaurado!</strong><p>{transfer?"La energía recorre la fuente, el filtro, el sensor y el terminal.":"El núcleo alimenta ambos canales y el emisor recibe la energía."}</p></div>:
   blockedId&&outcome?<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">
    <strong>{label(blockedId)} aún no funciona.</strong>
    <p>{revealed&&missing.length?"Antes necesitas: "+missing.map(label).join(" y ")+". Las conexiones correctas se conservan.":"Revisa este dispositivo y prueba otra conexión."}</p>
   </div>:outcome&&<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">Conexión comprobada. La energía avanza por las rutas activadas.</div>}
  </div>
  <div className="nova-actions">
   <button type="button" className="button button--ghost" disabled={busy||(!transfer&&moving)||!selected.length} onClick={()=>void run({kind:"undo"})}>Deshacer</button>
   <button type="button" className="button button--ghost" disabled={busy||(!transfer&&moving)} onClick={()=>void run({kind:"reset"})}>Reiniciar relé</button>
   <button type="button" className="button button--ghost" aria-pressed={scan} disabled={busy||(!transfer&&moving)} onClick={()=>scan?setScan(false):void run({kind:"help"})}>{scan?"Cerrar pista":"Pista de Nova"}</button>
  </div>
  {scan&&revealed&&<section className="nova-scan" data-tech-scan="true"><p><strong>Tech-Scan:</strong> observa las conexiones entre dispositivos.</p><ul>{params.edges.map(e=><li key={e.fromPrecondition+"-"+e.toStep}>{label(e.fromPrecondition)} antes de {label(e.toStep)}</li>)}</ul></section>}
  {powered&&<button type="button" className="button button--primary" disabled={busy||moving} onClick={onAdvance}>{transfer?"Volver a la Ciudadela":"Explorar otra red"}</button>}
 </section>;
}
