import type {CampoEntry} from "../exploration/MaxJourneyVista.js";
import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {ENVIRONMENT_ART} from "../content/media.js";
import {CHARACTERS} from "../content/characters.js";
import {maxSceneBody} from "../mechanics/SceneCompanion.js";
import {NovaAnimatedCompanion,NOVA_WALK_MS} from "../mechanics/NovaAnimatedCompanion.js";
import {db} from "../storage/db.js";
import {adventureSnapshotTables,readAdventureForm} from "../storage/adventure-form.js";
import {loadMaxStoryContent} from "../storage/max-story.js";
import {campoRestoration} from "../exploration/campo-journey.js";
import {MaxExplorationScene} from "../exploration/MaxExplorationScene.js";
import "./exploration-preview.css";

type Companion="Max"|"Nova";
type Point={x:number;y:number};
export type NovaExplorationReturn={point:Point;investigated:boolean};
type Props={slotId:SlotId;onBack:()=>void;onOpenMax:(entry:CampoEntry)=>void;onOpenNova:(entry:NovaExplorationReturn)=>void;returnTo?:CampoEntry["returnTo"];novaReturn?:NovaExplorationReturn};
const novaLocations=[["Mirador","Conductos","Relé"],["Entrada","Sendero","Taller"]] as const;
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
 return db.transaction("r",[...adventureSnapshotTables(db),db.narrativeProgress,db.pendingPresentations],async()=>{
  if(!await db.saveSlots.get(slotId))throw Error("Partida no disponible");
  const narrative=await db.narrativeProgress.get([slotId,bundle.adventure.id]);
  const pending=await db.pendingPresentations.where("[slotId+status]").equals([slotId,"PENDING"]).filter(p=>p.characterId===max.id).first();
  const tier=pending?.fromFormTier??(await readAdventureForm(db,slotId,"max")).formTier;
  const form=max.forms.find(f=>f.formTier===tier);
  if(!form)throw Error("Forma no disponible");
  const earned=narrative?.status==="COMPLETED"&&narrative.currentNodeId===bundle.adventure.closureNodeId&&
   narrative.visitedNodeIds.includes(bundle.adventure.closureNodeId);
  const first=bundle.variants.find(v=>v.id===bundle.storyRoute.N3[0]);
  const firstSpan=narrative?.currentNodeId==='N3'&&!!first&&!!(await db.evidenceRecords.where('[slotId+competencyId]').equals([slotId,bundle.competency.id]).filter(ev=>ev.adventureId===bundle.adventure.id&&ev.protagonistCharacterId===max.id&&ev.variantId===first.id&&ev.contentVersion===first.contentVersion&&ev.rubricVersion===first.rubricVersion&&ev.outcomeBand==='SATISFIED').first());
  return {maxArt:form.assetPath,maxBody:maxSceneBody(tier),tier,earned:!!earned,restoration:campoRestoration(narrative,firstSpan),formLabel:form.canonicalDisplayName};
 });
}
type Profile=Awaited<ReturnType<typeof readExploration>>;

