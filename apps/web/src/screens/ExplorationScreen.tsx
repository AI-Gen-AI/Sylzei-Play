import React,{useCallback,useEffect,useState} from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {ENVIRONMENT_ART} from "../content/media.js";
import {CHARACTERS} from "../content/characters.js";
import {SceneCompanion,maxSceneBody} from "../mechanics/SceneCompanion.js";
import {MaxExplorationDemo} from "../mechanics/exploration/MaxExplorationDemo.js";
import {MAX_EXPLORATION_SCENE} from "../content/max-exploration-scene.js";
import {NovaAnimatedCompanion,NOVA_WALK_MS} from "../mechanics/NovaAnimatedCompanion.js";
import {db} from "../storage/db.js";
import {loadMaxStoryContent} from "../storage/max-story.js";
import "./exploration-preview.css";

type Companion="Max"|"Nova";
type Point={x:number;y:number};
type Props={slotId:SlotId;onBack:()=>void;onOpenMax:()=>void;onOpenNova:()=>void};
const locations={
 Max:[["Mirador","Raíces","Núcleo"],["Entrada","Sendero","Claro"]],
 Nova:[["Mirador","Conductos","Relé"],["Entrada","Sendero","Taller"]],
} as const;
const start:Point={x:0,y:1};
const inside=(p:Point)=>p.x>=0&&p.x<3&&p.y>=0&&p.y<2;
const near=(a:Point,b:Point)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
const directions=[
 {label:"Arriba",symbol:"↑",dx:0,dy:-1,key:"ArrowUp"},
 {label:"Izquierda",symbol:"←",dx:-1,dy:0,key:"ArrowLeft"},
 {label:"Derecha",symbol:"→",dx:1,dy:0,key:"ArrowRight"},
 {label:"Abajo",symbol:"↓",dx:0,dy:1,key:"ArrowDown"},
] as const;

async function readExploration(slotId:SlotId){
 const {bundle,max}=await loadMaxStoryContent();
 return db.transaction("r",[db.saveSlots,db.characterProgress,db.narrativeProgress,db.pendingPresentations],async()=>{
  if(!await db.saveSlots.get(slotId))throw Error("Partida no disponible");
  const character=await db.characterProgress.get([slotId,max.id]);
  const narrative=await db.narrativeProgress.get([slotId,bundle.adventure.id]);
  const pending=await db.pendingPresentations.where("[slotId+status]").equals([slotId,"PENDING"]).filter(p=>p.characterId===max.id).first();
  const tier=pending?.fromFormTier??character?.currentFormTier??1;
  const form=max.forms.find(f=>f.formTier===tier);
  if(!form)throw Error("Forma no disponible");
  const earned=narrative?.status==="COMPLETED"&&narrative.currentNodeId===bundle.adventure.closureNodeId&&
   narrative.visitedNodeIds.includes(bundle.adventure.closureNodeId);
  return {maxArt:form.assetPath,maxBody:maxSceneBody(tier),earned:!!earned,formLabel:form.canonicalDisplayName};
 });
}
type Profile=Awaited<ReturnType<typeof readExploration>>;

