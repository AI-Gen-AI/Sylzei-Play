import {GameDetails} from "../../components/GamePanel.js";
import React,{useState} from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {Icon} from "./icons.js";
import {Heading,LinkCard} from "./parts.js";
import {worldArt,worldRegions} from "./cartography.js";
import {HEROES,HERO_KEYS,WORLD_STATUS,STATUS_LABEL,heroSprite} from "./hero-data.js";
import {useWorldProgress,type Hero} from "./progress.js";
import {ENVIRONMENT_ART} from "../../content/media.js";

type Props={slotId:SlotId;onOpen:(hero:Hero)=>void;onAdventures:()=>void;onExplore:()=>void;onBiblioteca:()=>void};
const WORLD_ART=worldArt();
const PIN_LABEL:Record<string,string>={Max:"Llanuras",Nova:"Ciudadela"};

export function MapScreen({slotId,onOpen,onAdventures,onExplore,onBiblioteca}:Props){
  const {progress,failed,retry}=useWorldProgress(slotId);
  const [zoom,setZoom]=useState(1);
  const [panoramaFailed,setPanoramaFailed]=useState(false);
  return <div className="ux3 ux3-screen" data-ux3-screen="map" data-world-slot={slotId}>
    <div className="ux3-content stack play-stage--hub">
      <Heading title="El Nexo del Saber" subtitle="Cada región guarda una aventura. Explora las rutas que ya conoces." id="hub-title"/>
      {failed&&<div className="note" role="alert">No se ha podido leer el progreso de esta partida.{" "}
        <button type="button" className="secondary" onClick={retry}>Reintentar lectura</button></div>}
      <div className="v3-map-wrap" data-world-map="">
        <section className="v3-world-intro">
          <div className="v3-map-header"><div className="crest"><Icon name="map"/></div><div className="label"><strong>Mapa de los territorios</strong><span>Exploración · acceso desde el Nexo</span></div></div>
          <div className="zoom-tools">
            <button type="button" className="iconbtn" aria-label="Alejar mapa" onClick={()=>setZoom(z=>Math.max(1,z-.4))}>−</button>
            <button type="button" className="iconbtn" aria-label="Acercar mapa" onClick={()=>setZoom(z=>Math.min(2.2,z+.4))}>+</button>
            <button type="button" className="iconbtn fit" aria-label="Ver mapa completo" onClick={()=>setZoom(1)}>↔</button>
          </div>
        </section>
        <div className="v3-map-art">
          <div className="carto-scroll" tabIndex={0} aria-label="Mapa desplazable">
            <div className="carto-stage" style={{"--map-zoom":zoom,"--map-ratio":900/640,aspectRatio:"900/640"} as React.CSSProperties}>
              <svg className="carto-svg" viewBox="0 0 900 640" aria-hidden="true" dangerouslySetInnerHTML={{__html:WORLD_ART}}/>
              {worldRegions.map(r=>{
                const style={left:(100*r.x/900)+"%",top:(100*r.y/640)+"%"};
                if(r.hero)return <button key={r.id} type="button" className="world-node open" style={style} data-world-pin={HEROES[r.hero].id}
                  aria-label={r.name+", entrar"} onClick={()=>onOpen(r.hero!)}>
                  <img src={heroSprite(r.hero,progress)} alt=""/><span>{PIN_LABEL[r.hero]}</span></button>;
                return <button key={r.id} type="button" className={"world-node "+r.state} style={style} disabled
                  aria-label={r.name+(r.state==="hidden"?", por descubrir":", aún no disponible")}>
                  {r.state==="hidden"?"?":<Icon name="lock"/>}</button>;
              })}
            </div>
          </div>
        </div>
        <div className="v3-legend">
          <div className="map-legend"><span><i className="legend-dot open"/>Disponible</span><span><i className="legend-dot locked"/>Por desbloquear</span><span><i className="legend-dot hidden"/>Por descubrir</span></div>
          <span className="muted">Selecciona una región iluminada.</span>
        </div>
      </div>
      <div className="layout">
        <div className="stack">
          <h2>Explorar</h2>
          {HERO_KEYS.map(h=>{const info=HEROES[h],status=progress?.[h].status;
            return <button key={h} type="button" className="linkcard" data-world-alternative={info.id}
              data-world-status={status?WORLD_STATUS[status]:failed?"ERROR":"LOADING"} onClick={()=>onOpen(h)}>
              <img className="map-thumb" src={heroSprite(h,progress)} alt=""/>
              <span className="label"><strong>{info.region}</strong>
                <span className="muted">{h==="Max"?"Simetría con Max":"Conexiones con Nova"} · {status?STATUS_LABEL[status]:failed?"No disponible para lectura":"Comprobando…"}</span></span>
              <Icon name="arrow"/>
            </button>;})}
        </div>
        <div className="stack">
          <LinkCard icon="book" title="Biblioteca" detail="El cuento de las seis páginas · Órdenes y caminos." onClick={onBiblioteca} data-world-place="biblioteca"/>
          <LinkCard icon="book" title="Mis aventuras" detail="Consulta las misiones iniciadas y completadas." gold onClick={onAdventures}/>
          <GameDetails className="v3-route-list" label="Ver ilustración del mundo" closeLabel="Cerrar ilustración">
          <div className="v3-panorama">{panoramaFailed
            ?<p className="muted" role="status">Ilustración no disponible. Elige una región arriba.</p>
            :<img className="scene-art" src={ENVIRONMENT_ART.nexo} alt="Panorámica maestra del Nexo; imagen de ambientación" onError={()=>setPanoramaFailed(true)}/>}</div></GameDetails>
          <button type="button" className="secondary wide" data-world-explore="" onClick={onExplore}>Explorar con Max o Nova <Icon name="arrow"/></button>
          <p className="muted">Cartografía jugable provisional. Las posiciones no fijan la geografía canónica.</p>
        </div>
      </div>
    </div>
  </div>;
}
