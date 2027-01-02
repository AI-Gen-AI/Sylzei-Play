import {GameDetails} from "../components/GamePanel.js";
import type {CampoEntry} from "./MaxJourneyVista.js";
import type {CampoRestorationStage} from "./campo-journey.js";
import React,{useCallback,useEffect,useLayoutEffect,useRef,useState} from 'react';
import type {CSSProperties} from 'react';
import {CAMPO_NUCLEO,CAMPO_REFLECTION,SCENE_SIZE,WAYPOINTS} from './campo-scene.js';
import {CampoCore,CampoForeground,CampoRoot,CampoTerrain,CampoReflection,CampoRestoration,scenePoint} from './CampoTerrain.js';
import {frameCampo} from './campo-camera.js';
import {MaxExplorationActor} from './MaxExplorationActor.js';
import {advanceExploration,initialExploration,objectInRange,renderDepths} from './max-exploration-session.js';
import type {ExplorationIntent,Point} from './max-exploration-session.js';

const geometry=CAMPO_NUCLEO;
const core=geometry.interactables.find(object=>object.id==='nucleo')!;
const coreId=core.id,rootId='huella-raiz',reflectionId=CAMPO_REFLECTION.id;
const socketCopy:Record<string,string>={
 'al-borde':'Al borde: dos marcas a la derecha, en la fila de arriba',
 'junto-al-surco':'Junto al surco: una marca a la derecha, en la fila de arriba',
 'hacia-el-sendero':'Hacia el sendero: una marca a la derecha, en la fila de abajo',
};
const directions=[
 {name:'Arriba',symbol:'↑',key:'ArrowUp',letter:'w',x:0,y:-1},
 {name:'Izquierda',symbol:'←',key:'ArrowLeft',letter:'a',x:-1,y:0},
 {name:'Derecha',symbol:'→',key:'ArrowRight',letter:'d',x:1,y:0},
 {name:'Abajo',symbol:'↓',key:'ArrowDown',letter:'s',x:0,y:1},
] as const;
const direction=(key:string)=>directions.find(d=>d.letter===key||d.key===key);
const positionStyle=(p:Point):CSSProperties=>({left:`${100*p.x/SCENE_SIZE.width}%`,top:`${100*p.y/SCENE_SIZE.height}%`});
const nearest=(p:Point)=>WAYPOINTS.find(w=>Math.hypot(w.position.x-p.x,w.position.y-p.y)<16)?.label;

const restorationMessage:Partial<Record<CampoRestorationStage,string>>={
 lit:'Luz local, solo durante esta exploración',insight:'Primer indicio confirmado',span:'Primer tramo restaurado',crossing:'Pasarela iluminada',relay:'Resonador restaurado',restored:'Campo restaurado',
};
const trailStations=WAYPOINTS.filter(w=>w.label==='Sendero'||w.label==='Claro'||w.label==='Núcleo');

