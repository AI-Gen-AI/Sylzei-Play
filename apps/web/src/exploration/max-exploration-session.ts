import {
 actorMotion,canTraverseExploration,computeRenderOrder,createExplorationState,distance,hasExplorationLineOfSight,
 inspectReflection,interactExploration,stepExploration,type ExplorationScene,type ExplorationState,type Vec2,
} from '@sylzei/core';
import {CAMPO_REFLECTION} from './campo-scene.js';

export type Point=Readonly<Vec2>;
export type ExplorationIntent=
 | {type:'moveVector';vector:Point}
 | {type:'moveTo';position:Point}
 | {type:'cancel'}
 | {type:'settleInteraction'}
 | {type:'tryReflection';socketId:string}
 | {type:'interact';objectId:string};
export type MaxExplorationSession=Readonly<{
 engine:ExplorationState;
 phase:'idle'|'moving'|'blocked'|'interacting';
 destination:Point|null;
 result:'blocked'|'outOfRange'|'activated'|'deactivated'|'rootExamined'|'reflectionDiscovered'|'reflectionRange'|'reflectionHeight'|'reflectionDistance'|'reflectionAligned'|null;
 coreLit:boolean;
 rootExamined:boolean;
 reflectionDiscovered:boolean;
 reflectionAligned:boolean;
 reflectionSelected:string|null;
 requested?:string;
}>;

export const initialExploration=(scene:ExplorationScene):MaxExplorationSession=>({
 engine:createExplorationState(scene),phase:'idle',destination:null,result:null,coreLit:false,rootExamined:false,reflectionDiscovered:false,reflectionAligned:false,reflectionSelected:null,
});
const MAX_FRAME_MS=40;
const ARRIVAL_EPSILON=1e-7;
const zero={x:0,y:0};
const quiet=(engine:ExplorationState):ExplorationState=>({...engine,velocity:zero,blocked:false});
const revise=(s:MaxExplorationSession,changes:Partial<MaxExplorationSession>):MaxExplorationSession=>({
 ...s,...changes,engine:{...(changes.engine??s.engine),revision:s.engine.revision+1},
});
const blocked=(s:MaxExplorationSession,engine=s.engine):MaxExplorationSession=>
 s.phase==='blocked'&&!s.destination&&engine.position===s.engine.position?s:
 revise(s,{engine:{...quiet(engine),blocked:true},phase:'blocked',destination:null,result:'blocked'});

export function objectInRange(scene:ExplorationScene,s:MaxExplorationSession,id:string):boolean {
 const target=scene.interactables.find(object=>object.id===id);
 return !!target&&s.phase!=='moving'&&distance(s.engine.position,target.position)<=target.proximityRadius&&
  hasExplorationLineOfSight(scene,s.engine,target.position);
}

export function renderDepths(scene:ExplorationScene,s:MaxExplorationSession):Map<string,number> {
 return new Map(computeRenderOrder(scene,s.engine).map(item=>[item.id,item.zIndex]));
}

// Input and presentation adapter. All movement, spatial permission and depth use @sylzei/core.
export function advanceExploration(scene:ExplorationScene,s:MaxExplorationSession,intent:ExplorationIntent|null,dtMs:number):MaxExplorationSession {
 const engine=s.engine;
 if(intent?.type==='cancel')return s.phase==='idle'&&!s.destination&&!s.result?s:
  revise(s,{engine:quiet(engine),phase:'idle',destination:null,result:null});
 if(intent?.type==='settleInteraction')return s.phase==='interacting'?revise(s,{phase:'idle'}):s;
 if(intent?.type==='tryReflection'){
  if(!s.reflectionDiscovered||s.reflectionAligned)return s;
  if(!objectInRange(scene,s,CAMPO_REFLECTION.id))return revise(s,{result:'reflectionRange'});
  const result=inspectReflection(CAMPO_REFLECTION,intent.socketId);
  if(result==='unknown-socket')return s;
  return revise(s,{phase:'interacting',destination:null,reflectionSelected:intent.socketId,reflectionAligned:result==='aligned',
   result:result==='height'?'reflectionHeight':result==='distance'?'reflectionDistance':'reflectionAligned'});
 }
 if(intent?.type==='interact'){
  if(s.phase==='moving')return revise(s,{result:'outOfRange',requested:intent.objectId});
  const action=interactExploration(scene,engine,intent.objectId);
  if(action.event.type!=='ACTIVATED')return revise(s,{result:'outOfRange',requested:intent.objectId});
  if(action.event.targetId===CAMPO_REFLECTION.id)return revise(s,{engine:action.state,phase:'interacting',destination:null,reflectionDiscovered:true,result:s.reflectionAligned?'reflectionAligned':'reflectionDiscovered'});
  if(action.event.targetId==='huella-raiz')return revise(s,{engine:action.state,phase:'interacting',destination:null,rootExamined:true,result:'rootExamined'});
  if(action.event.targetId!=='nucleo')return s;
  // Only this local display toggles; the engine response authorizes it once per request.
  return revise(s,{engine:action.state,phase:'interacting',destination:null,coreLit:!s.coreLit,result:s.coreLit?'deactivated':'activated'});
 }
 if(intent?.type==='moveTo'){
  const dest=intent.position;
  if(!canTraverseExploration(scene,engine,engine.position,dest))return blocked(s);
  if(distance(engine.position,dest)<=ARRIVAL_EPSILON)return advanceExploration(scene,s,{type:'cancel'},0);
  return revise(s,{phase:'moving',destination:dest,result:null});
 }
 const dt=Number.isFinite(dtMs)?Math.min(MAX_FRAME_MS,Math.max(0,dtMs))/1000:0;
 if(!dt)return s;
 if(intent?.type==='moveVector'){
  const {x,y}=intent.vector;
  if(!Number.isFinite(x)||!Number.isFinite(y)||(!x&&!y))return s;
  const next=stepExploration(scene,engine,intent.vector,dt);
  if(actorMotion(next)==='blocked'&&distance(engine.position,next.position)<=ARRIVAL_EPSILON)return blocked(s,next);
  return revise(s,{engine:next,phase:'moving',destination:null,result:null});
 }
 const dest=s.destination;
 if(!dest)return s;
 const remaining=distance(engine.position,dest);
 if(remaining<=ARRIVAL_EPSILON)return advanceExploration(scene,s,{type:'cancel'},0);
 const maxDistance=scene.actor.speed*dt;
 const divisor=Math.max(maxDistance,remaining);
 const vector={x:(dest.x-engine.position.x)/divisor,y:(dest.y-engine.position.y)/divisor};
 const next=stepExploration(scene,engine,vector,dt);
 if(next.blocked)return blocked(s,next);
 const arrived=distance(next.position,dest)<=ARRIVAL_EPSILON;
 return revise(s,{engine:arrived?{...quiet(next),position:{...dest}}:next,
  phase:arrived?'idle':'moving',destination:arrived?null:dest,result:null});
}

export {CAMPO_NUCLEO,SCENE_SIZE,WAYPOINTS} from './campo-scene.js';
