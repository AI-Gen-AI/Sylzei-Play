import {useEffect,useRef,useState} from "react";
import {atDistance,route,type Point,type Scene} from "./scene-contract/scene-contract.mjs";

type Walk={path:Point[];length:number;progress:number};
type Travel={current:string|null;target:string|null;point:Point;moving:boolean};
const distance=(a:Point,b:Point)=>Math.hypot((b[0]-a[0])*12.8,(b[1]-a[1])*7.2);
const length=(path:Point[])=>path.slice(1).reduce((sum,p,i)=>sum+distance(path[i]!,p),0);
function visited(plan:Walk):Point[]{
 const points:Point[]=[plan.path[0]!];
 let left=plan.length*plan.progress;
 for(let i=1;i<plan.path.length;i++){
  const a=plan.path[i-1]!,b=plan.path[i]!,d=distance(a,b);
  if(left<d){points.push(atDistance(plan.path,plan.progress));break;}
  points.push(b);left-=d;
 }
 return points;
}
/** Travel has no learning or storage side effects. Retrace on interruption,
 * keeping the last confirmed support authoritative until the new arrival. */
export function useMaxSealTravel(scene:Scene|null){
 const initial:Travel={current:null,target:null,point:scene?.actor_spawn??[0,0],moving:false};
 const [state,setState]=useState(initial);
 const live=useRef(initial),walk=useRef<Walk|null>(null),frame=useRef<number|null>(null),revision=useRef(0);
 function publish(next:Travel){live.current=next;setState(next);}
 function go(id:string|null){
  if(!scene)return;
  const previous=live.current;
  if(previous.moving&&id===previous.target)return;
  if(!previous.moving&&id===previous.current)return;
  const next=route(scene,previous.current,id);
  const path=(walk.current?[...visited(walk.current).reverse(),...next.path.slice(1)]:next.path)
    .filter((p,i,all)=>i===0||distance(all[i-1]!,p)>1e-6);
  const total=length(path),rev=++revision.current;
  if(frame.current!==null)cancelAnimationFrame(frame.current);
  frame.current=null;walk.current=null;
  const end=path.at(-1)!;
  const finish=()=>{walk.current=null;frame.current=null;publish({current:id,target:null,point:end,moving:false});};
  if(total<1e-6||window.matchMedia("(prefers-reduced-motion: reduce)").matches){finish();return;}
  const plan:Walk={path,length:total,progress:0};
  walk.current=plan;
  publish({current:previous.current,target:id,point:path[0]!,moving:true});
  const duration=Math.max(240,Math.min(1250,total/0.85));
  const started=performance.now();
  function tick(now:number){
   if(rev!==revision.current)return;
   plan.progress=Math.min(1,Math.max(0,(now-started)/duration));
   if(plan.progress>=1){finish();return;}
   publish({current:previous.current,target:id,point:atDistance(path,plan.progress),moving:true});
   frame.current=requestAnimationFrame(tick);
  }
  frame.current=requestAnimationFrame(tick);
 }
 function cancel(){if(live.current.moving)go(live.current.current);}
 useEffect(()=>()=>{revision.current++;if(frame.current!==null)cancelAnimationFrame(frame.current);},[]);
 return {state,go,cancel,isMoving:()=>live.current.moving};
}
