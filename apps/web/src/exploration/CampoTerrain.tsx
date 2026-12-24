import type {CampoRestorationStage} from "./campo-journey.js";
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
const grassPatches=[
 [8,153,1.1],[19,136,.6],[37,123,.95],[80,102,.7],[98,98,.7],[113,98,1.1],[171,86,.7],[191,76,.6],
 [223,62,.6],[273,54,.8],[285,72,.9],[282,112,.65],[264,137,.8],[244,160,.95],[211,177,1.2],
 [187,184,1],[150,192,1],[130,192,.8],[98,191,1.3],[66,190,1.4],[40,182,1],[22,169,1.1],
] as const;
const trail='M-8 178C25 167 37 151 56 153 77 155 88 167 109 166Q132 166 153 154T197 148q33 0 45-25t9-40';
const bank='M-8 162q22-10 36-25t24-16 31-15 48 0 40-10 43-17 41-24 29 8q15 6 12 24-4 29-25 48-15 15-26 36-13 24-46 31L-8 208Z';
const drifting=[{x:73,y:71,s:.7},{x:110,y:48,s:1.1},{x:143,y:88,s:.8},{x:179,y:53,s:.7},{x:213,y:34,s:.9},{x:267,y:117,s:.85},{x:245,y:142,s:1}];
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
   <linearGradient id={id('soil')} x1=".18" x2=".55" y1=".2" y2="1"><stop stopColor="#7d834c"/><stop offset=".42" stopColor="#576541"/><stop offset="1" stopColor="#253b33"/></linearGradient>
   <linearGradient id={id('track')} x1="0" y1=".62" x2="1" y2=".28"><stop stopColor="#77604a"/><stop offset=".31" stopColor="#af9067"/><stop offset=".57" stopColor="#99835f"/><stop offset=".85" stopColor="#c0a879"/><stop offset="1" stopColor="#bda37b"/></linearGradient>
   <radialGradient id={id('shade')} cx=".36" cy=".58" r=".70"><stop stopColor="#132d29" stopOpacity="0"/><stop offset=".60" stopColor="#142c2b" stopOpacity=".10"/><stop offset="1" stopColor="#0f2325" stopOpacity=".5"/></radialGradient>
   <pattern id={id('pebbles')} patternUnits="userSpaceOnUse" width="13" height="9"><path d="M1 2l2-1 1 1-1 1zM9 6l2-1 1 1-1 1z" fill="#ddc19a" opacity=".27"/><path d="M8 2l2 1m-5 3 1 1" stroke="#423b29" strokeWidth=".42" opacity=".45"/></pattern>
   <filter id={id('grain')} x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="2" seed="31"/>
    <feColorMatrix type="saturate" values="0"/>
   </filter>
   <clipPath id={id('bank')}><path d={bank}/></clipPath>
   <clipPath id={id('floor')}><polygon points={points(floor)}/></clipPath>
  </defs>
  <image href={ENVIRONMENT_ART.campoEnsayos} width="300" height="200" preserveAspectRatio="xMidYMin slice"/>
  <path d="M0 0h300v200H0z" fill={url('shade')}/>
  <path d="M0 136c34-11 51-4 77 7s32 32 95 29 94-27 128-26v54H0Z" fill="#142f32" opacity=".54"/>
  <path d="M-10 182q28-15 62-2t52 9 55 7q52-2 141-30M-8 193q41-14 76 2t82 4q69-2 141-22" fill="none" stroke="#7fb6aa" strokeWidth=".65" opacity=".34"/>
  <path d="M-9 165q27-8 43-32t38-23 53-13 46-7q24-12 55-18t63-9q11 17 5 44t-21 33q-16 18-27 38t-45 31H-9Z" fill="#2d4037" opacity=".84"/>
  <path d={bank} fill={url('soil')}/>
  <g clipPath={url('bank')}>
   <image href={ENVIRONMENT_ART.campoEnsayos} width="300" height="200" preserveAspectRatio="xMidYMin slice" opacity=".13" style={{mixBlendMode:'soft-light'}}/>
   <path d="M-8 185c33-15 58-11 83-4s43 10 44 29H-8ZM177 185q27-11 52-24t36-48l20-11q-3 53-40 91l-75 15Z" fill="#283c33" opacity=".74"/>
   <path d="M-8 193q45-20 81-4l36 20M190 202q34-15 51-38 10-21 32-46m-2 22-25 23-8 15" stroke="#88906a" strokeWidth="2" opacity=".36" fill="none"/>
   <path d="M18 142q10-14 26-14m42-21q23-6 39-7m43-3q24-10 48-15m-35 101q32-6 55-24" stroke="#293e36" strokeWidth="4" opacity=".48" fill="none"/>
   <path d={trail} fill="none" stroke="#28382c" strokeWidth="26" opacity=".43"/>
   <path d={trail} fill="none" stroke={url('track')} strokeWidth="16" strokeLinecap="round"/>
   <rect width="300" height="200" fill="#fff" filter={url('grain')} opacity=".15" style={{mixBlendMode:'multiply'}}/>
   <path d={trail} fill="none" stroke={url('pebbles')} strokeWidth="14" strokeLinecap="round"/>
   <path d="M48 156q15 7 29 7m11 6 16 1m14-3 14-2m-58-12q14 0 27 6m44-6 25-8m18 1 13-4m20-8 6-7m13-18 2-13" fill="none" stroke="#e4c69a" strokeWidth=".9" opacity=".37"/>
   <path d="M70 162q-11-5-12-16t8-25m103 30q10-7 16-23t34-30" fill="none" stroke="#b0986a" strokeWidth="6" strokeLinecap="round" opacity=".66"/>
   <path d="M236 81q4-16 22-20t18 12q2 12-13 20t-27-12Z" fill="#879075" stroke="#afb083" strokeWidth=".9" opacity=".76"/>
   <path d="M239 82q19-19 35-12m-25 13 8 6m4-25 10 1" fill="none" stroke="#e1c89b" strokeWidth=".9" opacity=".53"/>
  </g>
  <g clipPath={url('floor')}>
   <polygon points={points(floor)} fill={url('light')} opacity=".32"/>
   <path d="M14 141q40-12 55-15t80-35l45-12-14 15q-41 30-76 32t-53 22l-32 12Z" fill="#a7a06a" opacity=".24"/>
   <path d="M91 150q20-8 43-8t47-16q16-15 37-21l37-14-15 24-33 21q-11 15-32 17t-64 25h-33Z" fill="#223e3a" opacity=".32"/>
   <path d="M25 170q32 6 54 3t51-5 77-13q-9 13-31 19t-48 17l-87-4Z" fill="#6d8254" opacity=".55"/>
   <path d="M11 151q39-41 59-44t44-7m65-14q27-5 45-21t49-13m-34 114q-28 12-68 15m-119-2q-23-4-31-15" stroke="#afba79" strokeWidth="2.5" opacity=".42" fill="none"/>
   <path d="M13 155q45-40 75-40m107-31q21-11 37-22m37 56q-13 18-16 29l-31 23m-52 11q-44 10-56 6" stroke="#1c3e34" strokeWidth="2.5" opacity=".4" fill="none"/>

   {grit.map(({x,y,w,opacity,tint},i)=><ellipse key={i} cx={x} cy={y} rx={w} ry={.29+w/5} fill={tint} opacity={opacity} />)}
   <path d="M87 133l5-1 4-2m-20 11 5-2m109-33 6-2 5-1m14 24 5-2m-55 47 7-2m-19 7h-5m127-86 3-3m-24 45-3 5" stroke="#e1cb96" strokeWidth=".9" opacity=".42" fill="none"/>
   {groundDetails.map(([x,y])=><g key={x} transform={`translate(${x} ${y})`} fill="none">
    <path d="M-3 1q-1-3-3-4m7 4q0-5 3-7m-2 7 5-4" stroke="#bccc80" strokeWidth=".65" opacity=".68"/>
    <path d="M-5 2h10" stroke="#233b32" strokeWidth=".55" opacity=".7"/>
   </g>)}
   <path d="M63 180q38 6 62 3m27-1 40-8m-93-76 19 1 13-1m57-13 19-11m74-6 4 20-5 17" fill="none" stroke="#b2bd76" strokeWidth="1" strokeDasharray="2 2" opacity=".23"/>
  </g>
  {drifting.map(({x,y,s},i)=><circle key={x} className="p1-mote" style={{animationDelay:`${i*.26}s`}} cx={x} cy={y} r={s} opacity=".58" fill={i%2?'#eaddad':'#83dfcc'}/>)}
  {grassPatches.map(([x,y,scale],i)=><g key={x} transform={`translate(${x} ${y}) scale(${i%2?-scale:scale} ${scale})`}>
   <ellipse cy="2" rx="8" ry="2.2" fill="#193028" opacity=".55"/>
   <path d="M-8 1Q-5-2-9-8q2 0 7 5l-2-9 3 4 2 6q0-8 4-12-1 2-1 9 4-5 8-6-3 4-6 9 4-1 6-1-2 4-6 5Z" fill="#405739"/>
   <path d="M-4 2q-5-4-6-4 1 0 6 1 2 1 3 1-4-4-3-9 2 3 3 7 2 0 4-4 0 2-2 5 4-3 6-2l-3 3 7-1q-6 2-10 3Z" fill="#5b7045"/>
   <path d="M-4 1q1-4-3-7M0 0l-2-8m5 9 2-9m1 8 4-3" stroke="#9ba36b" strokeWidth=".55" fill="none" opacity=".61"/>
  </g>)}
  <g opacity=".86"><path d="M-8 150c21-1 27-14 35-14-6 13-14 24-21 29l-14 3Zm308-18c-10 18-4 47 5 64l-17 6q-8-24 2-61Z" fill="#293c33"/><path d="M-2 147q10 3 23-7m274-3q0 8-8 21t0 16" stroke="#9a9370" strokeWidth="1.3" fill="none" opacity=".62"/></g>
 </svg>;
});

