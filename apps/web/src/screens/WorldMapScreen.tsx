import React,{useEffect,useState} from "react";
import {liveQuery} from "dexie";
import {NarrativeProgressStateSchema,CharacterProgressStateSchema,PendingPresentationSchema,type SlotId} from "@sylzei/content-schemas";
import {db} from "../storage/db.js";
import {ENVIRONMENT_ART} from "../content/media.js";
import {SCENE_COMPANIONS,maxSceneBody} from "../mechanics/SceneCompanion.js";
import "./world-map.css";

const destinations={
 max:{region:"Llanuras de la Práctica",short:"Max",title:"El Núcleo Latente de Simetría",description:"Acompaña a Max al Campo de los Ensayos y restaura el equilibrio del núcleo.",art:ENVIRONMENT_ART.campoEnsayos,body:SCENE_COMPANIONS.maxExplorer,adventure:"adv.max.symmetry_core",x:24,y:78},
 nova:{region:"Ciudadela Central",short:"Nova",title:"El relé de la Ciudadela",description:"Investiga con Nova las conexiones de energía y recupera la luz de la Ciudadela.",art:ENVIRONMENT_ART.ciudadela,body:SCENE_COMPANIONS.novaExplorer,adventure:"adv.nova.ciudadela_relay",x:52,y:45},
} as const;
type Destination=keyof typeof destinations;
const keys=["max","nova"] as const;
type Status="DISPONIBLE"|"EN_CURSO"|"COMPLETADA";
type Progress=Record<Destination,Status>&{maxPending:boolean;maxTier:number};
const statusLabel:Record<Status,string>={DISPONIBLE:"Disponible",EN_CURSO:"En curso",COMPLETADA:"Completada"};
async function loadProgress(slotId:SlotId):Promise<Progress>{
 return db.transaction("r",[db.saveSlots,db.narrativeProgress,db.pendingPresentations,db.characterProgress],async()=>{
  if(!await db.saveSlots.get(slotId))throw Error("La partida ya no está disponible");
  const read=async(id:Destination):Promise<Status>=>{
   const raw=await db.narrativeProgress.get([slotId,destinations[id].adventure]);
   if(!raw)return "DISPONIBLE";
   const saved=NarrativeProgressStateSchema.parse(raw);
   return saved.status==="COMPLETED"?"COMPLETADA":saved.status==="IN_PROGRESS"?"EN_CURSO":"DISPONIBLE";
  };
  const max=await read("max"),nova=await read("nova");
  const pending=(await db.pendingPresentations.where("[slotId+status]").equals([slotId,"PENDING"]).filter(p=>p.characterId==="char.max").sortBy("createdAtIso")).map(p=>PendingPresentationSchema.parse(p));
  const raw=await db.characterProgress.get([slotId,"char.max"]);
  const tier=raw?CharacterProgressStateSchema.parse(raw).currentFormTier:1;
  return {max,nova,maxPending:pending.length>0,maxTier:pending[0]?.fromFormTier??tier};
 });
}
export function WorldMapScreen({slotId,onOpen,onCollection,onExplore}:{slotId:SlotId;onOpen:(id:Destination)=>void;onCollection:()=>void;onExplore:()=>void}){
 const [chosen,setChosen]=useState<Destination>("nova");
 const [progress,setProgress]=useState<Progress|null>(null);
 const [failed,setFailed]=useState(false);
 const [retry,setRetry]=useState(0);
 const [artFailed,setArtFailed]=useState(false);
 useEffect(()=>{
  setProgress(null);setFailed(false);
  const subscription=liveQuery(()=>loadProgress(slotId)).subscribe({next:p=>{setProgress(p);setFailed(false);},error:()=>{setProgress(null);setFailed(true);}});
  return()=>subscription.unsubscribe();
 },[slotId,retry]);
 const d=destinations[chosen],status=progress?.[chosen];
 const body=(id:Destination)=>id==="max"?maxSceneBody(progress?.maxTier??1):destinations.nova.body;
 const launch=chosen==="max"&&progress?.maxPending?"Retomar presentación de Max":status==="COMPLETADA"?"Ver aventura completada":status==="EN_CURSO"?"Retomar aventura":"Comenzar aventura";
 return <section className="play-stage--hub world-screen" aria-labelledby="hub-title" data-world-slot={slotId}>
  <header className="world-header">
   <div><h1 id="hub-title" className="play-heading">¿Adónde vamos?</h1><p>Elige una región y vive una aventura con Max o Nova.</p></div>
  </header>
  {failed&&<div className="feedback" role="alert">No se ha podido leer el progreso de esta partida. <button type="button" className="button button--ghost" onClick={()=>setRetry(n=>n+1)}>Reintentar lectura</button></div>}
  <div className="world-layout">
   <div className="world-map-column">
    <div className="world-map" aria-label="Mapa del Mundo de Sylzei" data-world-map="">
     {!artFailed?<img src={ENVIRONMENT_ART.nexo} alt="Panorámica del mundo de Sylzei" className="world-panorama" onError={()=>setArtFailed(true)}/>:<p className="world-map-error" role="status">Mapa no disponible. Elige una región debajo.</p>}
     {keys.map(id=>{const target=destinations[id];return <button key={id} type="button" className="world-pin" data-world-pin={id} aria-label={target.region+" · "+target.short} aria-pressed={chosen===id} style={{left:target.x+"%",top:target.y+"%"}} onClick={()=>setChosen(id)}>
      <img src={body(id)} alt=""/><span>{target.short}</span>
     </button>;})}
    </div>
    <div className="world-regions" aria-label="Regiones disponibles">
     {keys.map(id=><button key={id} type="button" className="world-region" data-world-alternative={id} data-world-status={progress?.[id]??(failed?"ERROR":"LOADING")} aria-pressed={chosen===id} onClick={()=>setChosen(id)}>
      <strong>{destinations[id].region} · {destinations[id].short}</strong>
      <span>{progress?statusLabel[progress[id]]:failed?"No disponible para lectura":"Comprobando…"}</span>
     </button>)}
    </div>
    <p className="world-discovery">Otros territorios: por descubrir.</p>
   </div>
   <article className="world-detail" data-world-region={chosen} aria-labelledby="world-region-title">
    <div className="world-detail-art" style={{backgroundImage:"linear-gradient(180deg,#07152118,#071521a0),url("+d.art+")"}}>
     <img src={body(chosen)} alt={d.short+" · personaje provisional"}/>
    </div>
    <div className="world-detail-copy">
     <p className="eyebrow">{d.region}</p>
     <h2 id="world-region-title">{d.title}</h2><p>{d.description}</p>
     <p className="world-status" role="status" data-world-detail-status={status??(failed?"ERROR":"LOADING")}>{status?statusLabel[status]:failed?"Progreso no disponible":"Comprobando tu partida…"}</p>
     <button type="button" className="button button--primary" data-world-launch={chosen} disabled={!progress||failed} onClick={()=>{if(progress&&!failed)onOpen(chosen);}}>{launch}</button>
    </div>
   </article>
  </div>
  <nav className="world-secondary" aria-label="Más opciones del mundo">
   <button type="button" className="button button--ghost" onClick={onCollection}>Mis Sylzei · Formas y colección</button>
   <button type="button" className="button button--ghost" onClick={onExplore}>Explorar con Max o Nova</button>
  </nav>
 </section>;
}
