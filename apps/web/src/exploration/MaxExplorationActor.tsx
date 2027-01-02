import {approvedMaxAtlas} from "./max-atlas.js";
import {MaxAtlasLayer} from "./MaxAtlasLayer.js";
import React,{useState} from 'react';
import type {ExplorationFacing} from '@sylzei/core';
import type {MaxExplorationSession} from './max-exploration-session.js';

/** Original vector stand-in for internal QA. The existing Max pose is the still fallback. */
export function MaxExplorationActor({art,evolved,facing,phase,effect}:{art:string;evolved:boolean;facing:ExplorationFacing;phase:MaxExplorationSession['phase'];effect?:'activate'}) {
 const [failedArt,setFailedArt]=useState<string|null>(null);
 const animation=phase==='moving'?'walk':phase==='interacting'?(effect??'interact'):'idle';
 const atlas=approvedMaxAtlas(evolved?2:1);
 const stillStyle={objectPosition:'center bottom' as const};
 return <div className="p1-max" data-animation={animation} data-max-art="preview-provisional" data-facing={facing} data-still-unavailable={failedArt===art} data-evolved={evolved}>
  {atlas&&<MaxAtlasLayer key={animation+facing} asset={atlas.clips[animation]} clip={animation} facing={facing}/>}
  <img className="p1-max-still" src={art} style={stillStyle} alt="" draggable={false} onError={()=>setFailedArt(art)} />
  {animation==='activate'&&<span className="p1-activation-ring" aria-hidden="true"/>}
  <svg className="p1-max-vector" viewBox="0 0 78 72" focusable="false" aria-hidden="true">
   <ellipse cx="39" cy="68" rx="22" ry="3" fill="#101b1f" opacity=".68" />
   <g className="p1-max-tail" stroke="#523125" strokeWidth="1.6" strokeLinejoin="round">
    <path d="M26 51C15 59 4 49 4 39c0-13 10-18 18-14 5 3 6 9 2 12-3-4-7-4-8-1-2 7 5 13 13 9Z" fill="#df792e" />
    <path d="M11 28c5-4 11-4 14 1 2 3 2 6-1 8-3-4-7-4-8-1l-3 3Z" fill="#ffe4a2" />
   </g>
   <g className="p1-max-limb p1-max-back-far"><path d="M30 50l3 8-3 7h6" /></g>
   <g className="p1-max-limb p1-max-front-far"><path d="M48 48l2 9 0 8h6" /></g>
   <g className="p1-max-body" stroke="#523125" strokeWidth="1.8" strokeLinejoin="round">
    <path d="M22 47c3-12 18-11 26-7l6 7-5 8H28c-4 0-7-4-6-8Z" fill="#ed8936" />
    <path d="M48 40l7 3 2 8-9 5-5-3Z" fill="#ffe4a2" />
    <path d="M41 31 38 12l11 5L56 4l8 22 8 7-3 8-10 2-12-3Z" fill="#f29942" />
    <path d="m42 26-2-11 9 6-2 5zm10-6 4-11 5 15-4-2z" fill="#f4b89d" strokeWidth="1" />
    <path d="m54 30 6 3 10-1 2 2-3 7-8 2-11-3z" fill="#fff0c5" stroke="none" />
    <path d="m69 31 4 3-2 3-3-2Z" fill="#4a2c23" stroke="none" />
    <ellipse cx="59.5" cy="28" rx="2" ry="2.7" fill="#402b25" stroke="none" />
    <path d="m41 40 12 4" fill="none" stroke="#24817f" strokeWidth="3" />
    <circle cx="49" cy="45" r="2.6" fill="#f9d264" strokeWidth="1" />
    {evolved&&<g fill="none" stroke="#ad5bd9" strokeWidth="1.4"><path d="m40 16 8 5m6-8 3-5 3 10"/><path d="M6 37q3-9 9-10"/></g>}
   </g>
   <g className="p1-max-limb p1-max-back-near"><path d="M26 50l2 8-3 8h6" /></g>
   <g className="p1-max-limb p1-max-front-near"><path d="M45 49l-1 9 2 8h6" /></g>
  </svg>
 </div>;
}
