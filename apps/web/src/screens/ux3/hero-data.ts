import {ENVIRONMENT_ART} from "../../content/media.js";
import {SCENE_COMPANIONS,maxSceneBody} from "../../mechanics/SceneCompanion.js";
import type {Hero,HeroProgress,WorldProgress} from "./progress.js";

export interface HeroInfo{
  id:"max"|"nova";spec:string;region:string;area:string;art:string;subject:string;game:string;
  story:string;description:string;goals:string[];
}
export const HEROES:Record<Hero,HeroInfo>={
  Max:{id:"max",spec:"Logizei",region:"Llanuras de la Práctica",area:"Campo de los Ensayos",art:ENVIRONMENT_ART.campoEnsayos,
    subject:"Geometría",game:"Simetría",story:"El Núcleo Latente de Simetría",description:"Aprende a reconocer y construir reflejos.",
    goals:["Reconocer figuras simétricas","Detectar errores de simetría","Reconstruir reflejos","Aplicar en un problema nuevo"]},
  Nova:{id:"nova",spec:"Techzei",region:"Ciudadela Central",area:"Ciudadela Central",art:ENVIRONMENT_ART.ciudadela,
    subject:"Tecnología",game:"Conexiones",story:"El relé de la Ciudadela",description:"Descubre cómo funcionan los sistemas.",
    goals:["Comprender los componentes","Activar una secuencia","Diagnosticar dependencias","Aplicar en otra red"]},
};
export const HERO_KEYS=["Max","Nova"] as const;
export const heroFromId=(id:string):Hero=>id==="nova"?"Nova":"Max";

const GOAL_BY_NODE:Record<Hero,Record<string,number>>={
  Max:{N1:0,N2:1,N3:2,N4:2,N5:3},
  Nova:{N1:0,N2:1,N3:2,N4:3},
};
export function nextObjective(hero:Hero,p:HeroProgress):string{
  const goals=HEROES[hero].goals;
  if(p.status==="COMPLETED")return goals[goals.length-1]!;
  return goals[GOAL_BY_NODE[hero][p.nodeId]??0]!;
}
export function heroSprite(hero:Hero,progress:WorldProgress|null):string{
  return hero==="Nova"?SCENE_COMPANIONS.novaExplorer:maxSceneBody(progress?.maxTier??1);
}
export function formLabel(hero:Hero,progress:WorldProgress|null):string{
  return hero==="Max"&&progress?.maxTier===2?"II · Aprendiz":"I · Explorador";
}
export type RouteState="done"|"ready"|"locked";
export function routeState(i:number,p:HeroProgress):RouteState{
  return i<p.done?"done":i===p.next&&p.status!=="COMPLETED"?"ready":p.status==="COMPLETED"?"done":"locked";
}
/** Hero offered on Inicio: the last one touched, otherwise the first adventure still open. */
export function defaultHero(progress:WorldProgress|null):Hero{
  if(!progress)return "Max";
  return progress.Max.status==="COMPLETED"&&progress.Nova.status!=="COMPLETED"?"Nova":"Max";
}
export const STAGE_LABELS=["Comprender","Aplicar","Consolidar"] as const;
const STAGE_INDEX:Record<string,number>={NONE:0,COMPREHENDED:1,APPLIED:2,CONSOLIDATED:3};
export const stageIndex=(stage:string)=>STAGE_INDEX[stage]??0;
export const STATUS_LABEL={NOT_STARTED:"Disponible",IN_PROGRESS:"En curso",COMPLETED:"Completada"} as const;
export const WORLD_STATUS={NOT_STARTED:"DISPONIBLE",IN_PROGRESS:"EN_CURSO",COMPLETED:"COMPLETADA"} as const;
