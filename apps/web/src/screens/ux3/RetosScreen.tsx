import React,{useState} from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {Icon} from "./icons.js";
import {BackLink,Heading} from "./parts.js";
import {LOCAL_PATHS} from "./cartography.js";
import {HEROES,HERO_KEYS,routeState} from "./hero-data.js";
import {useWorldProgress,type Hero} from "./progress.js";

type Props={slotId:SlotId;onTravel:(hero:Hero,destination:number,practice:boolean)=>void;onRepeatC03:()=>void};
const SUBJECTS=["Geometría","Tecnología"] as const;
const UPCOMING=["Matemáticas","Lengua","Historia","Naturaleza","Astronomía","Arte","Música","Otras especialidades"];

export function RetosScreen({slotId,onTravel,onRepeatC03}:Props){
  const {progress,failed,retry}=useWorldProgress(slotId);
  const [subject,setSubject]=useState<"all"|typeof SUBJECTS[number]>("all");
  const [open,setOpen]=useState<Hero|null>(null);
  if(open){
    const info=HEROES[open],path=LOCAL_PATHS[open],p=progress?.[open];
    const completed=p?.status==="COMPLETED",practice=completed&&open==="Max";
    return <div className="ux3 ux3-screen" data-ux3-screen="retos-levels" data-retos-hero={info.id}>
      <div className="ux3-content stack">
        <BackLink onClick={()=>setOpen(null)}>Todas las materias</BackLink>
        <Heading title={info.game+" con "+open} subtitle={info.subject+" · Elige un reto."}/>
        <section className="card pad stack">
          <p className="muted">Entras en el mismo reto que en tu aventura: tu avance y tu mérito se guardan una sola vez. No necesitas completar la historia para visitar el territorio.</p>
          {path.names.map((name,i)=>{
            const state=p?routeState(i,p):"locked",replay=i===0&&open==="Max"&&p?.c03Completed===true;
            const usable=replay||state==="ready"||(state==="done"&&practice);
            return <button key={name} type="button" className="level" data-reto={i} data-reto-hero={info.id} data-c03-repeat={replay||undefined} disabled={!usable||failed}
              onClick={()=>replay?onRepeatC03():onTravel(open,i,practice)}>
              <span className="num">{i+1}</span>
              <span className="label"><strong>{name}</strong>
                <span className="muted">{replay?"Superado · repetir como práctica":state==="done"?practice?"Superado · practicar":"Completado":state==="ready"?"Disponible · Viajar al reto "+(i+1):"Completa el reto anterior"}</span></span>
              <Icon name={state==="done"&&!practice&&!replay?"check":usable?"arrow":"lock"}/>
            </button>;
          })}
        </section>
      </div>
    </div>;
  }
  const cards=HERO_KEYS.filter(h=>subject==="all"||HEROES[h].subject===subject);
  return <div className="ux3 ux3-screen" data-ux3-screen="retos" data-world-slot={slotId}>
    <div className="ux3-content stack">
      <Heading title="Retos para aprender" subtitle="Busca por materia. No necesitas completar una aventura." id="retos-title"/>
      {failed&&<div className="note" role="alert">No se ha podido leer el progreso de esta partida.{" "}
        <button type="button" className="secondary" onClick={retry}>Reintentar lectura</button></div>}
      <label className="row"><span>Materia</span>
        <select aria-label="Materia" className="ux3-select" value={subject} onChange={e=>setSubject(e.target.value as typeof subject)}>
          <option value="all">Todas las materias</option>
          {SUBJECTS.map(s=><option key={s} value={s}>{s}</option>)}
        </select>
      </label>
      <div className="catalog">
        {cards.map(h=>{const info=HEROES[h],p=progress?.[h];
          return <button key={h} type="button" className="gamecard" data-retos-card={info.id} onClick={()=>setOpen(h)}>
            <img src={info.art} alt=""/>
            <div className="eyebrow">{info.subject}</div>
            <h2>{info.game}</h2>
            <p className="muted">{info.description}</p>
            <div className="row"><span>{LOCAL_PATHS[h].names.length} retos · con {h}{p?.status==="IN_PROGRESS"?" · en curso":p?.status==="COMPLETED"?" · completada":""}</span><Icon name="arrow"/></div>
          </button>;})}
      </div>
      {subject==="all"&&<>
        <h2>Próximas materias</h2>
        <div className="upcoming">{UPCOMING.map(t=><div className="future" key={t}><Icon name="book"/><strong>{t}</strong><span>En diseño</span></div>)}</div>
      </>}
    </div>
  </div>;
}