export function MaxExplorationScene({art,evolved,earned,savedRestoration,returnTo,onOpenMax}:{art:string;evolved:boolean;earned:boolean;savedRestoration:CampoRestorationStage;returnTo?:Point;onOpenMax:(entry:CampoEntry)=>void}) {
 const [state,setState]=useState(()=>initialExploration(returnTo?{...geometry,spawn:{...returnTo}}:geometry));
 const confirmed=useRef(state);
 const held=useRef(new Set<string>());
 const frame=useRef<number|null>(null);
 const last=useRef<number|null>(null);
 const [amulet,setAmulet]=useState(false);
 const map=useRef<HTMLDivElement>(null);
 const viewport=useRef<HTMLDivElement>(null);
 const sceneRef=useRef<HTMLElement>(null);
 const guideButton=useRef<HTMLButtonElement>(null);
 const [view,setView]=useState({width:1,height:1});
 const [inspect,setInspect]=useState(false);
 const [assistance,setAssistance]=useState(false);
 const openRelief=useRef<HTMLElement|null>(null);
 useLayoutEffect(()=>{
  const element=viewport.current;if(!element)return;
  const measure=()=>{const {clientWidth:width,clientHeight:height}=element;setView(current=>current.width===width&&current.height===height?current:{width,height});};
  measure();sceneRef.current?.focus({preventScroll:true});const observer=new ResizeObserver(measure);observer.observe(element);
  return()=>observer.disconnect();
 },[]);
 const reflectionHeading=useRef<HTMLHeadingElement>(null);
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
 useEffect(()=>{if(inspect)reflectionHeading.current?.focus();},[inspect]);
 const pad=frameCampo(view,state.engine.position);
 const moving=state.phase==='moving';
 const active=state.coreLit;
 const canInteract=objectInRange(geometry,state,coreId);
 const canReadRelief=objectInRange(geometry,state,reflectionId);
 const canExamine=objectInRange(geometry,state,rootId);
 const place=nearest(state.engine.position);
 const canUseAmulet=earned&&!moving&&place==='Mirador';
 const depths=renderDepths(geometry,state);
 const restoration=savedRestoration!=='dormant'?savedRestoration:state.reflectionAligned&&active?'lit':'dormant';
 // A visual suggestion, not a rule: walking/interaction still run through the existing engine.
 const nextStation=trailStations[state.engine.position.x<131?0:state.engine.position.x<198?1:2]!;
 const nextStep=canInteract?(active?'Entrar en la aventura':'Activar el núcleo'):nextStation.label;
 const relativeX=nextStation.position.x-state.engine.position.x;
 const offScreenDirection=pad.onScreen(nextStation.position,42)?null:relativeX>3?'derecha':relativeX<-3?'izquierda':nextStation.position.y<state.engine.position.y?'arriba':'abajo';
 const routeLabel=earned?'Vuelve al núcleo para entrar de nuevo.':'Llega al núcleo para abrir la aventura de Max.';
 const actionFrame=state.result==='activated'||state.result==='reflectionAligned'?'activate':undefined;
 const showSceneMessage=!inspect;
 const msg=state.result==='blocked'?'El borde o la raíz corta el paso. Sigue el sendero firme.':
  state.result==='outOfRange'?(state.requested===rootId?'Acércate al lado del sendero para examinar la raíz.':state.requested===reflectionId?'Acércate al claro para examinar la mesa de los reflejos.':'Acércate al pedestal para activar el núcleo.'):
  state.result==='reflectionRange'?'Vuelve a la mesa para mover el cristal.':
  state.result==='reflectionDiscovered'?'La mesa tiene una línea central y un cristal fijo. Busca su reflejo al otro lado.':
  state.result==='reflectionHeight'?'Ese hueco no está a la misma altura que el cristal fijo. Puedes probar otro.':
  state.result==='reflectionDistance'?'Está en la misma fila, pero a otra distancia de la línea central. Puedes probar otro.':
  state.result==='reflectionAligned'?'Los dos cristales están a la misma altura y distancia del eje. La mesa ha iluminado la veta hacia el núcleo.':
  state.result==='rootExamined'?'Max encontró el paso libre por debajo de la raíz. Las marcas señalan el rodeo.':
  state.result==='activated'?'Núcleo iluminado. La luz solo dura durante esta exploración.':
  state.result==='deactivated'?'Núcleo apagado.':moving?'Max se está desplazando.':canInteract?'Max está junto al núcleo. Puedes activarlo.':earned&&place==='Entrada'?'El enclave conserva la restauración de tu aventura.':place?`Max está en ${place}.`:'Max puede seguir explorando.';
 useEffect(()=>{
  if(state.phase!=='interacting')return;
  const timer=window.setTimeout(()=>update({type:'settleInteraction'}),450);
  return()=>window.clearTimeout(timer);
 },[state.engine.revision,state.phase,update]);
 function useObject(id:string,from?:HTMLElement){
  const next=update({type:'interact',objectId:id});
  if(id===reflectionId&&next.reflectionDiscovered&&objectInRange(geometry,next,id)){
   setAssistance(false);
   if(!inspect)openRelief.current=from??null;
   setInspect(true);
  }
 }
 function closeGuide(){guideButton.current?.focus({preventScroll:true});setAssistance(false);}
 function closeRelief(restoreFocus:boolean){
  setInspect(false);
  if(restoreFocus)window.requestAnimationFrame(()=>openRelief.current?.isConnected?openRelief.current.focus({preventScroll:true}):viewport.current?.closest<HTMLElement>('.exploration-scene')?.focus({preventScroll:true}));
 }
 function go(p:Point){
  if(inspect)closeRelief(false);
  stopFrame();
  if(update({type:'moveTo',position:p}).destination)runFrame();
 }
 function tapStep(d:Point){
  const p=confirmed.current.engine.position;
  go({x:p.x+d.x*24,y:p.y+d.y*24});
 }
 return <section ref={sceneRef} className="exploration-scene p1-cinematic" data-immersive-campo="true" aria-label="Campo de los Ensayos" tabIndex={0}
  data-exploration-travel={state.phase} data-exploration-position={`${state.engine.position.x.toFixed(3)},${state.engine.position.y.toFixed(3)}`}
  data-exploration-revision={state.engine.revision}
  onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))cancel();}}
  onKeyUp={e=>{
   const d=direction(e.key.length===1?e.key.toLowerCase():e.key);
   if(d&&held.current.delete(e.key.length===1?e.key.toLowerCase():e.key)&&!held.current.size)cancel();
  }}
  onKeyDown={e=>{
   if(e.key==='Escape'){if(inspect)closeRelief(true);else if(assistance)closeGuide();cancel();return;}
   if(inspect&&(e.target as HTMLElement).closest('.p1-reflection'))return;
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
  <div ref={viewport} className="p1-viewport" data-campo-viewport>
  <div ref={map} className="exploration-map exploration-map--p1" onPointerCancel={cancel}
   style={{width:pad.width,height:pad.height,left:pad.x,top:pad.y}}
   onClick={e=>{if(e.target===e.currentTarget&&map.current)go(scenePoint(e,map.current));}}>
   <CampoTerrain />
   <CampoRoot z={depths.get('raiz')??1} examined={state.rootExamined} />
   <CampoForeground z={depths.get('pastos-del-sendero')??1} />
   <CampoReflection z={depths.get(reflectionId)??1} seen={state.reflectionDiscovered} aligned={state.reflectionAligned} selected={state.reflectionSelected}/>
   <CampoRestoration stage={restoration} />
   {trailStations.filter(station=>pad.onScreen(station.position,42)).map(station=><span key={station.label} className="gx4-trail-marker" aria-hidden="true" data-next={station===nextStation&&!canInteract} style={positionStyle(station.position)}><b>{station.label}</b><i/></span>)}
   <CampoCore z={depths.get(coreId)??1} lit={active} restored={earned} />
   <button type="button" aria-label={active?'Apagar el núcleo en el mapa':'Activar el núcleo en el mapa'}
    aria-pressed={active} className="p1-map-target" tabIndex={pad.onScreen({x:core.position.x,y:core.position.y-7},22)?0:-1} data-core-active={active} data-gx4-in-range={canInteract} style={positionStyle({x:core!.position.x,y:core!.position.y-7})}
    onClick={e=>useObject(coreId,e.currentTarget)}><span aria-hidden="true">✦</span></button>
   <button type="button" aria-label="Examinar la raíz en el mapa" className="p1-map-target" style={positionStyle({x:145,y:115})}
    data-examined={state.rootExamined} data-gx4-in-range={canExamine} tabIndex={pad.onScreen({x:145,y:115},22)?0:-1} onClick={e=>useObject(rootId,e.currentTarget)}><span aria-hidden="true">◇</span></button>
   <button type="button" aria-label="Examinar la mesa de los reflejos en el mapa" className="p1-map-target" style={positionStyle({x:208,y:121})}
    data-reflection-aligned={state.reflectionAligned} data-gx4-in-range={canReadRelief} tabIndex={pad.onScreen({x:208,y:121},22)?0:-1} onClick={e=>useObject(reflectionId,e.currentTarget)}><span aria-hidden="true">║</span></button>
   {canUseAmulet&&amulet&&<span aria-hidden="true" data-amulet-active="true" className="p1-amulet" style={positionStyle({x:66,y:118})}/>}
   <div className="p1-actor" role="img" aria-label={place?`Max en ${place}`:"Max en el Campo de los Ensayos"}
    style={{...positionStyle(state.engine.position),zIndex:depths.get('actor'),width:`${8.5+state.engine.position.y/60}%`}}>
    <MaxExplorationActor key={state.phase==='interacting'?state.engine.revision:'locomotion'} art={art} evolved={evolved} facing={state.engine.facing} phase={state.phase} effect={actionFrame} />
   </div>
  </div>
  </div>
  {!inspect&&<div className="gx4-trail-objective" data-campo-next={nextStep} role="group" aria-label="Objetivo del Campo">
   <strong>Campo de los Ensayos</strong><p>{routeLabel}</p>
   <span className="gx4-trail-next">{canInteract?nextStep:`Sigue las señales: ${nextStep}`}{!canInteract&&offScreenDirection&&<span className="gx4-trail-bearing" data-campo-direction={offScreenDirection} aria-label={"Dirección: "+offScreenDirection}>{directions.find(d=>d.name.toLowerCase()===offScreenDirection)?.symbol}</span>}</span>
   {restorationMessage[restoration]&&<span className="gx4-trail-restoration" data-campo-status={restoration}>{restorationMessage[restoration]}</span>}
  </div>}
  <div className="p1-context-hud">
   {showSceneMessage&&<p className="exploration-status" role="status" aria-live="polite">{msg}</p>}
   <div className="p1-context-actions" aria-label="Acciones del Campo">
    {active&&canInteract&&<button type="button" className="button button--primary" onClick={()=>{cancel();onOpenMax({reflectionAligned:state.reflectionAligned,returnTo:{...state.engine.position}});}}>Entrar en aventura de Max</button>}
    {canInteract&&<button type="button" className="button button--ghost" aria-pressed={active} onClick={e=>useObject(coreId,e.currentTarget)}>{active?'Apagar núcleo':'Activar núcleo'}</button>}
    {canReadRelief&&!inspect&&<button type="button" className="button button--primary" onClick={e=>useObject(reflectionId,e.currentTarget)}>Examinar mesa de los reflejos</button>}
    {canExamine&&!state.rootExamined&&<button type="button" className="button button--ghost" onClick={e=>useObject(rootId,e.currentTarget)}>Examinar raíz</button>}
    {canUseAmulet&&<button type="button" className="button button--ghost" aria-pressed={amulet} onClick={()=>setAmulet(x=>!x)}>{amulet?'Desactivar Amuleto del Equilibrio':'Usar Amuleto del Equilibrio'}</button>}
    {moving&&<button type="button" className="button button--ghost" onClick={cancel}>Cancelar desplazamiento</button>}
    <button type="button" ref={guideButton} className="button button--ghost p1-a11y-toggle" aria-expanded={assistance} aria-controls="gx4-campo-controls" onClick={()=>{if(assistance)closeGuide();else{if(inspect)closeRelief(false);setAssistance(true);}}}>Guía y controles</button>
   </div>
  </div>
  <div className="p1-help-panel" id="gx4-campo-controls" role="region" aria-label="Controles del Campo" hidden={!assistance}>
   <div className="p1-panel-heading"><h2>Controles del Campo</h2><button type="button" className="button button--ghost" onClick={closeGuide}>Cerrar controles</button></div>
   <p>Toca el sendero o usa flechas o WASD. Escape cancela el movimiento.</p>
   <div className="exploration-controls">
   <div className="exploration-direction" role="group" aria-label="Dirección">
    {directions.map(d=><button key={d.key} type="button" aria-label={d.name} onPointerCancel={cancel} onClick={()=>tapStep(d)}>{d.symbol}</button>)}
   </div>
    <button type="button" className="button button--ghost" onClick={cancel}>Detener a Max</button>
    {!canInteract&&<button type="button" className="button button--ghost" onClick={e=>useObject(coreId,e.currentTarget)}>Activar núcleo</button>}
    {!canExamine&&<button type="button" className="button button--ghost" onClick={e=>useObject(rootId,e.currentTarget)}>Buscar la raíz</button>}
    {!canReadRelief&&<button type="button" className="button button--ghost" onClick={e=>useObject(reflectionId,e.currentTarget)}>Examinar mesa de los reflejos</button>}
   </div>
  <GameDetails className="p1-route-guide" label="Guía de puntos" closeLabel="Cerrar guía de puntos">
   <p>Si la ruta directa está cortada, elige primero un punto intermedio.</p>
   <div className="p1-route-guide__choices">{WAYPOINTS.map(w=><button key={w.label} type="button" className="exploration-waypoint" aria-label={w.label} aria-current={place===w.label?'location':undefined} onClick={e=>{e.currentTarget.closest<HTMLElement>('.p1-cinematic')?.focus({preventScroll:true});setAssistance(false);go(w.position);}}>{w.label}</button>)}</div>
  </GameDetails>
   <p className="exploration-note">Arte y animación provisionales. Explorar no modifica tu partida.</p>
  </div>
  {inspect&&state.reflectionDiscovered&&<section className="p1-reflection" aria-label="Mesa de los reflejos" data-reflection-seen="true" data-reflection-solved={state.reflectionAligned}>
   <div className="p1-reflection__header p1-panel-heading"><h3 ref={reflectionHeading} tabIndex={-1}>Mesa de los reflejos</h3>
    <button type="button" className="button button--ghost" onClick={()=>closeRelief(true)}>Volver al sendero</button></div>
   <p className="gx3-local-syl">Syl · Descubrimiento en el Campo</p>
   <p>Hay un cristal fijo a la izquierda, en la fila de arriba. Pon su pareja al otro lado de la línea, a la misma altura y distancia.</p>
   <div className="p1-relief" role="group" aria-label="Huecos de la mesa">
    <span className="p1-relief__fixed" title="Cristal fijo" aria-hidden="true">◆</span>
    <span className="visually-hidden">Cristal fijo: una marca a la izquierda de la línea, en la fila de arriba.</span>
    <span className="p1-relief__axis" aria-label="Línea central"/>
    {CAMPO_REFLECTION.sockets.map((socket,i)=><button key={socket.id} type="button" className={'p1-relief__socket p1-relief__socket--'+i}
     data-socket={socket.id} aria-label={socketCopy[socket.id]} aria-pressed={state.reflectionSelected===socket.id}
     aria-disabled={!canReadRelief||state.reflectionAligned} onClick={()=>{if(canReadRelief&&!state.reflectionAligned)update({type:'tryReflection',socketId:socket.id});}}>
     <span aria-hidden="true">{state.reflectionSelected===socket.id?'◆':'◇'}</span></button>)}
   </div>
   {!canReadRelief&&!state.reflectionAligned&&<p>Acércate al claro para mover el cristal.</p>}
   <p className="p1-reflection__result" role="status" aria-live="polite">{msg}</p>
   <p className="p1-reflection__note">Es un descubrimiento del Campo. No modifica tu partida ni es necesario para entrar en la aventura.</p>
  </section>}

 </section>;
}
