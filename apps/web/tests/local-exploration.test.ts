import {describe,expect,it} from 'vitest';
import {advanceExploration as next,CAMPO_NUCLEO as g,clearPath,initialExploration,objectInRange} from '../src/exploration/local-exploration';
import type {ExplorationState,Point} from '../src/exploration/local-exploration';

const start=()=>initialExploration(g);
const to=(s:ExplorationState,position:Point)=>next(g,s,{type:'moveTo',position},0);
const run=(initial:ExplorationState)=>{
 let s=initial;
 for(let i=0;i<100&&s.destination;i++)s=next(g,s,null,17);
 return s;
};
const core=()=>({type:'interact' as const,objectId:'nucleo'});

describe('P1 fallback local',()=>{
 it('keeps spawn and collision footprint inside the scene',()=>{
  const s=start();
  expect(clearPath(g,s.position,s.position)).toBe(true);
  for(const p of [{x:0,y:151},{x:293,y:151},{x:50,y:36},{x:50,y:192},{x:NaN,y:10}]){
   const stopped=to(s,p);
   expect(stopped.position).toEqual(g.spawn);
   expect(stopped.phase).toBe('blocked');
  }
 });
 it('rejects direct and diagonal passages across an obstacle even if endpoints are free',()=>{
  const s=start();
  const target={x:250,y:46};
  expect(clearPath(g,target,target)).toBe(true);
  expect(to(s,target)).toMatchObject({position:s.position,phase:'blocked',destination:null});
  expect(clearPath(g,{x:80,y:54},{x:250,y:54})).toBe(false); // only the footprint touches
  expect(clearPath(g,{x:80,y:51},{x:250,y:51})).toBe(true);
 });
 it('advances a detour through independently confirmed positions',()=>{
  const s=start();
  const moving=to(s,{x:150,y:151});
  expect(moving.position).toEqual(s.position);
  expect(moving.phase).toBe('moving');
  const arrived=run(to(run(moving),{x:250,y:151}));
  expect(arrived).toMatchObject({position:{x:250,y:151},phase:'idle',destination:null});
  expect(run(to(arrived,{x:250,y:46})).position).toEqual({x:250,y:46});
 });
 it('caps long frames, normalizes diagonals and refuses obstacle penetration',()=>{
  const s={...start(),position:{x:124,y:82}};
  const intent={type:'moveVector' as const,vector:{x:1,y:0}};
  expect(next(g,s,intent,100000)).toMatchObject({position:s.position,phase:'blocked'});
  const forward=next(g,start(),{type:'moveVector',vector:{x:1,y:-1}},7000);
  expect(Math.hypot(forward.position.x-50,forward.position.y-151)).toBeCloseTo(8.4);
 });
 it('prevents queued arrival after cancellation and increments revisions once per update',()=>{
  const moving=next(g,to(start(),{x:250,y:151}),null,17);
  const stopped=next(g,moving,{type:'cancel'},0);
  expect(stopped).toMatchObject({position:moving.position,phase:'idle',destination:null,revision:moving.revision+1});
  expect(next(g,stopped,null,99999)).toBe(stopped);
 });
 it('enforces range and line of sight, toggling local state only after confirmed arrival',()=>{
  const s=start();
  expect(next(g,s,core(),0)).toMatchObject({result:'outOfRange',activeObject:null});
  const near={...s,position:{x:250,y:46}};
  expect(objectInRange(g,{...near,phase:'moving'},'nucleo')).toBe(false);
  const gWithObstruction={...g,obstacles:[{x:257,y:41,width:2,height:10}]};
  expect(objectInRange(gWithObstruction,near,'nucleo')).toBe(false);
  const activated=next(g,near,core(),0);
  expect(activated).toMatchObject({activeObject:'nucleo',phase:'interacting',result:'activated',revision:1,position:near.position});
  expect(next(g,activated,core(),0)).toMatchObject({activeObject:null,result:'deactivated',revision:2});
  expect(start().activeObject).toBeNull();
 });
});
