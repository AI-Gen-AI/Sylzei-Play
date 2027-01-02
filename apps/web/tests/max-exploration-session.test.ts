import {describe,expect,it} from 'vitest';
import {advanceExploration as next,CAMPO_NUCLEO as g,initialExploration,objectInRange,renderDepths} from '../src/exploration/max-exploration-session';
import type {MaxExplorationSession,Point} from '../src/exploration/max-exploration-session';

const start=()=>initialExploration(g);
const to=(s:MaxExplorationSession,position:Point)=>next(g,s,{type:'moveTo',position},0);
const run=(initial:MaxExplorationSession)=>{
 let s=initial;
 for(let i=0;i<100&&s.destination;i++)s=next(g,s,null,17);
 return s;
};
const core=()=>({type:'interact' as const,objectId:'nucleo'});

describe('P1 integrated exploration session',()=>{
 it('keeps spawn and collision footprint inside the scene',()=>{
  const s=start();
  expect(s.engine.position).toEqual(g.spawn);
  for(const p of [{x:0,y:151},{x:293,y:151},{x:50,y:36},{x:50,y:192},{x:NaN,y:10}]){
   const stopped=to(s,p);
   expect(stopped.engine.position).toEqual(g.spawn);
   expect(stopped.phase).toBe('blocked');
  }
 });
 it('rejects direct and diagonal passages across an obstacle even if endpoints are free',()=>{
  const s=start();
  const target={x:250,y:83};
  expect(run(to(run(to(run(to(s,{x:150,y:155})),{x:228,y:144})),target)).engine.position).toEqual(target);
  expect(to(s,target)).toMatchObject({engine:{position:s.engine.position},phase:'blocked',destination:null});
 });
 it('advances a detour through independently confirmed positions',()=>{
  const s=start();
  const moving=to(s,{x:150,y:155});
  expect(moving.engine.position).toEqual(s.engine.position);
  expect(moving.phase).toBe('moving');
  const arrived=run(to(run(moving),{x:228,y:144}));
  expect(arrived).toMatchObject({engine:{position:{x:228,y:144}},phase:'idle',destination:null});
  expect(run(to(arrived,{x:250,y:83})).engine.position).toEqual({x:250,y:83});
 });
 it('caps long frames, normalizes diagonals and refuses obstacle penetration',()=>{
  const base=start();
  const s={...base,engine:{...base.engine,position:{x:150,y:143}}};
  const intent={type:'moveVector' as const,vector:{x:0,y:-1}};
  const moved=next(g,s,intent,100000);
  expect(moved.engine.position.y).toBeGreaterThan(137);
  expect(next(g,moved,intent,100000).phase).toBe('blocked');
  const forward=next(g,start(),{type:'moveVector',vector:{x:1,y:-1}},7000);
  expect(Math.hypot(forward.engine.position.x-50,forward.engine.position.y-151)).toBeCloseTo(g.actor.speed*.04);
 });
 it('prevents queued arrival after cancellation and increments revisions once per update',()=>{
  const moving=next(g,to(start(),{x:228,y:144}),null,17);
  const stopped=next(g,moving,{type:'cancel'},0);
  expect(stopped).toMatchObject({engine:{position:moving.engine.position,revision:moving.engine.revision+1},phase:'idle',destination:null});
  expect(next(g,stopped,null,99999)).toBe(stopped);
 });
 it('enforces range and line of sight, toggling local state only after confirmed arrival',()=>{
  const s=start();
  expect(next(g,s,core(),0)).toMatchObject({result:'outOfRange',coreLit:false});
  const near={...s,engine:{...s.engine,position:{x:250,y:83}}};
  expect(objectInRange(g,{...near,phase:'moving'},'nucleo')).toBe(false);
  const gWithObstruction={...g,obstacles:[{id:'w',kind:'STATIC' as const,polygon:[{x:254,y:72},{x:256,y:72},{x:256,y:86},{x:254,y:86}]}]};
  expect(objectInRange(gWithObstruction,near,'nucleo')).toBe(false);
  const activated=next(g,near,core(),0);
  expect(activated).toMatchObject({coreLit:true,phase:'interacting',result:'activated',engine:{revision:1,position:near.engine.position,flags:[],collectedIds:[]}});
  expect(next(g,activated,core(),0)).toMatchObject({coreLit:false,result:'deactivated',engine:{revision:2}});
  expect(start().coreLit).toBe(false);
  expect(renderDepths(g,start()).get('actor')).toBeGreaterThan(renderDepths(g,start()).get('raiz')!);
 });
 it('allows root discovery from the path, independent of core and progression',()=>{
  const s=start();const root={type:'interact' as const,objectId:'huella-raiz'};
  expect(next(g,s,root,0)).toMatchObject({rootExamined:false,result:'outOfRange'});
  const north=run(to(run(to(s,{x:75,y:111})),{x:108,y:112}));
  expect(north.engine.position).toEqual({x:108,y:112});
  expect(objectInRange(g,north,root.objectId)).toBe(false);
  const atRoot=run(to(s,{x:150,y:155}));
  expect(objectInRange(g,atRoot,root.objectId)).toBe(true);
  const examined=next(g,atRoot,root,0);
  expect(examined).toMatchObject({rootExamined:true,coreLit:false,result:'rootExamined',phase:'interacting',engine:{flags:[],collectedIds:[]}});
  expect(next(g,examined,{type:'settleInteraction'},0)).toMatchObject({rootExamined:true,phase:'idle',result:'rootExamined'});
  expect(start().rootExamined).toBe(false);
 });
 it('sorts the same foreground root by relative foot depth without affecting collision',()=>{
  const s=start();
  const behind=run(to(s,{x:102,y:136}));
  expect(behind.engine.position).toEqual({x:102,y:136});
  expect(renderDepths(g,behind).get('actor')).toBeLessThan(renderDepths(g,behind).get('pastos-del-sendero')!);
  const front=run(to(s,{x:102,y:168}));
  expect(front.engine.position).toEqual({x:102,y:168});
  expect(renderDepths(g,front).get('actor')).toBeGreaterThan(renderDepths(g,front).get('pastos-del-sendero')!);
 });

 it('checks local reflection only after discoverable arrival, with recoverable feedback and no progress',()=>{
  let s=start();const inspect={type:'interact' as const,objectId:'mesa-reflejo'};
  const trySocket=(socketId:string)=>({type:'tryReflection' as const,socketId});
  expect(next(g,s,trySocket('junto-al-surco'),0)).toBe(s);
  expect(next(g,s,inspect,0)).toMatchObject({reflectionDiscovered:false,result:'outOfRange'});
  s=run(to(run(to(s,{x:150,y:155})),{x:228,y:144}));
  expect(s.engine.position).toEqual({x:228,y:144});
  s=next(g,s,inspect,0);
  expect(s).toMatchObject({reflectionDiscovered:true,reflectionAligned:false});
  expect(next(g,to(s,{x:250,y:83}),trySocket('junto-al-surco'),0)).toMatchObject({reflectionAligned:false,result:'reflectionRange'});
  expect(next(g,s,trySocket('hacia-el-sendero'),0)).toMatchObject({reflectionAligned:false,result:'reflectionHeight'});
  expect(next(g,s,trySocket('al-borde'),0)).toMatchObject({reflectionAligned:false,result:'reflectionDistance'});
  const aligned=next(g,s,trySocket('junto-al-surco'),0);
  expect(aligned).toMatchObject({reflectionAligned:true,coreLit:false,result:'reflectionAligned',engine:{flags:[],collectedIds:[]}});
  expect(next(g,aligned,trySocket('al-borde'),0)).toBe(aligned);
  expect(start()).toMatchObject({reflectionDiscovered:false,reflectionAligned:false});
 });

});
