import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import type {Hero} from "@sylzei/content-schemas";
import {WORLD,curveTo,routeBetween,type PlaceId} from "../../content/torre/mapa.js";
import type {Point} from "../../content/torre/escenas.js";
import {Actor} from "../Actor.js";
import {asset} from "../asset.js";
import type {CastArt} from "../cast-art.js";
import {facingOf,type Facing} from "../walk-frame.js";
import "./world-map.css";

export interface WorldMapViewProps {
  hero:Hero;
  start:PlaceId;
  open:readonly PlaceId[];
  travel:readonly PlaceId[];
  onTravel:(place:PlaceId)=>void;
  /** Without it there is no way back to offer: the story goes on from here. */
  onBack?:()=>void;
  art?:CastArt;
}
const assetRoot=asset("/assets/environments/mapa");
const at=(point:Point)=>({left:`${point[0]}%`,top:`${point[1]}%`});
const pathD="M"+WORLD.places[WORLD.path[0]!.to].foot.join(" ")+WORLD.path.slice(1).map((_,i)=>{
  const [,bend,to]=curveTo(i+1);return ` Q${bend.join(" ")} ${to.join(" ")}`;
}).join("");

/** Map projection; route access and saving belong to the calling adventure. */
export function WorldMapView({hero,start,open,travel,onTravel,onBack,art}:WorldMapViewProps){
  const viewport=useRef<HTMLDivElement>(null),frame=useRef<number|null>(null);
  const currentRef=useRef(start),refocus=useRef(false);
  const live=useRef({open,travel,onTravel});live.current={open,travel,onTravel};
  const drag=useRef<{id:number;x:number;y:number;left:number;top:number}|null>(null);
  const [viewportSize,measure]=useState({width:390,height:500});
  const [near,setNear]=useState(true),[hint,setHint]=useState("");
  const [current,setCurrent]=useState(start),[position,setPosition]=useState<Point>(WORLD.places[start].stand);
  const [facing,setFacing]=useState<Facing>("izquierda"),[moving,setMoving]=useState(false);
  const reduced=()=>window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const compact=!near&&viewportSize.width<620;
  const ratio=WORLD.width/WORLD.height;
  const fit=Math.min(viewportSize.width,viewportSize.height*ratio);
  const sceneWidth=near?Math.max(viewportSize.width,viewportSize.height*ratio)*(viewportSize.width<viewportSize.height?WORLD.zoom.nearPortrait:WORLD.zoom.near):fit*WORLD.zoom.all;
  const sceneHeight=sceneWidth/ratio;
  useLayoutEffect(()=>{
    const target=viewport.current!;
    const update=()=>measure({width:target.clientWidth,height:target.clientHeight});
    update();const observer=new ResizeObserver(update);observer.observe(target);return()=>observer.disconnect();
  },[]);
  useLayoutEffect(()=>{
    const target=viewport.current!,here=WORLD.places[current].stand;
    // With one way to go, both ends of the walk come into view; if they do not fit, the destination does.
    const next=travel.length===1&&travel[0]!==current&&open.includes(travel[0]!)?WORLD.places[travel[0]!].label:undefined;
    const centre=(axis:0|1,scene:number,view:number,margin:number)=>{
      const a=scene*here[axis]/100;if(!next)return a-view/2;
      const b=scene*next[axis]/100,room=Math.max(0,view/2-margin);
      return Math.min(b+room,Math.max(b-room,(a+b)/2))-view/2;
    };
    target.scrollTo({left:near?centre(0,sceneWidth,target.clientWidth,110):0,top:near?centre(1,sceneHeight,target.clientHeight,150):0});
  },[near,sceneWidth,sceneHeight,current]);
  // The chosen button becomes the current place; keep the reader where they were.
  useLayoutEffect(()=>{
    if(!refocus.current)return;
    refocus.current=false;viewport.current!.querySelector<HTMLElement>('[aria-current="location"]')?.focus({preventScroll:true});
  },[current]);
  useEffect(()=>()=>{if(frame.current!==null)cancelAnimationFrame(frame.current);},[]);
  function move(to:PlaceId){
    const from=currentRef.current;
    if(frame.current!==null||to===from||!open.includes(to)||!travel.includes(to))return;
    const points=[WORLD.places[from].stand,...routeBetween(from,to),WORLD.places[to].stand];
    const hadFocus=!!(document.activeElement as HTMLElement|null)?.closest("[data-world-destination]");
    const done=()=>{
      frame.current=null;setMoving(false);
      const {open,travel,onTravel}=live.current;
      if(!open.includes(to)||!travel.includes(to)){setPosition(WORLD.places[from].stand);return;}
      // Only if nothing else took the focus while walking.
      const active=document.activeElement as HTMLElement|null;
      refocus.current=hadFocus&&(!active||active===document.body||!!active.closest("[data-world-destination]"));
      currentRef.current=to;setPosition(WORLD.places[to].stand);setCurrent(to);onTravel(to);
    };
    if(reduced()){done();return;}
    let started:number|undefined;
    const distance=points.slice(1).map((b,i)=>Math.hypot(b[0]-points[i]![0],b[1]-points[i]![1]));
    function walk(time:number){
      started??=time;let budget=(time-started)*.035;
      let i=0;while(i<distance.length&&budget>=distance[i]!){budget-=distance[i]!;i++;}
      if(i>=distance.length){done();return;}
      const a=points[i]!,b=points[i+1]!,t=budget/distance[i]!;
      setFacing(old=>facingOf(a,b,old));setPosition([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);
      frame.current=requestAnimationFrame(walk);
    }
    setHint("");setMoving(true);frame.current=requestAnimationFrame(walk);
  }
  function leave(){
    if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null;setMoving(false);setPosition(WORLD.places[current].stand);}
    onBack?.();
  }
  return <section className="world-map" aria-label="Mapa del mundo">
    <header className="world-map__controls">
      {onBack&&<button type="button" onClick={leave}>Volver a la aventura</button>}
      <button type="button" aria-pressed={!near} onClick={()=>setNear(!near)}>{near?"Ver todo":"Acercar"}</button>
      {hint&&<p role="status">{hint}</p>}
    </header>
    <div className="world-map__viewport" data-world-viewport data-world-zoom={near?"near":"all"} tabIndex={0} aria-label="Vista del mapa" ref={viewport}
      onPointerDown={event=>{
        if(event.pointerType!=="mouse"||event.button!==0||(event.target as HTMLElement).closest("button"))return;
        const el=event.currentTarget;drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,left:el.scrollLeft,top:el.scrollTop};el.setPointerCapture(event.pointerId);
      }} onPointerMove={event=>{
        const g=drag.current;if(!g||g.id!==event.pointerId)return;
        event.currentTarget.scrollTo({left:g.left+g.x-event.clientX,top:g.top+g.y-event.clientY});
      }} onLostPointerCapture={()=>{drag.current=null;}}>
      <div className="world-map__scene" style={{width:sceneWidth,height:sceneHeight}}>
        <img draggable={false} className="world-map__base" src={`${assetRoot}/mundo.webp`} alt=""/>
        <svg className="world-map__path" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path data-world-path d={pathD} vectorEffect="non-scaling-stroke"/></svg>
        {WORLD.path.map(({to})=>{
          const place=WORLD.places[to],shown=open.includes(to)||to===current,figure=place.figure;
          return <div className="world-map__place" key={to} data-world-place={to}>
            {shown&&figure&&<img draggable={false} src={`${assetRoot}/${to}.webp`} alt="" className="world-map__figure" style={{...at([figure.x,figure.y]),width:`${figure.w}%`,height:`${figure.h}%`}}/>}
            {!shown&&<span className="world-map__mist" aria-hidden="true" style={at(place.label)}/>}
            {compact&&shown?<span className="world-map__legend-pin" data-current={to===current||undefined} style={at(place.label)} aria-hidden="true"/>:null}
            {!compact&&(to===current?<span className="world-map__label world-map__current" style={at(place.label)} tabIndex={-1} aria-current="location">{place.name}</span>
              :shown&&travel.includes(to)?<button data-world-destination className="world-map__label" style={at(place.label)} type="button" disabled={moving} onClick={()=>move(to)}>{place.name}</button>
              :shown?<span className="world-map__label" style={at(place.label)}>{place.name}</span>:null)}
          </div>;
        })}
        {WORLD.unknown.map((place,i)=>compact?<span key={place.id} className="world-map__legend-marker" style={at([place.x,place.y])} aria-hidden="true">{i+1}</span>:<button key={place.id} type="button" className="world-map__unknown" style={at([place.x,place.y])} data-world-unknown
          aria-label={`Por descubrir, pista ${i+1}`} onClick={()=>setHint(place.hint)}>?</button>)}
        <div className="world-map__actor" data-world-moving={moving} style={{...at(position),height:`${WORLD.heroHeight}%`,width:`${WORLD.heroHeight*1.2/ratio}%`}}>
          <Actor who={hero} pose={moving?"anda":"quieto"} facing={facing} height={sceneHeight*WORLD.heroHeight/100} art={art}/>
        </div>
      </div>
      {compact&&<div className="world-map__legend">
        <div className="world-map__legend-places">{WORLD.path.map(({to})=>{
          const name=WORLD.places[to].name;
          if(to===current)return <span key={to} tabIndex={-1} aria-current="location">{name}</span>;
          if(!open.includes(to))return null;
          return travel.includes(to)?<button key={to} data-world-destination type="button" disabled={moving} onClick={()=>move(to)}>{name}</button>:<span key={to}>{name}</span>;
        })}</div>
        <p>Por descubrir</p>
        <div className="world-map__legend-hints">{WORLD.unknown.map((place,i)=><button key={place.id} type="button" data-world-unknown
          aria-label={`Por descubrir, pista ${i+1}`} onClick={()=>setHint(place.hint)}>{i+1}</button>)}</div>
      </div>}
    </div>
  </section>;
}
