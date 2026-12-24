import React,{memo,useId} from 'react';
import {ENVIRONMENT_ART} from '../content/media.js';
import {CAMPO_NUCLEO as scene,CAMPO_REFLECTION as reflection} from './campo-scene.js';
import type {Polygon,Vec2} from '@sylzei/core';

const size='0 0 300 200';
const points=(p:Polygon,dy=0)=>p.map(v=>`${v.x},${v.y+dy}`).join(' ');
const floor=scene.walkablePolygons[0]!;
const root=scene.obstacles[0]!.polygon;
const grass=scene.occluders[0]!.polygon;
const core=scene.interactables[0]!.position;
const grit=Array.from({length:264},(_,i)=>({
 x:((i*137+17)%2393)/8,y:((i*367+29)%1571)/8,
 w:.35+((i*19)%7)/4,opacity:.1+((i*7)%9)/30,
 tint:['#d7cf87','#ede6aa','#172e25','#72936b'][i%4],
}));
const groundDetails=[[50,138],[66,163],[77,128],[102,113],[114,154],[126,177],[170,169],[183,128],
 [209,152],[222,101],[238,121],[277,79],[244,77],[229,77],[76,110],[192,101]] as const;

/** Horizon, floor and collision-aligned terrain are independent layers; temporary vector art. */
export const CampoTerrain=memo(function CampoTerrain(){
 const uid=useId().replace(/:/g,'');
 const id=(name:string)=>uid+name;
 const url=(name:string)=>`url(#${id(name)})`;
 return <svg className="p1-world-layer" viewBox={size} aria-hidden="true" focusable="false">
  <defs>
   <linearGradient id={id('fade')} x2="0" y2="1"><stop stopColor="#142226" stopOpacity=".05"/><stop offset=".50" stopColor="#172c2a" stopOpacity=".35"/><stop offset="1" stopColor="#091b22"/></linearGradient>
   <linearGradient id={id('cliff')} x2="0.15" y2="1"><stop stopColor="#495d43"/><stop offset=".6" stopColor="#233930"/><stop offset="1" stopColor="#102b2d"/></linearGradient>
   <linearGradient id={id('grass')} x2=".42" y2="1"><stop stopColor="#839263"/><stop offset=".50" stopColor="#576a49"/><stop offset="1" stopColor="#394f38"/></linearGradient>
   <linearGradient id={id('path')} x2="1" y2=".7"><stop stopColor="#e2c991"/><stop offset=".6" stopColor="#aa9268"/><stop offset="1" stopColor="#cfb983"/></linearGradient>
   <radialGradient id={id('light')} cx=".25" cy=".1" r=".9"><stop stopColor="#efd28f" stopOpacity=".39"/><stop offset=".68" stopColor="#bfad65" stopOpacity=".1"/><stop offset="1" stopColor="#102d32" stopOpacity=".3"/></radialGradient>
   <linearGradient id={id('ridge')} x2="0.8" y2="1"><stop stopColor="#d1cc8b"/><stop offset=".46" stopColor="#aba76e"/><stop offset=".85" stopColor="#566146"/><stop offset="1" stopColor="#415f55"/></linearGradient>
   <clipPath id={id('floor')}><polygon points={points(floor)}/></clipPath>
  </defs>
  <image href={ENVIRONMENT_ART.campoEnsayos} width="300" height="200" preserveAspectRatio="xMidYMin slice"/>
  <path d="M0 0h300v200H0z" fill={url('fade')}/>
  <path d="M0 172c44-25 72 4 101 12s77-11 111-18 58-25 88-12v46H0Z" fill="#0e2930" opacity=".88"/>
  <path d="M3 182q41-13 72 1t63 3 68-9t91-14" fill="none" stroke="#83c6bb" strokeWidth="1.3" opacity=".26"/>
  <path d="M4 188q46-10 77 1t80-2 81-13" fill="none" stroke="#45a99d" strokeWidth=".8" opacity=".42"/>
  <polygon points={points(floor,8)} fill={url('cliff')} stroke="#1f362f" strokeWidth="1.2"/>
  <path d="M27 170l6 9 27 12m5-4v8m33-4v8m34-6 5 7m32-9 4 7m29-16-2 8m40-19 3 6m13-26 3 4m12-17 4 1" fill="none" stroke="#9c9260" strokeWidth="1.2" opacity=".5"/>
  <polygon points={points(floor)} fill={url('grass')} stroke={url('ridge')} strokeWidth="1.05" strokeLinejoin="round"/>
  <g clipPath={url('floor')}>
   <polygon points={points(floor)} fill={url('light')}/>
   <path d="M14 141q40-12 55-15t80-35l45-12-14 15q-41 30-76 32t-53 22l-32 12Z" fill="#a7a06a" opacity=".24"/>
   <path d="M91 150q20-8 43-8t47-16q16-15 37-21l37-14-15 24-33 21q-11 15-32 17t-64 25h-33Z" fill="#223e3a" opacity=".32"/>
   <path d="M25 170q32 6 54 3t51-5 77-13q-9 13-31 19t-48 17l-87-4Z" fill="#6d8254" opacity=".55"/>
   <path d="M11 151q39-41 59-44t44-7m65-14q27-5 45-21t49-13m-34 114q-28 12-68 15m-119-2q-23-4-31-15" stroke="#afba79" strokeWidth="2.5" opacity=".42" fill="none"/>
   <path d="M13 155q45-40 75-40m107-31q21-11 37-22m37 56q-13 18-16 29l-31 23m-52 11q-44 10-56 6" stroke="#1c3e34" strokeWidth="2.5" opacity=".4" fill="none"/>

   <path d="M47 155C73 169 119 168 150 156S232 157 244 130 236 102 251 84" fill="none" stroke="#304d38" strokeWidth="25" opacity=".45"/>
   <path d="M47 155C73 169 119 168 150 156S232 157 244 130 236 102 251 84" fill="none" stroke={url('path')} strokeWidth="16" strokeLinecap="round"/>
   <path d="M48 155C75 166 116 170 151 156S231 157 242 130 237 101 251 83" fill="none" stroke="#f5dfb0" strokeWidth="1.2" strokeDasharray="2 5 1 10" opacity=".40"/>
   <path d="M67 159 60 146Q54 136 65 121M178 151q3-26 20-37t29-23" fill="none" stroke="#c3ab77" strokeWidth="9" strokeLinecap="round" opacity=".8"/>
   <ellipse cx="257" cy="77" rx="20" ry="15" fill="#9b9b71" stroke="#d4bc82" strokeWidth="1"/>
   <path d="M239 79q17-17 34-7M243 88l5-2m19-16 4 2" fill="none" stroke="#ebd99c" strokeWidth=".8" opacity=".7"/>
   {grit.map(({x,y,w,opacity,tint},i)=><ellipse key={i} cx={x} cy={y} rx={w} ry={.29+w/5} fill={tint} opacity={opacity} />)}
   <path d="M87 133l5-1 4-2m-20 11 5-2m109-33 6-2 5-1m14 24 5-2m-55 47 7-2m-19 7h-5m127-86 3-3m-24 45-3 5" stroke="#e1cb96" strokeWidth=".9" opacity=".42" fill="none"/>
   {groundDetails.map(([x,y])=><g key={x} transform={`translate(${x} ${y})`} fill="none">
    <path d="M-3 1q-1-3-3-4m7 4q0-5 3-7m-2 7 5-4" stroke="#bccc80" strokeWidth=".65" opacity=".68"/>
    <path d="M-5 2h10" stroke="#233b32" strokeWidth=".55" opacity=".7"/>
   </g>)}
   <path d="M63 180q38 6 62 3m27-1 40-8m-93-76 19 1 13-1m57-13 19-11m74-6 4 20-5 17" fill="none" stroke="#b2bd76" strokeWidth="1" strokeDasharray="2 2" opacity=".66"/>
  </g>
 </svg>;
});

