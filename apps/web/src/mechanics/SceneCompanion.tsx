import React from "react";
import "./scene-companion.css";

export const SCENE_COMPANIONS={
 maxExplorer:"/assets/companions/max-explorer.png",
 maxApprentice:"/assets/companions/max-apprentice.png",
 novaExplorer:"/assets/companions/nova-explorer.png",
} as const;
export type CompanionState="idle"|"approach"|"interacting"|"working"|"blocked"|"result";
export function maxSceneBody(tier:number){return tier===2?SCENE_COMPANIONS.maxApprentice:SCENE_COMPANIONS.maxExplorer;}
/** Static approved-source pose, translated as a whole; no fabricated gait or morph. */
export function SceneCompanion({name,art,state}:{name:"Max"|"Nova";art:string;state:CompanionState}){
 return <span className="scene-companion" data-companion-body={name.toLowerCase()} data-companion-state={state}>
  <img src={art} alt={name+" · cuerpo completo provisional"} draggable={false}/>
 </span>;
}