export function ExplorationScreen({slotId,onBack,onOpenMax,onOpenNova,returnTo,novaReturn}:Props){
 const [profile,setProfile]=useState<Profile|null>(null);
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
  let live=true;setProfile(null);setFailed(false);
  void readExploration(slotId).then(value=>{if(live)setProfile(value);},()=>{if(live)setFailed(true);});
  return()=>{live=false;};
 },[slotId,retry]);
 return <section className="exploration-preview" aria-labelledby="exploration-title">
  {!profile&&<button type="button" className="button button--ghost" onClick={onBack}>Volver al mundo</button>}
  <p className="exploration-kicker">Mundo · Exploración</p>
  <h1 id="exploration-title">Explora con tu Sylzei</h1>
  {failed?<><p role="alert">No se pudo leer tu partida. No mostraremos objetos o formas sin verificar.</p>
   <button type="button" className="button button--primary" onClick={()=>setRetry(x=>x+1)}>Reintentar</button></>:
   profile?<ExplorationWithCompanion key={slotId} profile={profile} returnTo={returnTo} novaReturn={novaReturn} onBack={onBack} onOpenMax={onOpenMax} onOpenNova={onOpenNova}/>:<p role="status">Abriendo tu escenario…</p>}
 </section>;
}
function ExplorationWithCompanion({profile,onBack,onOpenMax,onOpenNova,returnTo,novaReturn}:Omit<Props,"slotId">&{profile:Profile}){
 const [companion,setCompanion]=useState<Companion>(novaReturn?"Nova":"Max");
 const [novaEntry,setNovaEntry]=useState(novaReturn);
 const [entry,setEntry]=useState(returnTo);
 const portraits:Record<Companion,string>={Max:profile.maxArt,Nova:CHARACTERS.find(c=>c.id==="nova")!.forms[0].assetPath};
 if(companion==='Max')return <div data-exploration-companion="Max" data-active-max-world>
  <header className="p1-immersive-top" aria-label="Cabecera de aventura">
   <button className="button button--ghost" type="button" onClick={onBack}>Volver al mundo</button>
   <button className="p1-companion-chip" type="button" aria-label="Elegir a Max" aria-pressed="true" onClick={e=>e.currentTarget.closest('[data-active-max-world]')?.querySelector<HTMLElement>('[data-immersive-campo]')?.focus({preventScroll:true})}><img src={portraits.Max} alt=""/><span>Max · Campo de los Ensayos</span></button>
   <span className="p1-prototype-badge">Arte provisional</span>
   <button className="p1-companion-chip" type="button" aria-label="Elegir a Nova" onClick={()=>{setEntry(undefined);setCompanion('Nova');}}><img src={portraits.Nova} alt=""/><span>Nova</span></button>
  </header>
  <MaxExplorationScene art={profile.maxBody} evolved={profile.tier===2} earned={profile.earned} savedRestoration={profile.restoration} returnTo={entry} onOpenMax={onOpenMax}/>
 </div>;
 return <div data-exploration-companion={companion}>
  <header className="gx4-nova-exploration-top" aria-label="Cabecera de exploración">
   <button type="button" className="button button--ghost" onClick={onBack}>Volver al mundo</button>
   <button type="button" className="p1-companion-chip" aria-label="Elegir a Max" onClick={()=>{setNovaEntry(undefined);setCompanion("Max");}}><img src={portraits.Max} alt=""/><span>Max</span></button>
   <span className="p1-companion-chip gx4-nova-active"><img src={portraits.Nova} alt=""/>Nova</span>
  </header>
  <NovaWalkableScene onOpenNova={onOpenNova} entry={novaEntry}/>
 </div>;
}
type TravelPhase="AT_REST"|"TRAVELLING"|"ARRIVED"|"CANCELLED";
type WalkState={point:Point;destination:Point|null;phase:TravelPhase;sequence:number;investigated:boolean};
const equalPoint=(a:Point,b:Point)=>a.x===b.x&&a.y===b.y;
const initialWalk=():WalkState=>({point:start,destination:null,phase:"AT_REST",sequence:0,investigated:false});
function arrive(s:WalkState):WalkState{
 return s.destination?{...s,point:s.destination,destination:null,phase:"ARRIVED",investigated:false}:s;
}

