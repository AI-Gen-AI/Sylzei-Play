import React,{useEffect,useState} from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {ENVIRONMENT_ART} from "../content/media.js";
import {CHARACTERS} from "../content/characters.js";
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
  return {maxArt:form.assetPath,earned:!!earned,formLabel:form.canonicalDisplayName};
 });
}
type Profile=Awaited<ReturnType<typeof readExploration>>;

export function ExplorationScreen({slotId,onBack,onOpenMax,onOpenNova}:Props){
 const [profile,setProfile]=useState<Profile|null>(null);
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;setProfile(null);setFailed(false);
  void readExploration(slotId).then(value=>{if(live)setProfile(value);},()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[slotId,retry]);
 return <section className="exploration-preview" aria-labelledby="exploration-title">
  <button type="button" className="button button--ghost" onClick={onBack}>Volver al Nexo</button>
  <p className="exploration-kicker">Exploración 2D · Alpha interna</p>
  <h1 id="exploration-title">Explora con tu Sylzei</h1>
  {failed?<><p role="alert">No se pudo leer tu partida. No mostraremos objetos o formas sin verificar.</p>
   <button type="button" className="button button--primary" onClick={()=>setRetry(x=>x+1)}>Reintentar</button></>:
   profile?<WalkableScene profile={profile} onOpenMax={onOpenMax} onOpenNova={onOpenNova}/>:<p role="status">Abriendo tu escenario…</p>}
 </section>;
}
function WalkableScene({profile,onOpenMax,onOpenNova}:{profile:Profile;onOpenMax:()=>void;onOpenNova:()=>void}){
 const [companion,setCompanion]=useState<Companion>("Max");
 const [point,setPoint]=useState<Point>(start);
 const [investigated,setInvestigated]=useState(false);
 const [amulet,setAmulet]=useState(false);
 const map=locations[companion],place=map[point.y]![point.x]!;
 const max=companion==="Max";
 const target=max?"Núcleo":"Relé";
 const sceneName=max?"Campo de los Ensayos":"Ciudadela Central";
 const atTarget=place===target;
 const canUseAmulet=max&&profile.earned&&place==="Mirador";
 const portraits:Record<Companion,string>={Max:profile.maxArt,Nova:CHARACTERS.find(c=>c.id==="nova")!.forms[0].assetPath};

 function choose(name:Companion){
  if(name===companion)return;
  setCompanion(name);setPoint(start);setInvestigated(false);setAmulet(false);
 }
 function moveTo(p:Point){
  if(!inside(p)||!near(point,p))return;
  setPoint(p);setInvestigated(false);setAmulet(false);
 }
 function move(dx:number,dy:number){moveTo({x:point.x+dx,y:point.y+dy});}
 return <div data-exploration-companion={companion}>
  <p>Elige a Max o Nova. Visita los puntos conectados y encuentra el acceso a su reto.</p>
  <div className="exploration-choices" role="group" aria-label="Elige tu personaje">
   {(["Max","Nova"] as const).map(name=><button key={name} type="button" className="exploration-choice" aria-label={"Elegir a "+name}
    aria-pressed={name===companion} onClick={()=>choose(name)}>
    <img src={portraits[name]} alt=""/><span>{name}<small>{name==="Max"?profile.formLabel:"Concepto visual"}</small></span>
   </button>)}
  </div>
  <section className="exploration-scene" aria-label={sceneName} tabIndex={0} onKeyDown={event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
   const d=directions.find(d=>d.key===event.key);if(!d)return;
   event.preventDefault();move(d.dx,d.dy);
  }}>
   <div className="exploration-map" style={{backgroundImage:"linear-gradient(0deg,#091323b3,#09132333), url("+(max?ENVIRONMENT_ART.campoEnsayos:ENVIRONMENT_ART.ciudadela)+")"}}>
    {map.flatMap((row,y)=>row.map((name,x)=>{
     const here=point.x===x&&point.y===y;
     return <div key={name} className={"exploration-cell"+(here?" exploration-cell--here":"")}>
      <button type="button" className="exploration-waypoint" aria-label={name} aria-current={here?"location":undefined}
       disabled={!near(point,{x,y})} onClick={()=>moveTo({x,y})}>{name}</button>
     </div>;
    }))}
    <div className="exploration-avatar" role="img" aria-label={companion+" en "+place}
     style={{left:((point.x+.5)/3*100)+"%",top:((point.y+.5)/2*100)+"%"}}>
     <img src={portraits[companion]} alt=""/><span>{companion}</span>
    </div>
    {amulet&&canUseAmulet&&<div className="exploration-amulet-glow" data-amulet-active="true" aria-hidden="true">
     <svg viewBox="0 0 100 100"><path d="M50 10 86 43 75 78 50 92 25 78 14 43Z" fill="#164b49" stroke="#f8dfa2" strokeWidth="4"/>
      <path d="M44 28 25 45 34 68 44 78ZM56 28 75 45 66 68 56 78Z" fill="#89e4da"/><path d="M50 23V82" stroke="#f8dfa2" strokeWidth="3"/></svg>
    </div>}
   </div>
   <div className="exploration-controls">
    <div role="group" aria-label="Dirección" className="exploration-direction">
     {directions.map(d=><button key={d.key} type="button" aria-label={d.label} disabled={!inside({x:point.x+d.dx,y:point.y+d.dy})}
      onClick={()=>move(d.dx,d.dy)}>{d.symbol}</button>)}
    </div>
    <button type="button" className="button button--primary" disabled={!atTarget} onClick={()=>setInvestigated(true)}>
     {max?"Investigar núcleo":"Investigar relé"}
    </button>
    {investigated&&atTarget&&<button type="button" className="button button--primary" onClick={max?onOpenMax:onOpenNova}>
     {max?"Entrar en aventura de Max":"Abrir relé de Nova"}
    </button>}
    {canUseAmulet&&<button type="button" className="button button--ghost" aria-pressed={amulet}
     onClick={()=>setAmulet(v=>!v)}>{amulet?"Desactivar Amuleto del Equilibrio":"Usar Amuleto del Equilibrio"}</button>}
   </div>
   <p className="exploration-status" role="status" aria-live="polite">
    {amulet&&canUseAmulet?"El amuleto ilumina el mirador y recuerda la pasarela restaurada.":investigated&&atTarget?
     companion+" ha encontrado el acceso al "+(max?"misterio de la simetría.":"relé técnico."):
     companion+" está en "+place+(atTarget?". Ya puedes investigar.":".")}
   </p>
  </section>
  <p className="exploration-note">Los retratos y el efecto del amuleto son provisionales. Explorar no concede conocimientos ni cambia tu forma. La aventura de Max conserva su progreso; el relé de Nova sigue siendo una demostración.</p>
 </div>;
}
