import {NarrativeProgressStateSchema,SlotIdSchema,type NarrativeProgressState,type SlotId,type ChallengeVariant,type CausalDagParams} from "@sylzei/content-schemas";
import {createInitialVariantLedger,recordAssistanceOnLedger,evaluateCausalDagR2} from "@sylzei/core";
import {db} from "./db.js";
import {NOVA_ADVENTURE_CANDIDATE,NOVA_CONTENT_VERSION,NOVA_RELAY_VARIANT,NOVA_TRANSFER_CANDIDATE,evaluateRelayActivation} from "../content/nova-adventure.js";

export const NOVA_ADVENTURE_ID=NOVA_ADVENTURE_CANDIDATE.id;
export function novaVariant(node:string):ChallengeVariant|undefined{
 return node==="N2"?NOVA_RELAY_VARIANT:node==="N3"?NOVA_TRANSFER_CANDIDATE:undefined;
}
type Snapshot={narrative:NarrativeProgressState;revealed:boolean};
export type NovaAction={kind:"advance"|"undo"|"reset"|"help"|"finish"}|{kind:"activate";id:string};
function paramsFor(variant:ChallengeVariant):CausalDagParams{
 if(variant.mechanic.mechanicType!=="R2_CAUSAL_DAG")throw Error("Invalid Nova mechanic");
 return variant.mechanic;
}
function validateState(raw:NarrativeProgressState):NarrativeProgressState{
 const state=NarrativeProgressStateSchema.parse(raw);
 const node=state.currentNodeId,v=novaVariant(node),cp=state.novaRelay;
 if(state.adventureId!==NOVA_ADVENTURE_ID||!["N1","N2","N3","N4"].includes(node)||
   (state.status==="COMPLETED"&&node!=="N4")||state.status==="NOT_STARTED")throw Error("Partida Nova incompatible");
 if(v){
  if(!cp||cp.variantId!==v.id||cp.contentVersion!==NOVA_CONTENT_VERSION)throw Error("Contenido Nova incompatible");
  let prefix:string[]=[];
  for(const id of cp.activatedStepIds){
   const r=evaluateRelayActivation(paramsFor(v),prefix,id);
   if(!r.accepted)throw Error("Conexión guardada incompatible");
   prefix=r.sequence;
  }
 }else if(cp)throw Error("Checkpoint fuera de reto");
 return state;
}
async function reveal(slotId:SlotId,variant:ChallengeVariant,sessionId:string,source:"USER_HINT"|"AUTO_FEEDBACK_REVEAL"){
 const previous=await db.variantLedger.get([slotId,variant.id]);
 if(previous&&previous.semanticGroup!==variant.semanticGroup)throw Error("Conflicting variant identity");
 await db.variantLedger.put(recordAssistanceOnLedger(previous??createInitialVariantLedger(slotId,variant,sessionId),"A2",source,sessionId));
}
async function snapshot(state:NarrativeProgressState):Promise<Snapshot>{
 const v=novaVariant(state.currentNodeId);
 const ledger=v?await db.variantLedger.get([state.slotId,v.id]):undefined;
 if(ledger&&ledger.semanticGroup!==v?.semanticGroup)throw Error("Conflicting variant identity");
 return {narrative:state,revealed:!!ledger?.everRevealedA2};
}
export async function openNovaStory(slot:SlotId):Promise<Snapshot>{
 const slotId=SlotIdSchema.parse(slot);
 return db.transaction("rw",[db.saveSlots,db.narrativeProgress,db.variantLedger],async()=>{
  if(!await db.saveSlots.get(slotId))throw Error("No existe la partida");
  let state=await db.narrativeProgress.get([slotId,NOVA_ADVENTURE_ID]);
  if(!state){
   state={slotId,adventureId:NOVA_ADVENTURE_ID,status:"IN_PROGRESS",currentNodeId:"N1",visitedNodeIds:["N1"],unlockedRegionIds:[],updatedAtIso:new Date().toISOString()};
   await db.narrativeProgress.add(state);
  }
  const saved=validateState(state);
  const result=await snapshot(saved);
  // Never expose the guided graph without its irreversible assistance ledger.
  if(saved.currentNodeId==="N2"&&!result.revealed)throw Error("Ayuda guardada incompatible");
  return result;
 });
}
export async function applyNovaAction(input:{expected:NarrativeProgressState;action:NovaAction;sessionId:string}):Promise<Snapshot&{blocked?:boolean}>{
 const expected=validateState(input.expected);
 const {slotId}=expected,{action,sessionId}=input;
 return db.transaction("rw",[db.saveSlots,db.narrativeProgress,db.variantLedger],async()=>{
  if(!await db.saveSlots.get(slotId))throw Error("No existe la partida");
  const raw=await db.narrativeProgress.get([slotId,NOVA_ADVENTURE_ID]);
  if(!raw)throw Error("Aventura no iniciada");
  const state=validateState(raw);
  if(state.currentNodeId!==expected.currentNodeId||state.status!==expected.status||
     state.novaRelay?.revision!==expected.novaRelay?.revision||
     JSON.stringify(state.novaRelay?.activatedStepIds)!==JSON.stringify(expected.novaRelay?.activatedStepIds))
   throw Error("Partida actualizada en otra ventana");
  if(state.status==="COMPLETED")throw Error("Aventura finalizada");
  const v=novaVariant(state.currentNodeId),cp=state.novaRelay;
  let next={...state};
  let blocked=false;
  if(action.kind==="advance"){
   if(state.currentNodeId==="N1"){
    await reveal(slotId,NOVA_RELAY_VARIANT,sessionId,"AUTO_FEEDBACK_REVEAL");
    next.currentNodeId="N2";
    next.novaRelay={variantId:NOVA_RELAY_VARIANT.id,contentVersion:NOVA_CONTENT_VERSION,activatedStepIds:[],revision:0};
   }else if(v&&cp&&evaluateCausalDagR2(paramsFor(v),cp.activatedStepIds).outcomeBand==="SATISFIED"){
    next.currentNodeId=state.currentNodeId==="N2"?"N3":"N4";
    next.novaRelay=next.currentNodeId==="N3"?{variantId:NOVA_TRANSFER_CANDIDATE.id,contentVersion:NOVA_CONTENT_VERSION,activatedStepIds:[],revision:0}:undefined;
   }else throw Error("La conexión aún no está completa");
   next.visitedNodeIds=[...new Set([...state.visitedNodeIds,next.currentNodeId])];
  }else if(action.kind==="finish"){
   if(state.currentNodeId!=="N4")throw Error("Falta completar los retos");
   next.status="COMPLETED";
  }else{
   if(!v||!cp)throw Error("No hay reto activo");
   let steps=cp.activatedStepIds;
   if(action.kind==="activate"){
    const r=evaluateRelayActivation(paramsFor(v),steps,action.id);
    blocked=!r.accepted;steps=r.sequence;
   }else if(action.kind==="undo")steps=steps.slice(0,-1);
   else if(action.kind==="reset")steps=[];
   else if(action.kind==="help")await reveal(slotId,v,sessionId,"USER_HINT");
   next.novaRelay={...cp,activatedStepIds:steps,revision:cp.revision+1};
  }
  next.updatedAtIso=new Date().toISOString();
  next=validateState(next);
  await db.narrativeProgress.put(next);
  return {...await snapshot(next),blocked};
 });
}
