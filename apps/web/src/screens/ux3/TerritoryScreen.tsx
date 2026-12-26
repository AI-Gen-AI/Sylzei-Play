import {GameDetails} from "../../components/GamePanel.js";
import React,{useCallback,useEffect,useMemo,useRef,useState} from "react";
import type {SlotId} from "@sylzei/content-schemas";
import {Icon} from "./icons.js";
import {BackLink,Heading} from "./parts.js";
import {LOCAL_PATHS,localArt} from "./cartography.js";
import {HEROES,heroSprite,routeState} from "./hero-data.js";
import {useWorldProgress,type Hero} from "./progress.js";

export type Origin="home"|"games"|"map"|"collection"|"adventures";
type Phase="IDLE"|"TRAVELLING"|"ARRIVED"|"CANCELLED";
type Props={slotId:SlotId;hero:Hero;position:number;origin:Origin;autoTravel:{destination:number;practice:boolean}|null;
  onPosition:(index:number)=>void;onBack:()=>void;onArrive:(hero:Hero,destination:number,practice:boolean)=>void;onReplay:(hero:Hero,index?:number)=>void};

const BACK_LABEL:Record<Origin,string>={home:"Volver a Inicio",games:"Volver a Retos",map:"Volver al mapa del Nexo",collection:"Volver a Mis Sylzei",adventures:"Volver a Mis aventuras"};
const MIN_MS=500,MAX_MS=2100,MS_PER_UNIT=3;
const prefersReducedMotion=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const at=(a:number[][],i:number):[number,number]=>[a[i]![0]!,a[i]![1]!];

