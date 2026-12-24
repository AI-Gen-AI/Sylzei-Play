/** Temporary 3.1.5.03 substitute. No DOM, rendering, storage or progression. */
export type Point = Readonly<{x: number; y: number}>;
export type Rectangle = Readonly<{x: number; y: number; width: number; height: number}>;
export type SceneGeometry = Readonly<{
 sceneId: string;
 bounds: Rectangle;
 obstacles: readonly Rectangle[];
 spawn: Point;
 footprint: Point;
 objects: readonly Readonly<{id: string; position: Point; range: number}>[];
 waypoints: readonly Readonly<{label: string; position: Point}>[];
}>;
export type ExplorationIntent =
 | {type: 'moveVector'; vector: Point}
 | {type: 'moveTo'; position: Point}
 | {type: 'cancel'}
 | {type: 'interact'; objectId: string};
export type ExplorationState = Readonly<{
 position: Point;
 facing: 'left' | 'right';
 phase: 'idle' | 'moving' | 'blocked' | 'interacting';
 revision: number;
 destination: Point | null;
 result: 'blocked' | 'outOfRange' | 'activated' | 'deactivated' | null;
 activeObject: string | null;
}>;
export const SCENE_SIZE = {width: 300, height: 200} as const;
export const CAMPO_NUCLEO: SceneGeometry = {
 sceneId: 'campo-ensayos-local',
 bounds: {x: 7, y: 36, width: 286, height: 156},
 // The same rectangle draws the rock footprint and blocks movement.
 obstacles: [{x: 137, y: 57, width: 38, height: 66}],
 spawn: {x: 50, y: 151},
 footprint: {x: 7, y: 5},
 objects: [{id: 'nucleo', position: {x: 267, y: 46}, range: 22}],
 waypoints: [
  {label:'Mirador',position:{x:50,y:46}}, {label:'Núcleo',position:{x:250,y:46}},
  {label:'Entrada',position:{x:50,y:151}}, {label:'Sendero',position:{x:150,y:151}}, {label:'Claro',position:{x:250,y:151}},
 ],
};
export const initialExploration = (geometry: SceneGeometry): ExplorationState => ({
 position: geometry.spawn, facing: 'right', phase: 'idle', revision: 0, destination: null,
 result: null, activeObject: null,
});
const finite = (p: Point) => Number.isFinite(p.x) && Number.isFinite(p.y);
const validPoint = (g: SceneGeometry, p: Point) => finite(p) &&
 p.x >= g.bounds.x + g.footprint.x && p.x <= g.bounds.x + g.bounds.width - g.footprint.x &&
 p.y >= g.bounds.y + g.footprint.y && p.y <= g.bounds.y + g.bounds.height - g.footprint.y;

// Sweep the actor's foot centre through inflated obstacles (Minkowski sum). Contact is solid.
function intersects(a: Point, b: Point, r: Rectangle, padding: Point): boolean {
 let first = 0;
 let last = 1;
 for (const [origin,end,min,max] of [
  [a.x,b.x,r.x-padding.x,r.x+r.width+padding.x],
  [a.y,b.y,r.y-padding.y,r.y+r.height+padding.y],
 ] as const) {
  const delta = end-origin;
  if (delta === 0) { if (origin<min || origin>max) return false; continue; }
  const t0 = (min-origin)/delta;
  const t1 = (max-origin)/delta;
  first = Math.max(first,Math.min(t0,t1));
  last = Math.min(last,Math.max(t0,t1));
  if (first>last) return false;
 }
 return true;
}
export const clearPath = (g: SceneGeometry,a: Point,b: Point) => validPoint(g,a) && validPoint(g,b) &&
 !g.obstacles.some(r=>intersects(a,b,r,g.footprint));
export const objectInRange = (g: SceneGeometry,s: ExplorationState,id: string) => {
 const o=g.objects.find(value=>value.id===id);
 if (!o || s.phase==='moving' || Math.hypot(o.position.x-s.position.x,o.position.y-s.position.y)>o.range) return false;
 return !g.obstacles.some(r=>intersects(s.position,o.position,r,{x:0,y:0}));
};
const facing = (s: ExplorationState, dx: number) => dx<0?'left':dx>0?'right':s.facing;
const change = (s: ExplorationState,delta: Partial<ExplorationState>): ExplorationState => ({...s,...delta,revision:s.revision+1});
const blocked = (s: ExplorationState) => s.phase==='blocked' && !s.destination ? s :
 change(s,{phase:'blocked',destination:null,result:'blocked'});
const step = (dtMs:number) => Number.isFinite(dtMs) ? Math.min(40,Math.max(0,dtMs)) * 0.21 : 0;

export function advanceExploration(g:SceneGeometry,s:ExplorationState,intent:ExplorationIntent|null,dtMs:number):ExplorationState {
 if (intent?.type==='cancel') return s.phase==='idle' && !s.destination && !s.result ? s :
  change(s,{phase:'idle',destination:null,result:null});
 if (intent?.type==='interact') {
  if (!objectInRange(g,s,intent.objectId)) return change(s,{result:'outOfRange'});
  const active=s.activeObject!==intent.objectId;
  return change(s,{phase:'interacting',destination:null,activeObject:active?intent.objectId:null,result:active?'activated':'deactivated'});
 }
 if (intent?.type==='moveVector') {
  const v=intent.vector;
  const magnitude=Math.hypot(v.x,v.y);
  const distance=step(dtMs);
  if (!Number.isFinite(magnitude) || magnitude===0 || !distance) return s;
  const position={x:s.position.x+v.x/magnitude*distance,y:s.position.y+v.y/magnitude*distance};
  if (!clearPath(g,s.position,position)) return blocked(s);
  return change(s,{position,facing:facing(s,v.x),phase:'moving',destination:null,result:null});
 }
 if (intent?.type==='moveTo') {
  if (!clearPath(g,s.position,intent.position)) return blocked(s);
  if (s.position.x===intent.position.x && s.position.y===intent.position.y) return s;
  return change(s,{destination:intent.position,phase:'moving',facing:facing(s,intent.position.x-s.position.x),result:null});
 }
 if (!s.destination) return s;
 const {x,y}=s.position;
 const dx=s.destination.x-x,dy=s.destination.y-y;
 const remaining=Math.hypot(dx,dy),distance=step(dtMs);
 if (!distance) return s;
 const arrived=distance>=remaining;
 const position=arrived?s.destination:{x:x+dx*distance/remaining,y:y+dy*distance/remaining};
 if (!clearPath(g,s.position,position)) return blocked(s);
 return change(s,{position,phase:arrived?'idle':'moving',destination:arrived?null:s.destination,result:null});
}
