import React from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {Icon} from "./icons.js";
import {BackLink,Heading} from "./parts.js";
import {HEROES,HERO_KEYS,STATUS_LABEL} from "./hero-data.js";
import {useMaxPracticeEntry} from "./use-max-practice-entry.js";
import {useWorldProgress,type Hero} from "./progress.js";

export function AdventuresScreen({slotId,onBack,onOpen,onReview,onReplay,onPracticeMax}:{slotId:SlotId;onBack:()=>void;onOpen:(hero:Hero)=>void;onReview:(hero:Hero)=>void;onReplay:(hero:Hero)=>void;onPracticeMax:()=>void}){
  const {progress,failed,retry}=useWorldProgress(slotId);
  const anotherMax=useMaxPracticeEntry(slotId,progress?.Max.status==="COMPLETED");
  return <div className="ux3 ux3-screen" data-ux3-screen="adventures" data-world-slot={slotId}>
    <div className="ux3-content stack">
      <BackLink onClick={onBack}>Mapa del Nexo</BackLink>
      <Heading title="Mis aventuras" subtitle="Aquí solo aparece tu progreso narrativo."/>
      {failed&&<div className="note" role="alert">No se ha podido leer el progreso de esta partida.{" "}
        <button type="button" className="secondary" onClick={retry}>Reintentar lectura</button></div>}
      <div className="catalog">
        {HERO_KEYS.map(h=>{const info=HEROES[h],p=progress?.[h];
          const completed=p?.status==="COMPLETED";
          const cover=<><img src={info.art} alt=""/><div className="eyebrow">{info.region}</div><h2>{info.story}</h2>
           <div className="row"><span className={"tag"+(completed?" adventure-seal":"")}>{completed&&<Icon name="check"/>}{p?STATUS_LABEL[p.status]:"Comprobando…"}</span><span className="muted">{p?p.done+" de "+p.total+" hitos":""}</span></div></>;
          return completed?<article key={h} className="gamecard replay-card" data-adventure-card={info.id}>
            {cover}<div className="replay-card-actions">
             <button type="button" className="primary" data-adventure-replay={info.id} onClick={()=>onReplay(h)}>Practicar de nuevo <Icon name="arrow"/></button>
             <button type="button" className="secondary" onClick={()=>onReview(h)}>Ver el cierre</button>
             {h==="Max"&&anotherMax&&<button type="button" className="secondary" data-adventure-other={info.id} onClick={onPracticeMax}>Probar otro reto</button>}
            </div>
          </article>:<button key={h} type="button" className="gamecard" data-adventure-card={info.id} onClick={()=>onOpen(h)}>
            {cover}<span>{p?.status==="NOT_STARTED"?"Comenzar":"Continuar"} con {h} <Icon name="arrow"/></span>
          </button>;})}
      </div>
    </div>
  </div>;
}