export function TerritoryScreen({slotId,hero,position,origin,autoTravel,onPosition,onBack,onArrive,onReplay}:Props){
  const {progress,failed,retry}=useWorldProgress(slotId);
  const info=HEROES[hero],path=LOCAL_PATHS[hero],p=progress?.[hero];
  const [phase,setPhase]=useState<Phase>("IDLE");
  const [travelling,setTravelling]=useState(false);
  const [zoom,setZoom]=useState(1);
  const svgRef=useRef<SVGSVGElement>(null);
  const frame=useRef(0);
  const auto=useRef(autoTravel);
  const sprite=heroSprite(hero,progress);
  const completed=p?.status==="COMPLETED";
  const pendingEvolution=hero==="Max"&&!!progress?.maxPending;
  const done=p?.done??0,next=p?.next??0,total=path.names.length;
  const art=useMemo(()=>localArt(hero,done,next),[hero,done,next]);
  const [startX,startY]=at(path.points,position+1<path.points.length?position+1:0);

  const stop=useCallback(()=>{cancelAnimationFrame(frame.current);frame.current=0;},[]);
  useEffect(()=>stop,[stop]);
  const place=useCallback((index:number)=>{
    const traveler=svgRef.current?.querySelector("#traveler");
    const [x,y]=at(path.points,index+1);
    traveler?.setAttribute("transform","translate("+x+" "+y+")");
  },[path]);

  const travelTo=useCallback((to:number,practice=false)=>{
    if(!p||travelling||failed)return;
    const arrive=()=>{stop();setTravelling(false);onPosition(to);setPhase("ARRIVED");onArrive(hero,to,practice);};
    const svg=svgRef.current,traveler=svg?.querySelector("#traveler");
    const step=to>position?1:-1,parts:{el:SVGPathElement;length:number;reverse:boolean}[]=[];
    if(svg&&to!==position){
      for(let j=position;j!==to;j+=step){
        const el=svg.querySelector<SVGPathElement>("#route-"+(step===1?j+1:j));
        if(el&&typeof el.getTotalLength==="function")parts.push({el,length:el.getTotalLength(),reverse:step===-1});
      }
    }
    // Arrival is decided by this finite timer, never by image or sprite loading.
    if(prefersReducedMotion()||!traveler||!parts.length){arrive();return;}
    setTravelling(true);setPhase("TRAVELLING");
    const total=parts.reduce((sum,part)=>sum+part.length,0);
    const duration=Math.min(MAX_MS,Math.max(MIN_MS,total*MS_PER_UNIT)),started=performance.now();
    const tick=(now:number)=>{
      let distance=Math.min(1,(now-started)/duration)*total,part=parts[parts.length-1]!;
      for(const candidate of parts){part=candidate;if(distance<=candidate.length)break;distance-=candidate.length;}
      const point=part.el.getPointAtLength(part.reverse?Math.max(0,part.length-distance):Math.min(part.length,distance));
      traveler.setAttribute("transform","translate("+point.x+" "+point.y+")");
      if(now-started>=duration)arrive();else frame.current=requestAnimationFrame(tick);
    };
    frame.current=requestAnimationFrame(tick);
  },[p,travelling,failed,position,hero,stop,onPosition,onArrive]);

  function cancel(){
    if(!travelling)return;
    stop();setTravelling(false);setPhase("CANCELLED");place(position);
  }
  // Entering from Retos goes straight to the chosen destination once the saved state is known.
  useEffect(()=>{
    if(auto.current===null||!p||failed)return;
    const frameId=requestAnimationFrame(()=>{
      const to=auto.current;
      if(to===null)return;
      auto.current=null;travelTo(Math.min(to.destination,total-1),to.practice);
    });
    return()=>cancelAnimationFrame(frameId);
  },[p,failed,total,travelTo]);

  const status=travelling?hero+" está recorriendo el camino…":phase==="CANCELLED"?hero+" sigue en su última posición confirmada.":phase==="ARRIVED"?hero+" ha llegado.":hero+" · ruta disponible";
  const canPractice=!failed&&!travelling;
  const launchTarget=completed?total-1:next;
  const launchLabel=pendingEvolution?"Retomar presentación de Max":completed?"Ver aventura completada":"Viajar al reto "+(next+1);
  const doneText=done+" de "+total+" hitos";
  const stateOf=(i:number)=>p?routeState(i,p):"locked";
  return <div className="ux3 ux3-screen" data-ux3-screen="territory" data-territory={info.id} data-travel-state={phase} data-world-slot={slotId}
    onKeyDown={e=>{if(e.key==="Escape"&&travelling){e.preventDefault();cancel();}}}>
    <div className="ux3-content stack">
      <BackLink onClick={onBack}>{BACK_LABEL[origin]}</BackLink>
      <Heading title={info.area} subtitle={info.story} id="territory-title"/>
      {failed&&<div className="note" role="alert">No se ha podido leer el progreso de esta partida.{" "}
        <button type="button" className="secondary" onClick={retry}>Reintentar lectura</button></div>}
      <section className="v3-stage-frame" aria-labelledby="territory-title">
        <div className="v3-stage-top">
          <div className="v3-identity"><img src={sprite} alt=""/><div className="stack"><strong>{hero} · {info.spec}</strong><span className="muted">Tu aventura en {info.area}</span></div></div>
          <div className="v3-mission-progress"><Icon name="spark"/> <span>{done} / {total}</span></div>
        </div>
        <div className="v3-mission-dock">
          <div className="stack">
            <div className="row"><span className="eyebrow">Próximo destino</span><span className="tag">{doneText}</span></div>
            <h3>{completed?"¡Has completado el recorrido!":path.names[next]}</h3>
            <p className="muted">{completed?hero==="Max"?"Puedes practicar cada reto de este territorio sin repetir el mérito.":"La aventura de Nova está guardada.":"Observa el camino. "+hero+" se desplazará hasta el siguiente reto."}</p>
            <div id="routeStatus" role="status" className="route-status">{status}</div>
          </div>
          {completed&&<button type="button" className="primary wide" disabled={!canPractice} onClick={()=>onReplay(hero)}>Volver a jugar</button>}
          <button type="button" className={completed?"secondary wide":"primary wide"} data-world-launch={info.id} data-v3-travel={next} disabled={!p||failed||travelling}
            onClick={()=>travelTo(launchTarget)}>{launchLabel}<Icon name="arrow"/></button>
        </div>
        <div className="v3-stage-play">
          <div className="carto-scroll" tabIndex={0} aria-label="Mapa desplazable del territorio">
            <div className="carto-stage" style={{"--map-zoom":zoom,"--map-ratio":800/550,aspectRatio:"800/550"} as React.CSSProperties}>
              <svg ref={svgRef} className="carto-svg" viewBox="0 0 800 550" aria-hidden="true">
                <g dangerouslySetInnerHTML={{__html:art}}/>
                <g id="traveler" transform={"translate("+startX+" "+startY+")"}>
                  <ellipse cy="2" rx="21" ry="8" fill="#0e1a2e" opacity=".75"/>
                  <image href={sprite} x="-31" y="-63" width="62" height="65" preserveAspectRatio="xMidYMax meet"/>
                </g>
              </svg>
              {path.names.map((name,i)=>{
                const [x,y]=at(path.points,i+1),state=stateOf(i),usable=state==="ready"||(state==="done"&&canPractice);
                return <button key={name} type="button" className={"local-node "+state} data-node={i} data-world-destination={i}
                  style={{left:(100*x/800)+"%",top:(100*y/550)+"%"}} disabled={!usable||travelling||failed}
                  aria-label={name+", "+(state==="done"?canPractice?"completado, practicar":"completado":state==="ready"?"disponible":"por desbloquear")}
                  onClick={()=>state==="done"?onReplay(hero,i):travelTo(i)}>{state==="done"?"✓":state==="locked"?<Icon name="lock"/>:String(i+1)}</button>;
              })}
            </div>
          </div>
        </div>
        <div className="v3-stage-footer">
          <span className="muted">Toca un destino iluminado o usa «Viajar».</span>
          <div className="zoom-tools">
            <button type="button" className="iconbtn" aria-label="Alejar territorio" onClick={()=>setZoom(z=>Math.max(1,z-.4))}>−</button>
            <button type="button" className="iconbtn" aria-label="Acercar territorio" onClick={()=>setZoom(z=>Math.min(2.2,z+.4))}>+</button>
            <button type="button" className="iconbtn" aria-label="Ver territorio completo" onClick={()=>setZoom(1)}>↔</button>
          </div>
        </div>
      </section>
      {travelling&&<button type="button" className="secondary wide" data-v2-cancel onClick={cancel}>Detener recorrido</button>}
      <GameDetails className="v3-route-list" label="Lista accesible de destinos" closeLabel="Cerrar lista de destinos">
        <div className="stack">{path.names.map((name,i)=>{
          const state=stateOf(i),usable=state==="ready"||(state==="done"&&canPractice);
          return <button key={name} type="button" className="level" data-route-item={i} disabled={!usable||travelling||failed} onClick={()=>state==="done"?onReplay(hero,i):travelTo(i)}>
            <span className="num">{i+1}</span>
            <span className="label"><strong>{name}</strong><span className="muted">{state==="done"?canPractice?"Superado · practicar":"Completado":state==="ready"?"Disponible":"Por desbloquear"}</span></span>
            <Icon name={state==="done"?"check":state==="ready"?"arrow":"lock"}/>
          </button>;})}
        </div>
      </GameDetails>
      <div className="muted">Elige un destino para comenzar a jugar. Los retos siguientes se abren al completar el anterior.</div>
    </div>
  </div>;
}
