import React,{useCallback,useEffect,useRef,useState} from "react";
import type {CausalDagParams} from "@sylzei/content-schemas";
import {evaluateCausalDagR2,type RubricEvaluationResult} from "@sylzei/core";
import type {CompanionState} from "./SceneCompanion.js";
import {type NovaMotion} from "./NovaAnimatedCompanion.js";
import {evaluateRelayActivation,NOVA_CONTENT_VERSION} from "../content/nova-adventure.js";
import "./nova-relay.css";
import {InlineGamePanel,focusGameControl} from "../components/GamePanel.js";
import {gameCue} from "../utils/gameAudio.js";
import {NovaRelayScene,matchesRelayScene,planWalk,support,walkPoint,type WalkPlan} from "./NovaN2Scene.js";
import type {Point} from "./scene-contract/scene-contract.mjs";

import type {NovaAction} from "../storage/nova-story.js";
export interface CausalRelayCanvasProps {
 params:CausalDagParams;
 selected:string[];
 revealed:boolean;
 transfer:boolean;
 busy:boolean;
 muted?:boolean;
 onAction:(action:NovaAction)=>Promise<boolean|null>;
 onAdvance:()=>void;
}
// Interface copy only. The evaluator and saved prefix remain the only sources of connection state.
const devices:Record<string,{purpose:string;blocked:string;connected:string}>={
 stabilize_core:{purpose:"El núcleo genera señal para el relé.",blocked:"El núcleo no ha podido iniciar la señal.",connected:"El núcleo emite señal."},
 channel_a:{purpose:"El canal A transporta señal por una ruta del relé.",blocked:"El canal A está listo, pero no recibe señal en su entrada.",connected:"La señal recorre el canal A."},
 channel_b:{purpose:"El canal B transporta señal por otra ruta del relé.",blocked:"El canal B está listo, pero no recibe señal en su entrada.",connected:"La señal recorre el canal B."},
 calibrate_emitter:{purpose:"El emisor usa la señal del relé para iluminar la Ciudadela.",blocked:"Al emisor le falta señal en una entrada necesaria.",connected:"El emisor recibe señal e ilumina la Ciudadela."},
 source:{purpose:"La fuente genera señal para esta red.",blocked:"La fuente no ha podido iniciar la señal.",connected:"La fuente emite señal."},
 filter:{purpose:"El filtro prepara la señal para que pueda seguir por la red.",blocked:"El filtro está listo, pero no tiene señal que preparar.",connected:"El filtro ha preparado la señal."},
 sensor:{purpose:"El sensor comprueba que la señal llega en condiciones.",blocked:"El sensor no detecta una señal preparada que pueda comprobar.",connected:"El sensor ha comprobado la señal."},
 terminal:{purpose:"El terminal usa la señal para completar la conexión de esta red.",blocked:"El terminal no recibe una señal comprobada.",connected:"La señal llega al terminal."},
};
function feedbackForBlocked(id:string,evaluation:RubricEvaluationResult|null){
 return evaluation?.diagnosticCodes.includes("CAUSAL_PRECONDITION_VIOLATED")
  ?devices[id]?.blocked??"Este dispositivo todavía no recibe la señal que necesita."
  :"No se ha podido activar este dispositivo.";
}
export function CausalRelayCanvas({params,selected,revealed,transfer,busy,muted=true,onAction,onAdvance}:CausalRelayCanvasProps){
 const [journey,setJourney]=useState<{position:number;target:number|null;revision:number}>({position:-1,target:null,revision:0});
 const journeyRef=useRef(journey);
 const [groundPoint,setGroundPoint]=useState<Point>(()=>support(null,transfer));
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
 const scanButton=useRef<HTMLButtonElement>(null);
 function closeScan(){setScan(false);setScanDismissed(true);focusGameControl(scanButton.current);}
 const [outcome,setOutcome]=useState<RubricEvaluationResult|null>(null);
 const [blockedId,setBlockedId]=useState<string|null>(null);
 const [change,setChange]=useState<string|null>(null);
 const [scanDismissed,setScanDismissed]=useState(false);
 // Explicitly closing the overlay hides only its guide marks in this visit, not the recorded A2.
 const guided=revealed&&(scan||!scanDismissed);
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
   setGroundPoint(support(idAt(current.target),transfer));walk.current=null;
   updateJourney({position:current.target,target:null,revision});
   animate("idle");
  };
  if(reduced){arrive();return;}
  if(walk.current){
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
  // No arrival without a planned path or reduced-motion equivalent.
  return;
 },[journey.target,journey.revision,reduced]);

 const active=params.nodes[position]??params.nodes[0];
 const hasStation=position>=0;
 const label=(id:string)=>params.nodes.find(n=>n.id===id)?.label??"Dispositivo";
 const powered=selected.length>0&&evaluateCausalDagR2(params,selected).outcomeBand==="SATISFIED";
 const missing=blockedId?params.edges.filter(e=>e.toStep===blockedId&&!selected.includes(e.fromPrecondition)).map(e=>e.fromPrecondition):[];
 function inspect(i:number){
  if(inFlight.current||busy||!params.nodes[i])return;
  const current=journeyRef.current;
  if(current.target===i)return;
  const revision=current.revision+1;
  const reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if(reduce||(current.target===null&&current.position===i)){
   walk.current=null;setGroundPoint(support(idAt(i),transfer));
   updateJourney({position:i,target:null,revision});
   animate("idle");
  }else{
   walk.current=planWalk(idAt(current.position),idAt(i),walk.current,transfer);
   updateJourney({position:current.position,target:i,revision});
   animate("walk");
  }
  setSaveFailed(false);setBlockedId(null);setOutcome(null);setChange(null);
 }
 function cancelTravel(){
  const current=journeyRef.current;
  if(current.target!==null){
   if(!reduced){
    if(current.target===current.position)return;
    walk.current=planWalk(idAt(current.position),idAt(current.position),walk.current,transfer);
    updateJourney({position:current.position,target:current.position,revision:current.revision+1});
    animate("walk");
   }else{
    walk.current=null;setGroundPoint(support(idAt(current.position),transfer));
    updateJourney({position:current.position,target:null,revision:current.revision+1});
    animate("idle");
   }
  }
 }
 async function run(action:NovaAction){
  if(inFlight.current||busy||journeyRef.current.target!==null)return;
  const current=journeyRef.current;
  if(action.kind==="activate"&&(current.target!==null||params.nodes[current.position]?.id!==action.id||selected.includes(action.id)))return;
  if(action.kind!=="activate")cancelTravel();
  if(action.kind==="activate"&&document.activeElement?.classList.contains("nova-check"))returnFocus.current=true;
  inFlight.current=true;setSaveFailed(false);setChange(null);
  try{
   const result=await onAction(action);
   if(result===null){setSaveFailed(true);return;}
   if(action.kind==="activate"){
    const evaluation=evaluateRelayActivation(params,selected,action.id).evaluation;
    setOutcome(evaluation);setBlockedId(result?action.id:null);
    animate(result?"idle":"activate");
    gameCue(result?"error":evaluation.outcomeBand==="SATISFIED"?"success":"place",muted);
   }else if(action.kind==="help"){setScan(true);}
   else{
    animate("idle");setOutcome(null);setBlockedId(null);
    if(action.kind==="reset"){if(scan)setScanDismissed(true);setScan(false);setChange("Relé reiniciado. Todos los dispositivos están apagados.");}
    if(action.kind==="undo"&&selected.length){setChange(label(selected[selected.length-1]!)+": desconectado. El resto de conexiones se conserva.");}
   }
  }finally{inFlight.current=false;}
 }
 function activate(){if(active&&journeyRef.current.position>=0&&journeyRef.current.target===null&&!selected.includes(active.id))void run({kind:"activate",id:active.id});}
 if(!active||!matchesRelayScene(params,transfer))return <p role="alert">El relé no está disponible.</p>;
 const bodyState:CompanionState=moving?"approach":powered?"result":blockedId?"blocked":busy?"working":motion.kind==="activate"?"interacting":"idle";
 const connected=hasStation&&selected.includes(active.id);
 const contextPanel=<div className="nova-inspect" data-device-context={hasStation?active.id:"spawn"} aria-label={hasStation?"Acciones de "+label(active.id):"Elige un dispositivo"}>
  <div className="nova-context-object">
   <div><strong>{powered?"Red restaurada":hasStation?label(active.id):"Elige un dispositivo"}</strong>
    <p ref={contextStatus} tabIndex={-1} role="status">{moving?(journey.target===journey.position?"Nova vuelve al último punto confirmado.":"Nova se acerca al dispositivo."):busy?"Comprobando y guardando…":saveFailed?"No se ha guardado. Puedes volver a intentarlo.":powered?(transfer?"Todos los dispositivos están conectados. Puedes volver a la Ciudadela.":"Todos los dispositivos están conectados. Explora otra red cuando quieras."):!hasStation?"Elige una máquina en la escena o en la lista para acercarte.":blockedId===active.id?feedbackForBlocked(active.id,outcome):connected?(devices[active.id]?.connected??"Señal confirmada.")+" Elige otro dispositivo.":devices[active.id]?.purpose??"Investiga la conexión."}</p>
   </div>
  </div>
  <button type="button" className="button button--primary nova-check" hidden={(!hasStation||connected)&&!moving} disabled={busy||moving||!hasStation||connected} aria-description={"Activar "+label(active.id)} onClick={activate}>Activar dispositivo</button>
 </div>;

 return <section className="nova-relay" aria-label="Laboratorio de Nova" data-relay-powered={powered} data-nova-transfer={transfer} data-nova-n2-art={!transfer} data-nova-scene-art="true" data-nova-content-version={NOVA_CONTENT_VERSION} data-nova-travel={moving?"TRAVELLING":"ARRIVED"}>
  <header className="nova-intro">
   <strong>{transfer?"¡Una red diferente!":"Restaura la conexión de la Ciudadela"}</strong>
   <p>{transfer?"Lleva la señal hasta el terminal para comprobar que esta red funciona.":"Lleva la señal hasta el emisor para iluminar la Ciudadela."}{" "}
    <span id="nova-help-warning" className="nova-help-note" data-nova-help-warning>Ver las conexiones se guarda como ayuda. Puedes seguir jugando.</span></p>
   <div className="nova-progress" role="status"><span>{selected.length}/{params.requiredTargetSteps.length} conectados</span><span className="nova-signal-key"><span aria-hidden="true"/> Trazo luminoso: señal confirmada</span><span>{powered?"Red restaurada":moving?"En camino":busy?"Guardando":connected?"Conectado":hasStation?"Investigando":"Explorando"}</span></div>
  </header>
  <div className="nova-world-frame" data-nova-composition="" data-world-powered={powered} data-n2-art={!transfer} data-nova-scene-art="true">
  <NovaRelayScene transfer={transfer} revealed={guided} params={params} selected={selected} current={idAt(journey.position)} target={journey.target===null?null:idAt(journey.target)} moving={moving} busy={busy} blocked={blockedId} point={groundPoint} state={bodyState} motion={motion} onMotionDone={onMotionDone} onInspect={inspect} onCancel={cancelTravel}>{contextPanel}</NovaRelayScene>
   {powered&&<div className="nova-world-restored" role="status">{transfer?"Nueva red conectada":"Ciudadela iluminada"}</div>}
  {powered?<div className="nova-feedback" data-relay-outcome="SATISFIED" role="status"><strong>¡Relé restaurado!</strong><p>{transfer?"La energía recorre la fuente, el filtro, el sensor y el terminal.":"El núcleo alimenta ambos canales y el emisor recibe la energía."}</p></div>:
   blockedId&&outcome?<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">
    <strong>Cómo corregirlo</strong>
    <p>{guided&&missing.length?"Antes necesitas: "+missing.map(label).join(" y ")+". ":outcome.diagnosticCodes.includes("CAUSAL_PRECONDITION_VIOLATED")?"Comprueba qué dispositivos ya tienen señal y qué entrada sigue apagada. ":"Revisa el dispositivo antes de volver a intentarlo. "}Las conexiones correctas se conservan.</p>
   </div>:outcome&&<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">Conexión guardada.</div>}
   {change&&<p className="nova-circuit-change" role="status">{change}</p>}
  </div>
  <div className="nova-actions">
   <button type="button" className="button button--ghost" disabled={busy||moving||!selected.length} aria-description="Desconecta solo el último dispositivo" onClick={()=>void run({kind:"undo"})}>Deshacer</button>
   <button type="button" className="button button--ghost" disabled={busy||moving} aria-description="Desconecta todos los dispositivos de esta red" onClick={()=>void run({kind:"reset"})}>Reiniciar relé</button>
   <button ref={scanButton} type="button" className="button button--ghost" aria-expanded={scan&&revealed} aria-controls={scan&&revealed?"gx4-nova-scan":undefined} aria-describedby="nova-help-warning" disabled={busy||moving} onClick={()=>scan?closeScan():void run({kind:"help"})}>{scan&&revealed?"Pista de Nova · ocultar guía":"Ver conexiones"}</button>
  </div>
  {scan&&revealed&&<InlineGamePanel id="gx4-nova-scan" label="Conexiones de Nova" closeLabel="Cerrar pista de Nova" onClose={closeScan} className="nova-scan" data={{"data-tech-scan":"true"}}><p><strong>Tech-Scan:</strong> estas son las conexiones entre dispositivos. Un trazo apagado en la guía no tiene señal.</p><ul>{params.edges.map(e=><li key={e.fromPrecondition+"-"+e.toStep}>{label(e.fromPrecondition)} antes de {label(e.toStep)}</li>)}</ul></InlineGamePanel>}
  {powered&&<button type="button" className="button button--primary" disabled={busy||moving} onClick={onAdvance}>{transfer?"Volver a la Ciudadela":"Explorar otra red"}</button>}
 </section>;
}
