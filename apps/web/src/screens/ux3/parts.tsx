import React from "react";
import {Icon,type IconName} from "./icons.js";
import {STAGE_LABELS,stageIndex} from "./hero-data.js";

export function Segments({filled,count}:{filled:number;count:number}){
  return <div className="segments global" aria-hidden="true">
    {Array.from({length:count},(_,i)=><span key={i} className={i<filled?"filled":i===filled?"current":""}/>)}
  </div>;
}
/** Qualitative evolution path read from the accredited competency stage; never a percentage. */
export function EvolutionStrip({stage,label,compact=true}:{stage:string;label:string;compact?:boolean}){
  const n=stageIndex(stage);
  return <div className={"evo-global"+(compact?" compact":"")} data-evolution-stage={stage}>
    <div className="row spread"><strong>{label}</strong><span className="stage-status">{STAGE_LABELS[Math.min(n,2)]}</span></div>
    <Segments filled={n} count={3}/>
  </div>;
}
export function BackLink({onClick,children}:{onClick:()=>void;children:React.ReactNode}){
  return <button type="button" className="back" onClick={onClick}><Icon name="back"/>{children}</button>;
}
export function Heading({title,subtitle,id}:{title:string;subtitle?:string;id?:string}){
  return <div className="heading"><h1 id={id}>{title}</h1>{subtitle&&<p className="muted">{subtitle}</p>}</div>;
}
export function LinkCard({icon,title,detail,gold,onClick,...rest}:{icon:IconName;title:string;detail:string;gold?:boolean;onClick:()=>void}&Record<`data-${string}`,string|undefined>){
  return <button type="button" className={"linkcard"+(gold?" gold":"")} onClick={onClick} {...rest}>
    <span className="tileicon"><Icon name={icon}/></span>
    <span className="label"><strong>{title}</strong><span className="muted">{detail}</span></span>
    <Icon name="arrow"/>
  </button>;
}
