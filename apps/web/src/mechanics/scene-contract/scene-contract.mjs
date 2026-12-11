// DP06/A: reusable technical slice, not integrated in DP05. No storage or learning imports.
import {layout} from './layout.mjs';
const {width,height}=layout.coordinate_space;
const key=p=>p.join(',');
export const logical=p=>[p[0]*width/100,p[1]*height/100];
const distance=(a,b)=>Math.hypot(...logical([a[0]-b[0],a[1]-b[1]]));
export function sceneFor(kind,stage='N2',seals=[]){
 if(stage!=='N2')throw Error('Explicit scene geometry required for this stage; never reuse N2 transfer paths');
 if(kind==='nova')return layout.nova;
 if(kind!=='max')throw Error('Unknown scene');
 if(seals.length!==3||new Set(seals.map(s=>s.sealId)).size!==3||seals.some(s=>!s.sealId||!s.label))throw Error('Bind three actual content seal IDs/labels before use');
 return {...layout.max,stations:layout.max.stations.map((station,i)=>({...station,layoutSlot:station.id,id:seals[i].sealId,name:seals[i].label}))};
}
function graph(scene){
 const g=new Map();const add=p=>{const k=key(p);if(!g.has(k))g.set(k,{p,edges:[]});return g.get(k);};
 for(const path of [scene.walk_lane,...scene.branch_paths])for(let i=1;i<path.length;i++){
  const a=add(path[i-1]),b=add(path[i]);a.edges.push(b);b.edges.push(a);
 }
 return g;
}
export function route(scene,from,to){
 const g=graph(scene);const point=id=>id===null?scene.actor_spawn:scene.stations.find(s=>s.id===id)?.approach;
 const start=point(from),finish=point(to);if(!start||!finish||!g.has(key(start))||!g.has(key(finish)))throw Error('Unknown or disconnected station');
 const costs=new Map([[key(start),0]]),prev=new Map(),remaining=new Set(g.keys());
 while(remaining.size){const k=[...remaining].sort((a,b)=>(costs.get(a)??Infinity)-(costs.get(b)??Infinity))[0];if(!Number.isFinite(costs.get(k)))break;remaining.delete(k);if(k===key(finish))break;
  for(const n of g.get(k).edges){const nk=key(n.p),c=costs.get(k)+distance(g.get(k).p,n.p);if(c<(costs.get(nk)??Infinity)){costs.set(nk,c);prev.set(nk,k);}}
 }
 if(!costs.has(key(finish)))throw Error('No walkable path');let k=key(finish);const path=[g.get(k).p];while(k!==key(start)){k=prev.get(k);path.unshift(g.get(k).p);}
 return {path,lengthPx:costs.get(key(finish))};
}
export function atDistance(path,progress){const p=Math.max(0,Math.min(1,progress));if(p===0)return path[0];if(p===1)return path.at(-1);let d=path.slice(1).reduce((s,b,i)=>s+distance(path[i],b),0)*p;
 for(let i=1;i<path.length;i++){const a=path[i-1],b=path[i],l=distance(a,b);if(d<=l&&l)return [a[0]+(b[0]-a[0])*d/l,a[1]+(b[1]-a[1])*d/l];d-=l;}return path.at(-1);
}
// Confirmed position, not sprite callback, authorizes interaction. State is presentation only.
export const initial=()=>({revision:0,position:null,target:null,phase:'IDLE',request:null,outcome:null});
export function select(scene,state,id,reduced=false){if(state.phase==='SAVING')return state;const r=route(scene,state.position,id);if(state.target===id)return state;return {...state,revision:state.revision+1,target:reduced||r.lengthPx===0?null:id,position:reduced||r.lengthPx===0?id:state.position,phase:reduced||r.lengthPx===0?'ARRIVED':'WALKING',outcome:null,request:null};}
export function arrive(state,revision){return state.phase==='WALKING'&&state.target!==null&&state.revision===revision?{...state,position:state.target,target:null,phase:'ARRIVED'}:state;}
export function cancel(state){return state.phase==='WALKING'?{...state,revision:state.revision+1,target:null,phase:state.position===null?'IDLE':'ARRIVED',outcome:null}:state;}
export function action(scene,state,connected){const id=state.target??state.position;const label=scene.stations.find(s=>s.id===id)?.name??'';if(state.phase==='WALKING')return {id,label,status:'ACERCÁNDOSE',enabled:false,action:null};if(state.phase==='SAVING')return {id,label,status:'GUARDANDO',enabled:false,action:null};if(!id)return {id,label,status:'Elige una estación',enabled:false,action:null};if(connected.includes(id))return {id,label,status:'Conectado · elige otro dispositivo',enabled:false,action:null};return {id,label,status:state.outcome==='BLOCKED'?'Conexión bloqueada · revisa y vuelve a intentar':state.outcome==='FAILED'?'No se ha guardado · vuelve a intentar':'Listo para examinar',enabled:true,action:'Activar dispositivo'};}
export function begin(scene,state,connected,requestId){const a=action(scene,state,connected);return a.enabled&&requestId?{...state,revision:state.revision+1,phase:'SAVING',request:requestId,outcome:null}:state;}
// Caller is existing onAction adapter; returned projection is authoritative. Never manufacture selected here.
export function settle(state,requestId,outcome,confirmedIds=[]){if(state.phase!=='SAVING'||state.request!==requestId)return state;if(!['CONFIRMED','BLOCKED','FAILED'].includes(outcome))throw Error('Unknown host response');if(outcome==='CONFIRMED'&&!confirmedIds.includes(state.position))return state;return {...state,phase:'ARRIVED',request:null,outcome};}
