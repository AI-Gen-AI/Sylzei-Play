import React from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {Icon} from "./icons.js";
import {EvolutionStrip,Heading,LinkCard} from "./parts.js";
import {HEROES,formLabel,heroSprite,nextObjective} from "./hero-data.js";
import {useWorldProgress,type Hero} from "./progress.js";

type Props={slotId:SlotId;hero:Hero;onStart:(hero:Hero)=>void;onRetos:()=>void;onMap:()=>void;onCollection:()=>void};

export function HomeScreen({slotId,hero,onStart,onRetos,onMap,onCollection}:Props){
  const {progress,failed,retry}=useWorldProgress(slotId);
  const info=HEROES[hero],p=progress?.[hero];
  const started=!!p&&p.status!=="NOT_STARTED";
  const pendingEvolution=hero==="Max"&&!!progress?.maxPending;
  const launch=pendingEvolution?"Retomar presentación de Max":p?.status==="COMPLETED"?"Ver el territorio":started?"Continuar aventura":"Comenzar aventura";
  return <div className="ux3 ux3-screen" data-world-slot={slotId} data-ux3-screen="home">
    <div className="ux3-content stack play-stage--hub">
      <Heading title="Tu próxima aventura" subtitle="El conocimiento transforma el camino de tus compañeros." id="hub-title"/>
      {failed&&<div className="note" role="alert">No se ha podido leer el progreso de esta partida.{" "}
        <button type="button" className="secondary" onClick={retry}>Reintentar lectura</button></div>}
      <div className="layout">
        <div className="stack">
          <section className={"v3-hero"+(hero==="Nova"?" nova":"")} aria-labelledby="home-hero-title" data-home-hero={info.id}>
            <div className="v3-ambient"/><div className="v3-glow"/>
            <div className="v3-copy">
              <span className="eyebrow">Sylzei Play · {info.spec}</span>
              <h2 id="home-hero-title">{hero}</h2>
              <span className="tag gold">{formLabel(hero,progress)}</span>
              <p>{info.story}</p>
              <p className="v3-extra-story">{started?"El Nexo responde a lo que has descubierto.":hero==="Max"?"Hay un misterio esperando en el Campo de los Ensayos.":"Hay una conexión interrumpida en la Ciudadela."}</p>
            </div>
            <img className="v3-sylzei" src={heroSprite(hero,progress)} alt={hero+" en forma "+(formLabel(hero,progress).split(" · ")[1]??"Explorador")}/>
            <div className="v3-hero-foot">
              <button type="button" className="primary wide" data-home-start={info.id} disabled={!progress||failed} onClick={()=>onStart(hero)}>{launch}<Icon name="arrow"/></button>
            </div>
          </section>
          <section className="card v3-quest" aria-label="Tu siguiente objetivo">
            <div className="row spread"><span className="eyebrow">Tu siguiente objetivo</span><Icon name="target"/></div>
            <p className="quest-current">{p?nextObjective(hero,p):"Comprobando tu partida…"}</p>
            {hero==="Max"
              ?<EvolutionStrip stage={progress?.maxStage??"NONE"} label={progress?.maxTier===2?"Camino de Aprendiz":"Camino hacia Aprendiz"}/>
              :<p className="muted">Nova guarda su aventura, pero todavía no acredita dominio ni evolución.</p>}
          </section>
        </div>
        <div className="v3-home-list">
          <h2>¿Qué te apetece hacer?</h2>
          <LinkCard icon="game" title="Retos para aprender" detail="Practica geometría, tecnología y más. Sin completar la aventura." onClick={onRetos}/>
          <LinkCard icon="map" title="Explorar el Nexo" detail="Visita territorios y descubre nuevas rutas." gold onClick={onMap}/>
          <section className="card pad stack">
            <div className="row spread"><h2>Mis Sylzei</h2><Icon name="paw"/></div>
            <p className="muted">Sus formas y capacidades evolucionan cuando demuestras lo aprendido.</p>
            <button type="button" className="secondary wide" onClick={onCollection}>Ver mis compañeros <Icon name="arrow"/></button>
          </section>
        </div>
      </div>
    </div>
  </div>;
}
