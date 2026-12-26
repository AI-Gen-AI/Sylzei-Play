import React,{useId} from 'react';
import './max-journey-vista.css';

export type CampoEntry=Readonly<{reflectionAligned:boolean;returnTo:Readonly<{x:number;y:number}>}>;
const place:Record<string,{title:string;cue:string}>={
 N1:{title:'Pie de la pasarela',cue:'El núcleo ilumina el sendero, pero al otro lado aún faltan parejas de cristales. Aquí empieza la investigación.'},
 N2:{title:'Piedras de la pasarela',cue:'Sus grabados guardan el mismo eje que la mesa del Campo. Compara los dos lados antes de mover el cristal.'},
 N3:{title:'Tramos de la pasarela',cue:'El primer reflejo ya encaja. Completa las parejas de los tramos siguientes para que la luz pueda avanzar.'},
 N4:{title:'Resonador de la pasarela',cue:'El circuito llega al otro lado. Revisa la última pieza discordante y reconstruye su reflejo.'},
 N5:{title:'Mirador de la pasarela',cue:'El reflejo ha devuelto el equilibrio al puente. Desde aquí Max puede ver todo el Campo de los Ensayos.'},
};
export function MaxJourneyVista({node,entry}:{node:string;entry:CampoEntry|null}){
 const at=place[node],uid=useId();if(!at)return null;
 const strength=Math.max(1,Math.min(5,Number(node.slice(1))));
 return <aside className="p1-vista" aria-labelledby={uid} data-campo-journey={node}>
  <svg viewBox="0 0 190 64" aria-hidden="true" focusable="false" className="p1-vista__art">
   <path d="M0 21 26 5l23 19L84 7l17 14 35-11 22 12 32-5v47H0Z" fill="#254f4d"/>
   <path d="M0 51q37-17 78-14t112-9v36H0Z" fill="#102e3b"/>
   <path d="M-6 62c49-14 49-12 79-27s65-13 123-23" fill="none" stroke="#876e49" strokeWidth="15"/>
   <path d="M-6 59c49-14 49-12 79-27s65-13 123-23" fill="none" stroke="#abb17a" strokeWidth="9"/>
   <path d="M-6 58c49-14 49-12 79-27s65-13 123-23" fill="none" stroke="#524a43" strokeWidth="1.3"/>
   {[[34,47],[66,36],[95,26],[129,20],[165,15]].map(([x,y],i)=><g key={i} opacity={i<strength?1:.53}>
    <path d={`M${x} ${y!-10}l4 5-4 5-4-5Z`} fill={i<strength?'#ffe3a0':'#183d4b'} stroke={i<strength?'#fff1be':'#749d9a'} strokeWidth="1"/>
    <path d={`M${x!-9} ${y!+1}l7 6m9-10 7 5`} stroke="#cbb57f" opacity=".6"/>
   </g>)}
  </svg>
  <div><p className="p1-vista__area">Campo de los Ensayos</p><h2 id={uid}>{at.title}</h2>
   <p>{node==='N1'&&entry?.reflectionAligned?'El reflejo de la mesa encendió la veta hasta este lugar. Al cruzar, Max ve que faltan parejas en la pasarela.':at.cue}</p>
   <span className="gx3-station-identity" data-gx4-journey-identity={node==="N1"||node==="N2"?"syl":node==="N3"||node==="N4"?"zei":"story"}>{node==="N1"||node==="N2"?"Syl · Comprender el reflejo":node==="N3"||node==="N4"?"Zei · Aplicar lo aprendido":"Campo · Restauración"}</span>
  </div>
 </aside>;
}