export function CampoRoot({z,examined}:{z:number;examined:boolean}){
 return <svg className="p1-world-layer" style={{zIndex:z}} viewBox={size} aria-hidden="true" focusable="false">
  <polygon points={points(root,2)} fill="#293a2f" opacity=".64"/>
  <polygon points={points(root)} fill="#5a4a30" stroke="#a78e58" strokeWidth=".8"/>
  <path d="M118 121q17 6 31-1t23-7q-14-3-18-10t-18-3q-7 3-19 14Z" fill="#433526" stroke="#302b23" strokeWidth="1.2"/>
  <path d="M117 118q14 0 23-12t19-1m-32 21q10 0 17-5t22-5m-26-8q9 1 16 6" stroke="#af8858" strokeWidth="1.35" fill="none" opacity=".86"/>
  <path d="m129 107 4-5m15-1 2 8m5 12 5 2" stroke="#9cbd7a" strokeWidth="1.2"/>
  <path d="M120 122q6-4 8-9t8-6m-3 22q4-5 12-8t13-8m-9 16q10-6 17-6" stroke="#d3a96e" strokeWidth=".6" opacity=".55" fill="none"/>
  <path d="M124 113q8-6 13-7m25 5 3 3m-36 12 5-1" stroke="#a1b86b" strokeWidth="1.25" opacity=".8" fill="none"/>
  {examined&&<path d="M118 135q16 7 28 7t26-7m-52 5 2-4-4-2m51 0 3 1-1 4" stroke="#ead89b" strokeWidth="1.25" fill="none"/>}
 </svg>;
}

