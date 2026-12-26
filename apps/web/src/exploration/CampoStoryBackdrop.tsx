import React,{memo} from 'react';
import {CampoCore,CampoForeground,CampoReflection,CampoRoot,CampoTerrain,CampoRestoration} from './CampoTerrain.js';
import {MaxExplorationActor} from './MaxExplorationActor.js';
import type {CampoRestorationStage} from './campo-journey.js';

const positions:Record<string,{x:number;y:number}>={N1:{x:247,y:99},N2:{x:229,y:137},N3:{x:252,y:93},N4:{x:272,y:78},N5:{x:276,y:77}};
/** Scenic crop of the existing 300×200 level. Boards use their original focus and evaluator. */
export const CampoStoryBackdrop=memo(function CampoStoryBackdrop({node,stage,art,evolved,aligned,flash}:{node:string;stage:CampoRestorationStage;art:string;evolved:boolean;aligned:boolean;flash:number}){
 const p=positions[node]??positions.N1!;
 return <div className="p1-campo-story-backdrop gx3-story-backdrop" aria-hidden="true" data-gx3-station={node}>
  <div className="gx3-stage-plane">
   <CampoTerrain/><CampoRestoration stage={stage}/>
   <CampoRoot z={3} examined={false}/><CampoReflection z={4} seen={node==='N2'||aligned} aligned={aligned} selected={null}/>
   <CampoCore z={4} lit={stage==='lit'} restored={stage!=='dormant'&&stage!=='lit'}/>
   <div className="p1-actor gx3-story-actor" style={{left:`${100*p.x/300}%`,top:`${p.y/2}%`,width:`${7+p.y/55}%`,zIndex:5}}>
    <MaxExplorationActor key={flash} art={art} evolved={evolved} facing="LEFT" phase={flash?'interacting':'idle'} effect={flash?'activate':undefined}/>
   </div>
   <CampoForeground z={6}/>
   <span className="gx3-station-mark" style={{left:`${100*(p.x-11)/300}%`,top:`${(p.y-5)/2}%`}}><i/></span>
  </div>
 </div>;
});
