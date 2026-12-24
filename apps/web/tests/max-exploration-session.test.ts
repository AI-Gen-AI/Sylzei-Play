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
  const target={x:250,y:46};
  expect(to(s,target)).toMatchObject({engine:{position:s.engine.position},phase:'blocked',destination:null});
 });
 it('advances a detour through independently confirmed positions',()=>{
  const s=start();
  const moving=to(s,{x:150,y:151});
  expect(moving.engine.position).toEqual(s.engine.position);
  expect(moving.phase).toBe('moving');
  const arrived=run(to(run(moving),{x:250,y:151}));
  expect(arrived).toMatchObject({engine:{position:{x:250,y:151}},phase:'idle',destination:null});
  expect(run(to(arrived,{x:250,y:46})).engine.position).toEqual({x:250,y:46});
 });
 it('caps long frames, normalizes diagonals and refuses obstacle penetration',()=>{
  const base=start();
  const s={...base,engine:{...base.engine,position:{x:124,y:82}}};
  const intent={type:'moveVector' as const,vector:{x:1,y:0}};
  const moved=next(g,s,intent,100000);
  expect(moved.engine.position.x).toBeLessThan(130);
  expect(next(g,moved,intent,100000).phase).toBe('blocked');
  const forward=next(g,start(),{type:'moveVector',vector:{x:1,y:-1}},7000);
  expect(Math.hypot(forward.engine.position.x-50,forward.engine.position.y-151)).toBeCloseTo(8.4);
 });
 it('prevents queued arrival after cancellation and increments revisions once per update',()=>{
  const moving=next(g,to(start(),{x:250,y:151}),null,17);
  const stopped=next(g,moving,{type:'cancel'},0);
  expect(stopped).toMatchObject({engine:{position:moving.engine.position,revision:moving.engine.revision+1},phase:'idle',destination:null});
  expect(next(g,stopped,null,99999)).toBe(stopped);
 });
 it('enforces range and line of sight, toggling local state only after confirmed arrival',()=>{
  const s=start();
  expect(next(g,s,core(),0)).toMatchObject({result:'outOfRange',coreLit:false});
  const near={...s,engine:{...s.engine,position:{x:250,y:46}}};
  expect(objectInRange(g,{...near,phase:'moving'},'nucleo')).toBe(false);
  const gWithObstruction={...g,obstacles:[{id:'w',kind:'STATIC' as const,polygon:[{x:257,y:41},{x:259,y:41},{x:259,y:51},{x:257,y:51}]}]};
  expect(objectInRange(gWithObstruction,near,'nucleo')).toBe(false);
  const activated=next(g,near,core(),0);
  expect(activated).toMatchObject({coreLit:true,phase:'interacting',result:'activated',engine:{revision:1,position:near.engine.position,flags:[],collectedIds:[]}});
  expect(next(g,activated,core(),0)).toMatchObject({coreLit:false,result:'deactivated',engine:{revision:2}});
  expect(start().coreLit).toBe(false);
  expect(renderDepths(g,start()).get('actor')).toBeGreaterThan(renderDepths(g,start()).get('roca')!);
 });
});
