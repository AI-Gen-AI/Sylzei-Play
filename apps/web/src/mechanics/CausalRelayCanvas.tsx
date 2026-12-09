import React,{useState} from "react";
import type {CausalDagParams} from "@sylzei/content-schemas";
import {evaluateCausalDagR2,type RubricEvaluationResult} from "@sylzei/core";
import {CHARACTERS} from "../content/characters.js";
import "./nova-relay.css";

export interface CausalRelayCanvasProps { params:CausalDagParams }

const icons:Record<string,string>={stabilize_core:"⬡",channel_a:"A",channel_b:"B",calibrate_emitter:"✦"};
const shortLabels:Record<string,string>={stabilize_core:"Núcleo",channel_a:"Canal A",channel_b:"Canal B",calibrate_emitter:"Emisor"};

export function CausalRelayCanvas({params}:CausalRelayCanvasProps){
 const [position,setPosition]=useState(0);
 const [selected,setSelected]=useState<string[]>([]);
 const [scan,setScan]=useState(false);
 const [outcome,setOutcome]=useState<RubricEvaluationResult|null>(null);
 const nova=CHARACTERS.find(c=>c.id==="nova")!;
 const active=params.nodes[position];
 const powered=outcome?.outcomeBand==="SATISFIED";
 const label=(id:string)=>params.nodes.find(n=>n.id===id)?.label??"Módulo desconocido";
 const prepared=params.requiredTargetSteps.filter(id=>selected.includes(id)).length;
 const ready=prepared===params.requiredTargetSteps.length&&selected.length>0;
 const violated=params.edges.find(e=>{
  const to=selected.indexOf(e.toStep),from=selected.indexOf(e.fromPrecondition);
  return to>=0&&(from<0||from>=to);
 });
 function activate(i:number){
  const node=params.nodes[i];if(!node)return;
  setPosition(i);
  if(!selected.includes(node.id)){
   setSelected(prev=>prev.includes(node.id)?prev:[...prev,node.id]);
   setOutcome(null);
  }
 }
 function undo(){
  if(!selected.length)return;
  const next=selected.slice(0,-1);
  setSelected(next);setOutcome(null);
  const previous=params.nodes.findIndex(n=>n.id===next.at(-1));
  setPosition(previous>=0?previous:0);
 }
 function reset(){setPosition(0);setSelected([]);setOutcome(null);setScan(false);}
 if(!active)return <p role="alert">El relé no está disponible.</p>;

 return <section className="nova-relay" aria-label="Juego del relé causal de Nova" data-relay-powered={powered}>
  <header className="nova-intro">
   <strong>¡Enciende la Ciudadela!</strong>
   <p>Toca los módulos en orden. Nova los activará.</p>
   <div className="nova-progress" role="status" aria-live="polite">
    <span>{prepared}/{params.requiredTargetSteps.length} módulos</span>
    <span>{powered?"Conectado":"Por conectar"}</span>
   </div>
  </header>
  <div className="nova-network" role="group" aria-label="Módulos del relé">
   {params.nodes.map((node,i)=>{
    const order=selected.indexOf(node.id),here=position===i;
    return <button type="button" className="nova-module" key={node.id} data-nova-module={node.id}
      data-nova-position={here?node.id:undefined} data-nova-selected={order>=0?node.id:undefined}
      data-selected={order>=0} data-here={here} aria-label={node.label}
      aria-pressed={order>=0} aria-description={(here?"Nova está aquí. ":"")+(order>=0?"Paso "+(order+1):"Toca para activar.")}
      onClick={()=>activate(i)}>
      <span className="nova-module-top">
       <span className="nova-module-symbol" aria-hidden="true">{icons[node.id]??"◇"}</span>
       {here&&<img className="nova-board-avatar" src={nova.forms[0].assetPath} alt="Nova aquí"/>}
      </span>
      <strong>{node.label}</strong>
      <span className="nova-module-state">{order<0?"Toca para activar":powered?"Conectado":"Paso "+(order+1)}</span>
    </button>;
   })}
  </div>
  <div className="nova-order" aria-label="Tu orden">
   <span>Tu orden</span>
   {selected.length?<ol>{selected.map(id=><li key={id}>{shortLabels[id]??label(id)}</li>)}</ol>:<span>Elige el primer módulo.</span>}
  </div>
  <button type="button" className="button button--primary nova-check" disabled={!ready}
   onClick={()=>setOutcome(evaluateCausalDagR2(params,selected))}>Comprobar conexión</button>
  {outcome&&<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">
   <strong>{powered?"¡Relé conectado!":"Todavía no está conectado"}</strong>
   <p>{powered?"La energía llega al emisor. ¡Buen trabajo!":
    outcome.diagnosticCodes.includes("CAUSAL_PRECONDITION_VIOLATED")&&violated?
     label(violated.fromPrecondition)+" debe ir antes de "+label(violated.toStep)+". Prueba otro orden.":
    "Comprueba los módulos necesarios y vuelve a intentarlo."}</p>
  </div>}
  <div className="nova-actions">
    <button type="button" className="button button--ghost" disabled={!selected.length} onClick={undo}>Deshacer</button>
    <button type="button" className="button button--ghost" onClick={reset}>Reiniciar relé</button>
    <button type="button" className="button button--ghost" aria-pressed={scan} onClick={()=>setScan(v=>!v)}>
    {scan?"Cerrar pista":"Pista de Nova"}</button>
  </div>
  {scan&&<section className="nova-scan" data-tech-scan="true"><p><strong>Tech-Scan:</strong> estos módulos deben prepararse primero.</p>
    <ul>{params.edges.map(e=><li key={e.fromPrecondition+"-"+e.toStep}>{label(e.fromPrecondition)} antes de {label(e.toStep)}</li>)}</ul>
  </section>}
  <small>Prueba interna de lógica causal. Este juego aún no modifica el aprendizaje ni la evolución de Nova.</small>
 </section>;
}