export function ExplorationScreen({slotId,onBack,onOpenMax,onOpenNova}:Props){
 const [profile,setProfile]=useState<Profile|null>(null);
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 const [engineDemo,setEngineDemo]=useState(false);
 useEffect(()=>{
  let live=true;setProfile(null);setFailed(false);
  void readExploration(slotId).then(value=>{if(live)setProfile(value);},()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[slotId,retry]);
 return <section className="exploration-preview" aria-labelledby="exploration-title">
  <button type="button" className="button button--ghost" onClick={onBack}>Volver al mundo</button>
  <p className="exploration-kicker">{engineDemo?"Exploración 2.5D · Demo privada":"Exploración 2D · Alpha interna"}</p>
  <h1 id="exploration-title">Explora con tu Sylzei</h1>
  {failed?<><p role="alert">No se pudo leer tu partida. No mostraremos objetos o formas sin verificar.</p>
   <button type="button" className="button button--primary" onClick={()=>setRetry(x=>x+1)}>Reintentar</button></>:
   profile?engineDemo?<MaxExplorationDemo scene={MAX_EXPLORATION_SCENE} actorArt={profile.maxBody}
    onExit={()=>setEngineDemo(false)} onOpenMaxAdventure={onOpenMax}/>:
   <><div className="exploration-engine-entry">
    <p>Nueva demo privada del motor 2.5D: polígono transitable, colisiones, objetos por proximidad, compuerta y cámara.</p>
    <button type="button" className="button button--primary" data-exploration-demo-open onClick={()=>setEngineDemo(true)}>Abrir demo 2.5D de Max</button>
   </div>
   <WalkableScene profile={profile} onOpenMax={onOpenMax} onOpenNova={onOpenNova}/></>:
   <p role="status">Abriendo tu escenario…</p>}
 </section>;
}
type TravelPhase="AT_REST"|"TRAVELLING"|"ARRIVED"|"CANCELLED";
type WalkState={companion:Companion;point:Point;destination:Point|null;phase:TravelPhase;sequence:number;investigated:boolean;amulet:boolean};
const equalPoint=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const initialWalk=(companion:Companion,sequence=0):WalkState=>({companion,point:start,destination:null,phase:"AT_REST",sequence,investigated:false,amulet:false});
function arrive(s:WalkState):WalkState{
 return s.destination?{...s,point:s.destination,destination:null,phase:"ARRIVED",investigated:false,amulet:false}:s;
}

function WalkableScene({profile,onOpenMax,onOpenNova}:{profile:Profile;onOpenMax:()=>void;onOpenNova:()=>void}){
 const [walk,setWalk]=useState<WalkState>(()=>initialWalk("Max"));
 const [reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const {companion,point,destination,investigated,amulet}=walk;
 const moving=destination!==null;
 const visualPoint=destination??point;
 // Local, transient travel. Arrival is controlled by our finite timer, never by image loading.
 useEffect(()=>{
  const media=window.matchMedia("(prefers-reduced-motion: reduce)");
  const change=()=>setReduced(media.matches);
  media.addEventListener("change",change);change();
  return()=>media.removeEventListener("change",change);
 },[]);
 useEffect(()=>{
  if(!destination)return;
  const id=walk.sequence;
  const complete=()=>setWalk(s=>s.sequence===id?arrive(s):s);
  if(reduced){complete();return;}
  const timer=window.setTimeout(complete,NOVA_WALK_MS);
  return()=>clearTimeout(timer);
 },[destination,walk.sequence,reduced]);
 const ignoreSpriteDone=useCallback((_id:number)=>{/* presentation cannot grant arrival */},[]);
 const map=locations[companion],place=map[point.y]![point.x]!;
 const max=companion==="Max";
 const target=max?"Núcleo":"Relé";
 const sceneName=max?"Campo de los Ensayos":"Ciudadela Central";
 const atTarget=!moving&&place===target;
 const canUseAmulet=!moving&&max&&profile.earned&&place==="Mirador";
 const destinationName=destination?map[destination.y]![destination.x]!:null;
 const portraits:Record<Companion,string>={Max:profile.maxArt,Nova:CHARACTERS.find(c=>c.id==="nova")!.forms[0].assetPath};

 function choose(name:Companion){
  setWalk(s=>name===s.companion?s:initialWalk(name,s.sequence+1));
 }
 function moveTo(p:Point){
  setWalk(s=>{
   if(s.destination||!inside(p)||!near(s.point,p))return s;
   const next:WalkState={...s,destination:p,phase:"TRAVELLING",sequence:s.sequence+1};
   return reduced?arrive(next):next;
  });
 }
 function move(dx:number,dy:number){moveTo({x:point.x+dx,y:point.y+dy});}
 function cancel(){setWalk(s=>s.destination?{...s,destination:null,phase:"CANCELLED",sequence:s.sequence+1}:s);}
 function investigate(){setWalk(s=>!s.destination&&equalPoint(s.point,{x:2,y:0})?{...s,investigated:true}:s);}
 function openAdventure(){
  if(!atTarget||!investigated||moving)return;
  if(max)onOpenMax();else onOpenNova();
 }
 return <div data-exploration-companion={companion} data-exploration-travel={walk.phase}
  data-exploration-origin={point.x+","+point.y} data-exploration-destination={destination?destination.x+","+destination.y:undefined}>
  <p>Elige a Max o Nova. Visita los puntos conectados y encuentra el acceso a su reto.</p>
  <div className="exploration-choices" role="group" aria-label="Elige tu personaje">
   {(["Max","Nova"] as const).map(name=><button key={name} type="button" className="exploration-choice" aria-label={"Elegir a "+name}
    aria-pressed={name===companion} onClick={()=>choose(name)}>
    <img src={portraits[name]} alt=""/><span>{name}<small>{name==="Max"?profile.formLabel:"Concepto visual"}</small></span>
   </button>)}
  </div>
  <section className="exploration-scene" aria-label={sceneName} tabIndex={0} onKeyDown={event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
   if(event.key==="Escape"&&moving){event.preventDefault();cancel();return;}
   // Direction keys are scoped to this scene; never override text entry or native button activation.
   if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;
   const alias:Record<string,string>={w:"ArrowUp",a:"ArrowLeft",s:"ArrowDown",d:"ArrowRight"};
   const d=directions.find(d=>d.key===(alias[event.key.toLowerCase()]??event.key));if(!d)return;
   event.preventDefault();if(!event.repeat)move(d.dx,d.dy);
  }}>
   <div className="exploration-map" style={{backgroundImage:"linear-gradient(0deg,#091323b3,#09132333), url("+(max?ENVIRONMENT_ART.campoEnsayos:ENVIRONMENT_ART.ciudadela)+")"}}>
    {map.flatMap((row,y)=>row.map((name,x)=>{
     const here=point.x===x&&point.y===y;
     const goal=destination?.x===x&&destination?.y===y;
     return <div key={name} className={"exploration-cell"+(here?" exploration-cell--here":"")+(goal?" exploration-cell--destination":"")}>
      <button type="button" className="exploration-waypoint" aria-label={name} aria-current={here?"location":undefined}
       disabled={moving||!near(point,{x,y})} onClick={()=>moveTo({x,y})}>{name}{goal&&<span className="exploration-destination-mark"> · destino</span>}</button>
     </div>;
    }))}
    <div key={companion} className="exploration-avatar" role="img" aria-label={companion+" en "+place} data-walking={moving}
     style={{left:((visualPoint.x+.5)/3*100)+"%",top:((visualPoint.y+.30)/2*100)+"%",transitionDuration:(moving?NOVA_WALK_MS:0)+"ms"}}>
     {max?<SceneCompanion name="Max" art={profile.maxBody} state={moving?"approach":"idle"}/>:
      <NovaAnimatedCompanion state={moving?"approach":"idle"} motion={{kind:moving?"walk":"idle",id:walk.sequence}} onDone={ignoreSpriteDone}/>}
    </div>
    {amulet&&canUseAmulet&&<div className="exploration-amulet-glow" data-amulet-active="true" aria-hidden="true">
     <svg viewBox="0 0 100 100"><path d="M50 10 86 43 75 78 50 92 25 78 14 43Z" fill="#164b49" stroke="#f8dfa2" strokeWidth="4"/>
      <path d="M44 28 25 45 34 68 44 78ZM56 28 75 45 66 68 56 78Z" fill="#89e4da"/><path d="M50 23V82" stroke="#f8dfa2" strokeWidth="3"/></svg>
    </div>}
   </div>
   <div className="exploration-controls">
    <div role="group" aria-label="Dirección" className="exploration-direction">
     {directions.map(d=><button key={d.key} type="button" aria-label={d.label} disabled={moving||!inside({x:point.x+d.dx,y:point.y+d.dy})}
      onClick={()=>move(d.dx,d.dy)}>{d.symbol}</button>)}
    </div>
    {moving&&<button type="button" className="button button--ghost" onClick={cancel}>Cancelar desplazamiento</button>}
    <button type="button" className="button button--primary" disabled={!atTarget} onClick={investigate}>
     {max?"Investigar núcleo":"Investigar relé"}
    </button>
    {investigated&&atTarget&&<button type="button" className="button button--primary" onClick={openAdventure}>
     {max?"Entrar en aventura de Max":"Abrir relé de Nova"}
    </button>}
    {canUseAmulet&&<button type="button" className="button button--ghost" aria-pressed={amulet}
     onClick={()=>setWalk(s=>!s.destination?{...s,amulet:!s.amulet}:s)}>{amulet?"Desactivar Amuleto del Equilibrio":"Usar Amuleto del Equilibrio"}</button>}
   </div>
   <p className="exploration-status" role="status" aria-live="polite">
    {moving?companion+" va hacia "+destinationName+".":walk.phase==="CANCELLED"?companion+" sigue en "+place+". Puedes elegir otro camino.":amulet&&canUseAmulet?"El amuleto ilumina el mirador y recuerda la pasarela restaurada.":investigated&&atTarget?
     companion+" ha encontrado el acceso al "+(max?"misterio de la simetría.":"relé técnico."):
     companion+" está en "+place+(atTarget?". Ya puedes investigar.":".")}
   </p>
  </section>
  <p className="exploration-note">Los personajes y el efecto del amuleto son provisionales. Explorar no concede conocimientos ni cambia tu forma. Las aventuras de Max y Nova conservan su propio progreso.</p>
 </div>;
}