export function CampoRoot({z,examined}:{z:number;examined:boolean}){
 const bark=useId();
 return <svg className="p1-world-layer" style={{zIndex:z}} viewBox={size} aria-hidden="true" focusable="false">
  <defs><linearGradient id={bark} x2=".3" y2="1"><stop stopColor="#987b53"/><stop offset=".46" stopColor="#5a4a32"/><stop offset="1" stopColor="#3b3829"/></linearGradient></defs>
  <polygon points={points(root,2)} fill="#26382c" opacity=".56"/>
  <path d="M114 122c1-7 6-8 12-13q7-7 15-6 5-1 12 3t18 5l-3 3q-3 1-4 7-5 6-13 8t-17 2l-11-4q-5 0-8-3Z" fill={`url(#${bark})`} stroke="#61533c" strokeWidth=".75"/>
  <path d="M114 122q7-1 14-8t17-9m-21 21q12 2 23-7t21-7m-38 17q15 2 23-3t10-10" stroke="#b39965" strokeWidth="1.55" fill="none" opacity=".76"/>
  <path d="M118 123q8 1 14-6t13-10m-7 22q7-1 15-7t14-7m-18-5q3 3 9 2" stroke="#403822" strokeWidth=".75" fill="none" opacity=".91"/>
  <path d="M120 118q4-5 8-4m-3 1 7-6m17 13 8-5m-2 10 7-4m-33 6 6 1" stroke="#b9a276" strokeWidth=".6" fill="none" opacity=".55"/>
  <path d="M131 109q5-5 10-4m-1 0 6 1m-13 23 4-1m28-8 1-3m-10 8 2-2" stroke="#8fa566" strokeWidth=".85" fill="none"/>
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

export function CampoCore({z,lit,restored}:{z:number;lit:boolean;restored:boolean}){
 const gem=useId();
 return <svg className="p1-world-layer" style={{zIndex:z}} viewBox={size} aria-hidden="true" focusable="false">
  <defs><linearGradient id={gem} x1=".19" x2=".94" y1="0" y2="1"><stop stopColor={lit?'#fff3bb':restored?'#aedfcc':'#4d8983'}/><stop offset="1" stopColor={lit?'#c88a43':restored?'#408376':'#263c48'}/></linearGradient></defs>
  <g transform={`translate(${core.x} ${core.y})`}>
   {(lit||restored)&&<circle cy="-9" r="14" fill={lit?'#ffd767':'#b2f3dd'} opacity=".28" className="p1-core-aura"/>}
   <ellipse cy="2" rx="11.5" ry="4.5" fill="#233630" opacity=".72"/>
   <path d="M-8 1-7-3l3-3h8l4 3 1 4L3 3h-6Z" fill="#4b5b47" stroke="#9ca483" strokeWidth=".76"/>
   <path d="M-7 0-2 2l6-1 4-2" stroke="#c2b38b" strokeWidth=".66" fill="none"/>
   <path d="M0-20 6-11 4-5 0-3-5-6-6-12Z" fill={`url(#${gem})`} stroke={lit?'#fff4cd':restored?'#c2f5ea':'#9bd3b5'} strokeWidth=".8"/>
   <path d="M0-20l-1 8 1 9-5-3-1-6Z" fill={lit?'#ffe5a4':restored?'#75bcab':'#28474e'} opacity=".67"/>
   <path d="M0-20l-.7 8 6.7 1m-6.7-1-.3 9" stroke={lit?'#fff6d6':'#b7ebdd'} opacity=".59" strokeWidth=".55" fill="none"/>
   <circle cx="2" cy="-12" r=".8" fill={lit?'#fff':'#c6e8be'}/>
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
  <path d="M185 126q1-5 8-18l29-2q4 2 9 11l-4 15-30 2Z" fill={`url(#${stone})`} stroke={aligned?'#ffe4a5':'#a0af92'} strokeWidth=".85"/>
  <path d="M185 127l12 7 30-2-1 3-30 3-11-7Z" fill="#2d4b4a"/>
  <path d="M187 126l5-4m2-13 4 1m24-2-3 3m7 18-7 2m-26-2 5 3m-7-9 3-10m34 1 1 4" stroke="#a2b2a2" strokeWidth=".53" opacity=".53" fill="none"/>
  <path d="M208 109v21" stroke={aligned?'#fff2bb':'#9ecac0'} strokeWidth="1.1" strokeDasharray={seen?undefined:'1 2'}/>
  <path d={`M${reflection.reference.x} ${reflection.reference.y-3}l2.5 3-2.5 3-2.5-3Z`} fill={aligned?'#ffe5a3':'#8bd9cf'} stroke="#dce3af" strokeWidth=".55"/>
  {reflection.sockets.map(socket=><circle key={socket.id} cx={socket.point.x} cy={socket.point.y} r={socket.id===selected?2.5:1.8}
   fill={socket.id===selected?(aligned?'#ffdd8c':'#ce8c6f'):'#293b42'} stroke={seen?'#b9c7aa':'#879885'} strokeWidth=".6" />)}
 </svg>;
}

/** Progressive geometry and light. No persistence or action authority lives in a layer. */
export const CampoRestoration=memo(function CampoRestoration({stage}:{stage:CampoRestorationStage}){
 const uid=useId();
 const temporary=stage==='lit';
 const completed=stage==='restored';
 const built=stage==='span'?1:stage==='crossing'?2:stage==='relay'||completed?3:0;
 const segments=[{d:'M255 85q8-8 16-13',point:[269,73]},{d:'M271 72q8-8 17-12',point:[283,63]},{d:'M288 60q12-8 20-12',point:[296,54]}] as const;
 return <svg className="p1-world-layer p1-restoration" data-campo-restoration={stage} viewBox={size} aria-hidden="true" focusable="false">
  <defs><radialGradient id={uid}><stop stopColor={temporary?'#ffe6a1':'#c2f9dc'} stopOpacity=".43"/><stop offset="1" stopColor="#b6f3d7" stopOpacity="0"/></radialGradient></defs>
  <path d="M251 88q13-12 23-18l9-8 11-7 14-9m-54 44q15-11 21-17l13-10 9-6 11-7" stroke={built?'#adac76':'#665d4b'} strokeWidth="1.85" fill="none"/>
  <path d="M258 83l2 4m4-8 2 4m6-10 2 4m4-9 2 4m5-9 2 4m5-9 2 4m5-10 2 4m4-8 2 4" stroke="#a59366" strokeWidth=".85" opacity={built?.85:.45}/>
  {(temporary||stage==='insight'||built>0)&&<ellipse cx={stage==='insight'?250:267} cy="73" rx={built>0?42:24} ry={built>0?34:24} fill={`url(#${uid})`}/>}
  {temporary&&<path d="M250 83q9-9 17-11" stroke="#ffe4a2" strokeWidth="2.4" fill="none" strokeDasharray="2 1.5"/>}
  {stage==='insight'&&<path className="gx3-restoration-mark" d="M249 77l3.3 4-3.3 4-3.3-4Z" fill="#e9f5ae" stroke="#fdf2c3" strokeWidth=".55"/>}
  {segments.slice(0,built).map(({d,point:[x,y]},i)=><g key={i}>
   <path d={d} stroke="#a3ead1" strokeWidth="5" opacity=".24" fill="none"/>
   <path className="gx3-restoration-thread" d={d} stroke={completed?'#defff4':'#a5e9d1'} strokeWidth={completed?2.4:1.6} fill="none"/>
   <path className="p1-mote" style={{animationDelay:`${i*.37}s`}} d={`M${x} ${y-4}l1.8 2.6-1.8 2.6-1.8-2.6Z`} fill="#eeffe1"/>
  </g>)}
  {(built>=2)&&<path d="M263 83q4-6 8-6-1 6-8 8m12-12q3-6 7-6-1 5-7 7m14-9q2-5 8-6-2 5-8 7" fill="#bbd785" stroke="#44694b" strokeWidth=".45"/>}
  {completed&&<>
   <path d="M252 87q9-3 12-11m8 1q7-3 10-10m3 1q6-4 8-9m2 3q4-3 8-10" fill="none" stroke="#c4e792" strokeWidth="1.05"/>
   <path d="M254 87q-4-7-1-10 4 2 3 7m10-5q0-7 4-8 4 3 0 7m15-8q-2-5 2-9 4 3 0 8m11-5q1-7 6-9-1 5-6 9" fill="#dcf8b0" stroke="#526c3e" strokeWidth=".45"/>
  </>}
 </svg>;
});