export function CampoForeground({z}:{z:number}){
 return <svg className="p1-world-layer" style={{zIndex:z}} viewBox={size} aria-hidden="true" focusable="false">
  <polygon points={points(grass)} fill="#263e32" opacity=".72"/>
  <path d="M94 157q9 5 23 4-3-8-2-14-4 2-5 9-4-1-7-10 0 7 2 11-6-2-12-7Z" fill="#3f694c" stroke="#648a56" strokeWidth=".9"/>
  <path d="M104 159q-7-10-8-15m18 16q5-12 9-14m-16 14q0-6 2-12" stroke="#a2bf74" strokeWidth="1.05" fill="none"/>
 </svg>;
}

export function CampoCore({z,lit}:{z:number;lit:boolean}){
 return <svg className="p1-world-layer" style={{zIndex:z}} viewBox={size} aria-hidden="true" focusable="false">
  <g transform={`translate(${core.x} ${core.y})`}>
   {lit&&<circle cy="-9" r="14" fill="#ffd767" opacity=".34" className="p1-core-aura"/>}
   <ellipse cy="1" rx="11.5" ry="4.5" fill="#2f463a" opacity=".85"/>
   <path d="M-8 1-7-3l3-3h8l4 3 1 4L3 3h-6Z" fill="#43574c" stroke="#bdd3a2" strokeWidth=".9"/>
   <path d="M0-20 6-11 4-5 0-3-5-6-6-12Z" fill={lit?'#ffe598':'#346a65'} stroke={lit?'#fff4cd':'#9bd3b5'} strokeWidth="1.1"/>
   <path d="M0-20v17l-5-3-1-6Z" fill={lit?'#dca755':'#294d51'} opacity=".76"/>
   <circle cx="2" cy="-12" r="1" fill={lit?'#fff':'#c6e8be'}/>
  </g>
 </svg>;
}

export function scenePoint(event:{clientX:number;clientY:number},element:HTMLElement):Vec2{
 const r=element.getBoundingClientRect();
 return {x:(event.clientX-r.left-element.clientLeft)*300/element.clientWidth,y:(event.clientY-r.top-element.clientTop)*200/element.clientHeight};
}

export function CampoReflection({z,seen,aligned,selected}:{z:number;seen:boolean;aligned:boolean;selected:string|null}){
 const stone=useId();
 return <svg className="p1-world-layer" style={{zIndex:z}} viewBox={size} aria-hidden="true" focusable="false">
  <defs><linearGradient id={stone} x2=".25" y2="1"><stop stopColor="#536b66"/><stop offset="1" stopColor="#263e46"/></linearGradient></defs>
  {aligned&&<>
   <path d="M226 120c15-9 18-29 33-42" stroke="#ffda83" strokeWidth="9" opacity=".3" fill="none"/>
   <path d="M226 120c15-9 18-29 33-42" stroke="#ffe7a7" strokeWidth="1.4" strokeDasharray="3 2" fill="none"/>
  </>}
  <path d="M185 128l8-18 31-2 8 10-4 17-30 2Z" fill="#1e3337" opacity=".8"/>
  <path d="M185 126l8-18 30-2 8 11-4 15-30 2Z" fill={`url(#${stone})`} stroke={aligned?'#ffe4a5':'#a0af92'} strokeWidth=".85"/>
  <path d="M185 127l12 7 30-2-1 3-30 3-11-7Z" fill="#2d4b4a"/>
  <path d="M208 109v21" stroke={aligned?'#fff2bb':'#9ecac0'} strokeWidth="1.1" strokeDasharray={seen?undefined:'1 2'}/>
  <path d={`M${reflection.reference.x} ${reflection.reference.y-3}l2.5 3-2.5 3-2.5-3Z`} fill={aligned?'#ffe5a3':'#8bd9cf'} stroke="#dce3af" strokeWidth=".55"/>
  {reflection.sockets.map(socket=><circle key={socket.id} cx={socket.point.x} cy={socket.point.y} r={socket.id===selected?2.5:1.8}
   fill={socket.id===selected?(aligned?'#ffdd8c':'#ce8c6f'):'#293b42'} stroke={seen?'#b9c7aa':'#879885'} strokeWidth=".6" />)}
 </svg>;
}
