import React from "react";
import {Icon,type IconName} from "./icons.js";

export type Tab="home"|"games"|"map"|"collection";
const TABS:{id:Tab;icon:IconName;label:string}[]=[
  {id:"home",icon:"home",label:"Inicio"},
  {id:"games",icon:"game",label:"Retos"},
  {id:"map",icon:"map",label:"Mapa"},
  {id:"collection",icon:"paw",label:"Mis Sylzei"},
];
export function BottomNav({active,disabled,onSelect}:{active:Tab;disabled:boolean;onSelect:(tab:Tab,trigger:HTMLButtonElement)=>void}){
  return <div className="ux3"><nav className="bottom" aria-label="Navegación principal" data-ux3-nav="">
    <div className="tabs">{TABS.map(t=>
      <button key={t.id} type="button" className="tab" data-nav={t.id} disabled={disabled} aria-current={active===t.id?"page":undefined} onClick={e=>onSelect(t.id,e.currentTarget)}>
        <Icon name={t.icon}/><span>{t.label}</span></button>)}
    </div></nav></div>;
}
