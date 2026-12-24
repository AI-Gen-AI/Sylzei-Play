import React,{useCallback,useEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {ENVIRONMENT_ART} from '../content/media.js';
import {MaxExplorationActor} from './MaxExplorationActor.js';
import {advanceExploration,CAMPO_NUCLEO,initialExploration,objectInRange,renderDepths,SCENE_SIZE,WAYPOINTS} from './max-exploration-session.js';
import type {ExplorationIntent,Point} from './max-exploration-session.js';

const geometry=CAMPO_NUCLEO;
const core=geometry.interactables[0]!;
const directions=[
 {name:'Arriba',symbol:'↑',key:'ArrowUp',letter:'w',x:0,y:-1},
 {name:'Izquierda',symbol:'←',key:'ArrowLeft',letter:'a',x:-1,y:0},
 {name:'Derecha',symbol:'→',key:'ArrowRight',letter:'d',x:1,y:0},
 {name:'Abajo',symbol:'↓',key:'ArrowDown',letter:'s',x:0,y:1},
] as const;
const direction=(key:string)=>directions.find(d=>d.letter===key||d.key===key);
const positionStyle=(p:Point):CSSProperties=>({left:`${100*p.x/SCENE_SIZE.width}%`,top:`${100*p.y/SCENE_SIZE.height}%`});
const nearest=(p:Point)=>WAYPOINTS.find(w=>Math.hypot(w.position.x-p.x,w.position.y-p.y)<16)?.label;

export function MaxExplorationScene({art,evolved,earned,onOpenMax}:{art:string;evolved:boolean;earned:boolean;onOpenMax:()=>void}) {
 const [state,setState]=useState(()=>initialExploration(geometry));
 const confirmed=useRef(state);
 const held=useRef(new Set<string>());
 const frame=useRef<number|null>(null);
 const last=useRef<number|null>(null);
 const [amulet,setAmulet]=useState(false);
 const map=useRef<HTMLDivElement>(null);
 const update=useCallback((intent:ExplorationIntent|null,dt=0)=>{
  const next=advanceExploration(geometry,confirmed.current,intent,dt);
  if(next!==confirmed.current){confirmed.current=next;setState(next);}
  return next;
 },[]);
 const stopFrame=useCallback(()=>{
  held.current.clear();
  if(frame.current!==null)cancelAnimationFrame(frame.current);
  frame.current=null;
  last.current=null;
 },[]);
 const cancel=useCallback(()=>{stopFrame();update({type:'cancel'});},[stopFrame,update]);
 const tick=useCallback(function tick(now:number){
  frame.current=null;
  const dt=last.current===null?16:now-last.current;
  last.current=now;
  let x=0,y=0;
  for(const key of held.current){const d=direction(key);if(d){x+=d.x;y+=d.y;}}
  const vector={x:Math.sign(x),y:Math.sign(y)};
  const next=held.current.size
   ?vector.x||vector.y?update({type:'moveVector',vector},dt):update({type:'cancel'})
   :update(null,dt);
  if(held.current.size||next.destination)frame.current=requestAnimationFrame(tick);
  else last.current=null;
 },[update]);
 const runFrame=()=>{if(frame.current===null)frame.current=requestAnimationFrame(tick);};
 useEffect(()=>{
  function visibility(){if(document.visibilityState!=='visible')cancel();}
  window.addEventListener('blur',cancel);
  window.addEventListener('pagehide',cancel);
  document.addEventListener('visibilitychange',visibility);
  return()=>{
   stopFrame();
   window.removeEventListener('blur',cancel);
   window.removeEventListener('pagehide',cancel);
   document.removeEventListener('visibilitychange',visibility);
  };
 },[cancel,stopFrame]);
 const moving=state.phase==='moving';
 const active=state.coreLit;
 const canInteract=objectInRange(geometry,state,core.id);
 const place=nearest(state.engine.position);
 const canUseAmulet=earned&&!moving&&place==='Mirador';
 const depths=renderDepths(geometry,state);
 const msg=state.result==='blocked'?'No se puede pasar por ahí. Rodea la roca o elige otro punto.':
  state.result==='outOfRange'?'Acércate al núcleo para activarlo.':active?'Núcleo iluminado. El cambio solo dura en esta exploración.':
  state.result==='deactivated'?'Núcleo apagado.':moving?'Max se está desplazando.':canInteract?'Max está junto al núcleo. Puedes activarlo.':place?`Max está en ${place}.`:'Max puede seguir explorando.';
 function go(p:Point){
  stopFrame();
  if(update({type:'moveTo',position:p}).destination)runFrame();
 }
 function tapStep(d:Point){
  const p=confirmed.current.engine.position;
  go({x:p.x+d.x*24,y:p.y+d.y*24});
 }
 return <section className="exploration-scene" aria-label="Campo de los Ensayos" tabIndex={0}
  data-exploration-travel={state.phase} data-exploration-position={`${state.engine.position.x.toFixed(3)},${state.engine.position.y.toFixed(3)}`}
  data-exploration-revision={state.engine.revision}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))cancel();}}
  onKeyUp={e=>{
   const d=direction(e.key.length===1?e.key.toLowerCase():e.key);
   if(d&&held.current.delete(e.key.length===1?e.key.toLowerCase():e.key)&&!held.current.size)cancel();
  }}
  onKeyDown={e=>{
   if(e.key==='Escape'){cancel();return;}
   if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey||e.target instanceof HTMLInputElement||e.target instanceof HTMLTextAreaElement)return;
   const d=direction(e.key.length===1?e.key.toLowerCase():e.key);
   if(!d)return;
   e.preventDefault();
   if(e.repeat)return;
   // Key intent supersedes tap, even at the edge before the first frame.
   if(!held.current.size){cancel();update({type:'moveVector',vector:d},16);}
   held.current.add(e.key.length===1?e.key.toLowerCase():e.key);
   runFrame();
  }}>
  <p className="exploration-note">Toca el terreno o un destino, usa las flechas en pantalla o muévete con las teclas WASD o las flechas.</p>
  <div ref={map} className="exploration-map exploration-map--p1" onPointerCancel={cancel}
   style={{backgroundImage:`linear-gradient(0deg,#091323bb,#09132333),url(${ENVIRONMENT_ART.campoEnsayos})`}}
   onClick={e=>{
    if(e.target!==e.currentTarget||!map.current)return;
    const rect=map.current.getBoundingClientRect();
    const {clientLeft,clientTop,clientWidth,clientHeight}=map.current;
    go({x:(e.clientX-rect.left-clientLeft)*SCENE_SIZE.width/clientWidth,y:(e.clientY-rect.top-clientTop)*SCENE_SIZE.height/clientHeight});
   }}>
   {geometry.obstacles.map(obstacle=>{
    const xs=obstacle.polygon.map(p=>p.x),ys=obstacle.polygon.map(p=>p.y);
    const x=Math.min(...xs),y=Math.min(...ys);
    return <span key={obstacle.id} className="p1-rock" aria-hidden="true" style={{...positionStyle({x,y}),zIndex:depths.get(obstacle.id),
     width:`${(Math.max(...xs)-x)/SCENE_SIZE.width*100}%`,height:`${(Math.max(...ys)-y)/SCENE_SIZE.height*100}%`}}><span>Roca</span></span>;
   })}
   {WAYPOINTS.map(w=><button key={w.label} type="button" className="exploration-waypoint p1-waypoint" aria-label={w.label}
    aria-current={place===w.label?'location':undefined} style={positionStyle({x:w.position.x,y:w.position.y+16})}
    onClick={()=>go(w.position)}>{w.label}</button>)}
   <span className="p1-core" data-core-active={active} aria-hidden="true" style={{...positionStyle(core.position),zIndex:depths.get(core.id)}}><span/></span>
   {canUseAmulet&&amulet&&<span aria-hidden="true" data-amulet-active="true" className="p1-amulet" style={positionStyle({x:50,y:46})}/>}
   <div className="p1-actor" role="img" aria-label={place?`Max en ${place}`:"Max en el Campo de los Ensayos"} style={{...positionStyle(state.engine.position),zIndex:depths.get("actor")}}>
    <MaxExplorationActor key={state.phase==='interacting'?state.engine.revision:'locomotion'} art={art} evolved={evolved} facing={state.engine.facing} phase={state.phase} />
   </div>
  </div>
  <div className="exploration-controls">
   <div className="exploration-direction" role="group" aria-label="Dirección">
    {directions.map(d=><button key={d.key} type="button" aria-label={d.name} onPointerCancel={cancel} onClick={()=>tapStep(d)}>{d.symbol}</button>)}
   </div>
   <button type="button" className="button button--ghost" onClick={cancel}>Cancelar desplazamiento</button>
   <button type="button" className="button button--primary" aria-pressed={active}
    onClick={()=>update({type:'interact',objectId:core.id})}>{active?'Apagar núcleo':'Activar núcleo'}</button>
   {active&&canInteract&&<button type="button" className="button button--primary" onClick={()=>{cancel();onOpenMax();}}>Entrar en aventura de Max</button>}
   {canUseAmulet&&<button type="button" className="button button--ghost" aria-pressed={amulet} onClick={()=>setAmulet(x=>!x)}>
    {amulet?'Desactivar Amuleto del Equilibrio':'Usar Amuleto del Equilibrio'}</button>}
  </div>
  <p className="exploration-status" role="status" aria-live="polite">{msg}</p>
  <p className="exploration-note">Max: animación provisional de uso interno. Explorar no cambia tu progreso ni tu partida.</p>
 </section>;
}
