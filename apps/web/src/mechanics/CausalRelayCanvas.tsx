import React,{useState} from "react";
import type {CausalDagParams} from "@sylzei/content-schemas";
import {evaluateCausalDagR2,type RubricEvaluationResult} from "@sylzei/core";
import {CHARACTERS} from "../content/characters.js";
import "./nova-relay.css";

export interface CausalRelayCanvasProps { params:CausalDagParams }

const directions=[
 {label:"Arriba",arrow:"↑",dx:0,dy:-1,key:"ArrowUp"},
 {label:"Izquierda",arrow:"←",dx:-1,dy:0,key:"ArrowLeft"},
 {label:"Derecha",arrow:"→",dx:1,dy:0,key:"ArrowRight"},
 {label:"Abajo",arrow:"↓",dx:0,dy:1,key:"ArrowDown"},
] as const;
const icons:Record<string,string>={stabilize_core:"⬡",channel_a:"A",channel_b:"B",calibrate_emitter:"✦"};

export function CausalRelayCanvas({params}:CausalRelayCanvasProps){
 const [position,setPosition]=useState(0);
 const [selected,setSelected]=useState<string[]>([]);
 const [scan,setScan]=useState(false);
 const [outcome,setOutcome]=useState<RubricEvaluationResult|null>(null);
 const nova=CHARACTERS.find(c=>c.id==="nova")!;
 const active=params.nodes[position];
 const powered=outcome?.outcomeBand==="SATISFIED";
 const label=(id:string)=>params.nodes.find(n=>n.id===id)?.label??"Módulo desconocido";
 const coordinate=(i:number)=>({x:i%2,y:Math.floor(i/2)});
 const adjacent=(i:number,j:number)=>{
  const a=coordinate(i),b=coordinate(j);return Math.abs(a.x-b.x)+Math.abs(a.y-b.y)===1;
 };
 function target(dx:number,dy:number){
  const p=coordinate(position),x=p.x+dx,y=p.y+dy;
  const i=y*2+x;
  return x>=0&&x<2&&y>=0&&i<params.nodes.length?i:-1;
 }
 function visit(i:number){if(i>=0&&i<params.nodes.length&&adjacent(position,i))setPosition(i);}
 function edit(next:string[]){setSelected(next);setOutcome(null);}
 function reset(){setPosition(0);setSelected([]);setOutcome(null);setScan(false);}
 if(!active)return <p role="alert">El relé no está disponible.</p>;

 return <section className="nova-relay" aria-label="Juego del relé causal de Nova" data-relay-powered={powered}>
  <header className="nova-companion" data-nova-position={active.id}>
   <img src={nova.forms[0].assetPath} alt="Nova, referencia visual provisional"/>
   <div><h2>Nova · Techzei</h2><p>El relé de la Ciudadela ha dejado de responder. Visita los módulos y prepara el orden de conexión.</p>
    <p aria-live="polite"><strong>Nova está en:</strong> {active.label}</p></div>
  </header>
  <div className="nova-mission"><strong>Tu misión</strong><p>Conecta el núcleo, los dos canales y el emisor. Puedes elegir el orden, comprobarlo y corregirlo sin perder nada.</p></div>
  <div className="nova-network" role="group" aria-label="Módulos del relé" tabIndex={0} onKeyDown={e=>{
   if(e.altKey||e.ctrlKey||e.metaKey||e.shiftKey)return;
   const d=directions.find(d=>d.key===e.key);if(!d)return;e.preventDefault();visit(target(d.dx,d.dy));
  }}>
   {params.nodes.map((node,i)=>{
    const order=selected.indexOf(node.id),here=position===i;
    return <article className="nova-module" key={node.id} data-selected={order>=0} data-here={here}>
      <span className="nova-module-symbol" aria-hidden="true">{icons[node.id]??"◇"}</span>
      <strong>{node.label}</strong>
      <span className="nova-module-state">{order<0?"Pendiente":powered?"Conectado":"Paso "+(order+1)}</span>
      {here&&<span className="nova-here">Nova aquí</span>}
      <button type="button" className="button button--ghost" disabled={!adjacent(position,i)}
       aria-label={"Visitar "+node.label} onClick={()=>visit(i)}>{here?"Ubicación actual":"Visitar"}</button>
    </article>;
   })}
  </div>
  <div className="nova-actions">
   <div className="nova-directions" role="group" aria-label="Mover a Nova">
    {directions.map(d=><button type="button" key={d.key} aria-label={"Mover a Nova "+d.label.toLowerCase()}
     disabled={target(d.dx,d.dy)<0} onClick={()=>visit(target(d.dx,d.dy))}>{d.arrow}</button>)}
   </div>
   <button type="button" className="button button--primary" disabled={selected.includes(active.id)}
    onClick={()=>edit([...selected,active.id])}>Activar módulo con Nova</button>
  </div>
  <section className="nova-sequence" aria-label="Secuencia preparada">
   <h3>Tu secuencia</h3>
   {selected.length?<ol>{selected.map(id=><li key={id} data-nova-selected={id}>{label(id)}</li>)}</ol>:<p>Selecciona el primer módulo.</p>}
   <div className="nova-actions">
    <button type="button" className="button button--ghost" disabled={!selected.length}
     onClick={()=>edit(selected.slice(0,-1))}>Deshacer última activación</button>
    <button type="button" className="button button--ghost" onClick={reset}>Reiniciar relé</button>
   </div>
  </section>
  <button type="button" className="button button--primary" disabled={!selected.length}
   onClick={()=>setOutcome(evaluateCausalDagR2(params,selected))}>Probar secuencia causal</button>
  {outcome&&<div className="nova-feedback" data-relay-outcome={outcome.outcomeBand} role="status">
   <strong>{powered?"¡Relé conectado!":"Todavía no está conectado"}</strong>
   <p>{powered?"La energía llega al emisor. Has respetado las dependencias entre los módulos.":
    outcome.diagnosticCodes.includes("CAUSAL_PRECONDITION_VIOLATED")?"Algún módulo se ha activado antes de que estuviera preparado. Revisa las dependencias con Nova.":
    "Comprueba si has incluido todos los módulos necesarios."}</p>
  </div>}
  <section className="nova-scan">
   <button type="button" className="button button--ghost" aria-pressed={scan} onClick={()=>setScan(v=>!v)}>
    {scan?"Cerrar Tech-Scan":"Activar Tech-Scan (ayuda)"}</button>
   {scan&&<div data-tech-scan="true"><p><strong>Pistas de Nova:</strong> un módulo debe estar preparado antes del que depende de él.</p>
    <ul>{params.edges.map(e=><li key={e.fromPrecondition+"-"+e.toStep}>{label(e.fromPrecondition)} antes de {label(e.toStep)}</li>)}</ul></div>}
  </section>
  <small>Prueba interna de lógica causal. La ayuda y el resultado de este relé no acreditan todavía conocimientos ni modifican tu partida.</small>
 </section>;
}
