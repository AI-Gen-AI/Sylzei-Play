import React,{useState} from "react";
import type {CausalDagParams} from "@sylzei/content-schemas";
import {evaluateCausalDagR2,type RubricEvaluationResult} from "@sylzei/core";
import {CHARACTERS} from "../content/characters.js";
import {ENVIRONMENT_ART} from "../content/media.js";
import {evaluateRelayActivation,NOVA_CONTENT_VERSION} from "../content/nova-adventure.js";
import {RelayDeviceArt} from "./SceneObjects.js";
import "./nova-relay.css";

export interface CausalRelayCanvasProps { params:CausalDagParams }
const shortLabels:Record<string,string>={stabilize_core:"Núcleo",channel_a:"Canal A",channel_b:"Canal B",calibrate_emitter:"Emisor"};
const scenePositions:Record<string,{x:number;y:number}>={stabilize_core:{x:50,y:17},channel_a:{x:21,y:50},channel_b:{x:79,y:50},calibrate_emitter:{x:50,y:83}};
const deviceDescriptions:Record<string,string>={
 stabilize_core:"El núcleo inicia la conexión.",channel_a:"Este canal transmite la energía del núcleo.",
 channel_b:"Este canal abre otra ruta de energía.",calibrate_emitter:"El emisor ilumina la Ciudadela."
};
export function CausalRelayCanvas({params}:CausalRelayCanvasProps){
 const [position,setPosition]=useState(0);
 const [selected,setSelected]=useState<string[]>([]);
 const [scan,setScan]=useState(false);
 const [outcome,setOutcome]=useState<RubricEvaluationResult|null>(null);
 const [blockedId,setBlockedId]=useState<string|null>(null);
 const nova=CHARACTERS.find(c=>c.id==="nova")!;
 const active=params.nodes[position];
 const label=(id:string)=>params.nodes.find(n=>n.id===id)?.label??"Dispositivo";
 const powered=selected.length>0&&evaluateCausalDagR2(params,selected).outcomeBand==="SATISFIED";
 const missing=blockedId?params.edges.filter(e=>e.toStep===blockedId&&!selected.includes(e.fromPrecondition)).map(e=>e.fromPrecondition):[];
 const at=(id:string)=>scenePositions[id]??{x:50,y:50};
 function inspect(i:number){setPosition(i);setBlockedId(null);setOutcome(null);}
 function activate(){
  if(!active||selected.includes(active.id))return;
  const r=evaluateRelayActivation(params,selected,active.id);
  setOutcome(r.evaluation);
  if(r.accepted){setSelected(r.sequence);setBlockedId(null);}
  else setBlockedId(active.id);
 }
 function undo(){
  if(!selected.length)return;
  const next=selected.slice(0,-1);
  setSelected(next);setOutcome(null);setBlockedId(null);
  const previous=params.nodes.findIndex(n=>n.id===next.at(-1));
  setPosition(previous>=0?previous:0);
 }
 function reset(){setPosition(0);setSelected([]);setOutcome(null);setBlockedId(null);setScan(false);}
 if(!active)return <p role="alert">El relé no está disponible.</p>;
 const p=at(active.id);
 return <section className="nova-relay" aria-label="Laboratorio de Nova" data-relay-powered={powered} data-nova-content-version={NOVA_CONTENT_VERSION}>
  <header className="nova-intro">
   <strong>¡Devuelve la luz a la Ciudadela!</strong>
   <p>Toca un dispositivo para investigarlo. Después actívalo.</p>
   <div className="nova-progress" role="status"><span>{selected.length}/{params.requiredTargetSteps.length} conectados</span><span>{powered?"Red restaurada":"Investigando"}</span></div>
  </header>
  <div className="nova-network" data-nova-world="lab" role="group" aria-label="Dispositivos del relé"
    style={{backgroundImage:"linear-gradient(180deg,#07192955,#071929b3),url("+ENVIRONMENT_ART.ciudadela+")"}}>
   <svg className="nova-wires" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {params.edges.map(edge=>{
     const a=at(edge.fromPrecondition),b=at(edge.toStep);
     const on=selected.includes(edge.fromPrecondition)&&selected.includes(edge.toStep);
     const ready=selected.includes(edge.fromPrecondition)&&!selected.includes(edge.toStep);
     return <g key={edge.fromPrecondition+"-"+edge.toStep}>
      <line className="nova-wire-base" x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
      <line className="nova-wire-flow" data-relay-wire={edge.fromPrecondition+"-"+edge.toStep}
       data-powered={on} data-ready={ready} x1={a.x} y1={a.y} x2={b.x} y2={b.y}/>
     </g>;
    })}
   </svg>
   {params.nodes.map((node,i)=>{
    const on=selected.includes(node.id),here=position===i,blocked=blockedId===node.id;
    const loc=at(node.id);
    return <button type="button" className="nova-module" key={node.id} data-nova-module={node.id}
      data-nova-selected={on?node.id:undefined} data-here={here} data-connection-state={on?"connected":blocked?"needs-review":"idle"}
      style={{left:loc.x+"%",top:loc.y+"%"}} aria-label={node.label} aria-pressed={here}
      aria-description={on?"Conectado":blocked?"Faltan dependencias":"Investigar dispositivo"} onClick={()=>inspect(i)}>
      <RelayDeviceArt kind={node.id} active={on} blocked={blocked}/>
      <strong>{shortLabels[node.id]??node.label}</strong>
      <span className="nova-module-state">{on?"✓ Conectado":blocked?"Falta conexión":here?"Investigar":"Inactivo"}</span>
    </button>;
   })}
   <div className="nova-scene-companion" data-nova-position={active.id} style={{left:(p.x+(p.x>50?-15:15))+"%",top:(p.y+5)+"%"}} aria-label={"Nova junto a "+label(active.id)}>
    <img src={nova.forms[0].assetPath} alt="Nova · referencia provisional"/>
   </div>
   {powered&&<span className="nova-world-restored">Ciudadela iluminada</span>}
  </div>
  <div className="nova-inspect">
   <div><strong>{label(active.id)}</strong><p>{selected.includes(active.id)?"Este dispositivo ya está conectado.":deviceDescriptions[active.id]??"Investiga la conexión."}</p></div>
   <button type="button" className="button button--primary nova-check" disabled={selected.includes(active.id)} onClick={activate}>Activar dispositivo</button>
  </div>
  {powered?<div className="nova-feedback" data-relay-outcome="SATISFIED" role="status"><strong>¡Relé restaurado!</strong><p>El núcleo alimenta ambos canales y el emisor recibe la energía.</p></div>:
   blockedId&&outcome?<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">
    <strong>{label(blockedId)} aún no funciona.</strong>
    <p>{missing.length?"Antes necesitas: "+missing.map(label).join(" y ")+". Las conexiones correctas se conservan.":"Revisa este dispositivo y prueba otra conexión."}</p>
   </div>:outcome&&<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">Conexión comprobada. La energía avanza por las rutas activadas.</div>}
  <div className="nova-actions">
   <button type="button" className="button button--ghost" disabled={!selected.length} onClick={undo}>Deshacer</button>
   <button type="button" className="button button--ghost" onClick={reset}>Reiniciar relé</button>
   <button type="button" className="button button--ghost" aria-pressed={scan} onClick={()=>setScan(v=>!v)}>{scan?"Cerrar pista":"Pista de Nova"}</button>
  </div>
  {scan&&<section className="nova-scan" data-tech-scan="true"><p><strong>Tech-Scan:</strong> observa las conexiones entre dispositivos.</p><ul>{params.edges.map(e=><li key={e.fromPrecondition+"-"+e.toStep}>{label(e.fromPrecondition)} antes de {label(e.toStep)}</li>)}</ul></section>}
  <small>Red ficticia · prueba narrativa interna, sin acreditación ni evolución de Nova. Retrato provisional.</small>
 </section>;
}
