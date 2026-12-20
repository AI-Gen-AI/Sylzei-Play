import React from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {Icon} from "./icons.js";
import {BackLink,Heading} from "./parts.js";
import {HEROES,HERO_KEYS,STATUS_LABEL} from "./hero-data.js";
import {useWorldProgress,type Hero} from "./progress.js";

export function AdventuresScreen({slotId,onBack,onOpen}:{slotId:SlotId;onBack:()=>void;onOpen:(hero:Hero)=>void}){
  const {progress,failed,retry}=useWorldProgress(slotId);
  return <div className="ux3 ux3-screen" data-ux3-screen="adventures" data-world-slot={slotId}>
    <div className="ux3-content stack">
      <BackLink onClick={onBack}>Mapa del Nexo</BackLink>
      <Heading title="Mis aventuras" subtitle="Aquí solo aparece tu progreso narrativo."/>
      {failed&&<div className="note" role="alert">No se ha podido leer el progreso de esta partida.{" "}
        <button type="button" className="secondary" onClick={retry}>Reintentar lectura</button></div>}
      <div className="catalog">
        {HERO_KEYS.map(h=>{const info=HEROES[h],p=progress?.[h];
          return <button key={h} type="button" className="gamecard" data-adventure-card={info.id} onClick={()=>onOpen(h)}>
            <img src={info.art} alt=""/>
            <div className="eyebrow">{info.region}</div>
            <h2>{info.story}</h2>
            <div className="row"><span className="tag">{p?STATUS_LABEL[p.status]:"Comprobando…"}</span><span className="muted">{p?p.done+" de "+p.total+" hitos":""}</span></div>
            <span>{p?.status==="NOT_STARTED"?"Comenzar":"Continuar"} con {h} <Icon name="arrow"/></span>
          </button>;})}
      </div>
    </div>
  </div>;
}