function NovaWalkableScene({onOpenNova,entry}:{onOpenNova:Props["onOpenNova"];entry?:NovaExplorationReturn}){
 const [walk,setWalk]=useState<WalkState>(()=>entry?{...initialWalk(),...entry,phase:"ARRIVED"}:initialWalk());
 const [reduced,setReduced]=useState(()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches);
 const {point,destination,investigated}=walk;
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
 const map=novaLocations,place=map[point.y]![point.x]!;
 const atTarget=!moving&&place==="Relé";
 const openRelayRef=useRef<HTMLButtonElement>(null);
 const focusOpenRelay=useRef(false);
 useLayoutEffect(()=>{
  if(atTarget&&investigated&&focusOpenRelay.current){
   focusOpenRelay.current=false;
   openRelayRef.current?.focus({preventScroll:true});
  }
 },[atTarget,investigated]);
 const relay={x:2,y:0};
 const relayDistance=(p:Point)=>Math.abs(p.x-relay.x)+Math.abs(p.y-relay.y);
 const destinationName=destination?map[destination.y]![destination.x]!:null;
 function moveTo(p:Point){
  setWalk(s=>{
   if(s.destination||!inside(p)||!near(s.point,p))return s;
   const next:WalkState={...s,destination:p,phase:"TRAVELLING",sequence:s.sequence+1};
   return reduced?arrive(next):next;
  });
 }
 function move(dx:number,dy:number){moveTo({x:point.x+dx,y:point.y+dy});}
 function cancel(){setWalk(s=>s.destination?{...s,destination:null,phase:"CANCELLED",sequence:s.sequence+1}:s);}
 function investigate(){
  if(!atTarget||investigated)return;
  focusOpenRelay.current=true;
  setWalk(s=>!s.destination&&equalPoint(s.point,relay)?{...s,investigated:true}:s);
 }
 return <div data-exploration-travel={walk.phase}
  data-exploration-origin={point.x+","+point.y} data-exploration-destination={destination?destination.x+","+destination.y:undefined}>
  <section className="exploration-scene" aria-label="Ciudadela Central" tabIndex={0} onKeyDown={event=>{
   if(event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
   if(event.key==="Escape"&&moving){event.preventDefault();cancel();return;}
   // Direction keys are scoped to this scene; never override text entry or native button activation.
   if(event.target instanceof HTMLInputElement||event.target instanceof HTMLTextAreaElement)return;
   const alias:Record<string,string>={w:"ArrowUp",a:"ArrowLeft",s:"ArrowDown",d:"ArrowRight"};
   const d=directions.find(d=>d.key===(alias[event.key.toLowerCase()]??event.key));if(!d)return;
   event.preventDefault();if(!event.repeat)move(d.dx,d.dy);
  }}>
   <div className="gx4-nova-exploration-objective" role="group" aria-label="Objetivo de la Ciudadela">
    <strong>Ciudadela Central</strong><p>{atTarget?(investigated?"El relé está listo para abrir.":"Investiga el relé para abrir la aventura."):"Encuentra el relé de la Ciudadela. Los puntos marcados te acercan."}</p>
   </div>
   <div className="exploration-map gx4-nova-map" style={{backgroundImage:"linear-gradient(0deg,#091323b3,#09132333), url("+ENVIRONMENT_ART.ciudadela+")"}}>
    {map.flatMap((row,y)=>row.map((name,x)=>{
     const here=point.x===x&&point.y===y;
     const goal=destination?.x===x&&destination?.y===y;
     const toward=!moving&&near(point,{x,y})&&relayDistance({x,y})<relayDistance(point);
     const isRelay=name==="Relé";
     return <div key={name} data-gx4-route-suggestion={toward||undefined} data-gx4-relay-site={isRelay||undefined} className={"exploration-cell"+(here?" exploration-cell--here":"")+(goal?" exploration-cell--destination":"")}>
      <button type="button" className="exploration-waypoint" aria-label={name} aria-description={toward?"Este punto te acerca al relé.":undefined} aria-current={here?"location":undefined}
       disabled={moving||!near(point,{x,y})} onClick={()=>moveTo({x,y})}>{(toward||isRelay)&&<span className="gx4-nova-beacon" aria-hidden="true">{isRelay?"✦":"›"}</span>}{name}{goal&&<span className="exploration-destination-mark"> · destino</span>}</button>
     </div>;
    }))}
    <div className="exploration-avatar" role="img" aria-label={"Nova en "+place} data-walking={moving}
     style={{left:((visualPoint.x+.5)/3*100)+"%",top:((visualPoint.y+.30)/2*100)+"%",transitionDuration:(moving?NOVA_WALK_MS:0)+"ms"}}>
     <NovaAnimatedCompanion state={moving?"approach":"idle"} motion={{kind:moving?"walk":"idle",id:walk.sequence}} onDone={ignoreSpriteDone}/>
    </div>
   </div>
   <div className="exploration-controls">
    <div role="group" aria-label="Dirección" className="exploration-direction">
     {directions.map(d=><button key={d.key} type="button" aria-label={d.label} disabled={moving||!inside({x:point.x+d.dx,y:point.y+d.dy})}
      onClick={()=>move(d.dx,d.dy)}>{d.symbol}</button>)}
    </div>
    {moving&&<button type="button" className="button button--ghost" onClick={cancel}>Cancelar desplazamiento</button>}
    {atTarget&&!investigated&&<button type="button" className="button button--primary" onClick={investigate}>Investigar relé</button>}
    {investigated&&atTarget&&<button ref={openRelayRef} type="button" className="button button--primary" onClick={()=>onOpenNova({point,investigated})}>Abrir relé de Nova</button>}
   </div>
   <p className="exploration-status" role="status" aria-live="polite">
    {moving?"Nova va hacia "+destinationName+".":walk.phase==="CANCELLED"?"Nova sigue en "+place+". Puedes elegir otro camino.":investigated&&atTarget?
     "Nova ha encontrado el acceso al relé técnico.":"Nova está en "+place+(atTarget?". Ya puedes investigar.":".")}
   </p>
  </section>
  <p className="exploration-note">La Ciudadela conserva tu progreso en la aventura de Nova. Caminar o investigar aquí no cambia tu forma.</p>
 </div>;
}
