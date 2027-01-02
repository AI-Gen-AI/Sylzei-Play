import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {adaptNovaN3} from "../src/mechanics/scene-contract/scene-n2-adapter.mjs";
import {route,atDistance,logical} from "../src/mechanics/scene-contract/scene-contract.mjs";
const art=JSON.parse(readFileSync(new URL("../src/mechanics/scene-contract/scene-nova-n3-v01.json",import.meta.url),"utf8"));
const scene=adaptNovaN3(art);
const ids=[null,...art.stations.map(s=>s.id)];
assert.equal(new Set([art.actor_spawn,...art.stations.map(s=>s.approach)].map(p=>p.join(","))).size,5);
const inside=(x,y)=>{let hit=false;const poly=art.walkable_polygon;for(let i=0,j=poly.length-1;i<poly.length;j=i++){const [xi,yi]=poly[i],[xj,yj]=poly[j];if((yi>y)!==(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)hit=!hit;}return hit;};
let count=0,samples=0;
for(const a of ids)for(const b of ids){
 const r=route(scene,a,b);
 assert(a===b||r.lengthPx>0);
 const steps=Math.max(1,Math.ceil(r.lengthPx/2));
 for(let k=0;k<=steps;k++){
  const [x,y]=logical(atDistance(r.path,k/steps));
  for(let i=0;i<32;i++){const t=2*Math.PI*i/32;assert(inside(x+31*Math.cos(t),y+11*Math.sin(t)),`floor ${a}->${b} at ${x},${y}`);}
  for(const s of art.stations)assert(Math.hypot((x-s.base[0])/(31+s.footprint[0]/2),(y-s.base[1])/(11+s.footprint[1]/2))>1,`collision ${a}->${b} with ${s.id} at ${x},${y}`);
  samples++;
 }
 count++;
}
console.log("N3 routes "+count+"/"+count+"; sampled ground contacts "+samples+"; 5 unique supports.");
