import {NarrativeProgressStateSchema,ReplayCheckpointSchema,SlotIdSchema,type ReplayCheckpoint,type ReplayCursor,type SaveSlot,type SlotId} from "@sylzei/content-schemas";
import {db,type LocalReplayCheckpoint} from "./db.js";
import type {MaxStoryContent} from "./max-story.js";
import {novaVariant} from "./nova-story.js";
import {NOVA_ADVENTURE_CANDIDATE,evaluateRelayActivation} from "../content/nova-adventure.js";

export const REPLAY_STORIES={Max:"adv.max.symmetry_core",Nova:"adv.nova.ciudadela_relay"} as const;
export type ReplayHero=keyof typeof REPLAY_STORIES;
export const FINISHED_BY_NODE={Max:{N1:0,N2:0,N3:1,N4:2,N5:2},Nova:{N1:0,N2:1,N3:2,N4:3}} as const;
export type ReplayScope={hero:ReplayHero;destination?:number};
async function checkedSlot(slotId:SlotId){
 const slot=await db.saveSlots.get(SlotIdSchema.parse(slotId));
 if(!slot)throw Error("La partida ya no existe");
 return slot;
}
function canOpenReplay(saved:ReturnType<typeof NarrativeProgressStateSchema.parse>,{hero,destination}:ReplayScope){
 if(destination!==undefined&&(!Number.isInteger(destination)||destination<0||destination>=(hero==="Max"?3:4)))return false;
 const done=(FINISHED_BY_NODE[hero] as Record<string,number>)[saved.currentNodeId]??0;
 return saved.status==="COMPLETED"||(destination!==undefined&&destination<done);
}
async function validateReplay(slotId:SlotId,scope:ReplayScope){
 const saved=NarrativeProgressStateSchema.parse(await db.narrativeProgress.get([slotId,REPLAY_STORIES[scope.hero]]));
 if(!canOpenReplay(saved,scope))throw Error("Todavía no has completado este reto");
 return saved;
}
export type ReplayStage=ReplayCursor["stage"];
const maxStages={N2:"N2",N3:"N3",N4:"N4"} as const;
function maxStage(stage:ReplayStage){return stage==="N2"||stage==="N3"||stage==="N4"?maxStages[stage]:undefined;}
function contentVersion(scope:ReplayScope,content:MaxStoryContent|null){
 const version=scope.hero==="Max"?content?.bundle.adventure.contentVersion:NOVA_ADVENTURE_CANDIDATE.contentVersion;
 if(!version)throw Error("Contenido de práctica no disponible");
 return version;
}
export function replayCursorAt(stage:ReplayStage,scope:ReplayScope,content:MaxStoryContent|null,usesC03:boolean):ReplayCursor{
 if(scope.hero==="Max"){
  if(stage==="N2"&&usesC03)return {kind:"c03",stage,step:"A",confirmed:false,guided:false};
  const node=maxStage(stage);
  const variantId=node&&content?.bundle.storyRoute[node][0];
  if(node&&variantId)return {kind:"max",stage:node,variantId,confirmed:false,guided:false};
 }else if(stage==="N2"||stage==="N3"){
  const variant=novaVariant(stage);
  if(variant)return {kind:"nova",stage,variantId:variant.id,sequence:[],guided:false};
 }
 return {kind:"at",stage};
}
export function replayEntry(scope:ReplayScope):ReplayStage{
 return scope.destination===undefined?"N1":("N"+(scope.destination+(scope.hero==="Max"?2:1))) as ReplayStage;
}
function validCursor(cursor:ReplayCursor,scope:ReplayScope,content:MaxStoryContent|null,usesC03:boolean){
 const expected=replayCursorAt(cursor.stage,scope,content,usesC03);
 if(cursor.kind!==expected.kind)return false;
 if(cursor.kind==="max"){
  const variants=content?.bundle.storyRoute[cursor.stage];
  return !!variants?.includes(cursor.variantId)&&content?.bundle.variants.some(v=>v.id===cursor.variantId&&v.mechanic.mechanicType==="R1_AXIAL_SYMMETRY");
 }
 if(cursor.kind==="nova"){
  const variant=novaVariant(cursor.stage);
  if(variant?.id!==cursor.variantId||variant.mechanic.mechanicType!=="R2_CAUSAL_DAG")return false;
  let prefix:string[]=[];
  for(const id of cursor.sequence){
   const result=evaluateRelayActivation(variant.mechanic,prefix,id);
   if(!result.accepted)return false;
   prefix=result.sequence;
  }
 }
 return true;
}
export type ReplayExpectation=Readonly<{
 slotId:SlotId;
 adventureId:ReplayCheckpoint["adventureId"];
 destination:number|null;
 importRevision:string|null;
 pointRevision:string|null;
}>;
export class ReplayConflictError extends Error {
 constructor(){super("El punto de práctica cambió después de abrirlo");this.name="ReplayConflictError";}
}
function replayExpectation(slot:SaveSlot,scope:ReplayScope,raw:LocalReplayCheckpoint|undefined):ReplayExpectation{
 // Pre-revision rows already exist. Their whole prior state is the starting
 // token until this client writes a new revision. A missing row is distinct.
 const pointRevision=raw===undefined?null:("localRevision" in raw&&raw.localRevision?"revision:"+raw.localRevision:"previous:"+JSON.stringify(raw));
 return {slotId:slot.slotId,adventureId:REPLAY_STORIES[scope.hero],destination:scope.destination??null,
  importRevision:slot.replayImportRevision??null,pointRevision};
}
export function sameReplayExpectation(a:ReplayExpectation,b:ReplayExpectation){
 return a.slotId===b.slotId&&a.adventureId===b.adventureId&&a.destination===b.destination&&
  a.importRevision===b.importRevision&&a.pointRevision===b.pointRevision;
}
type OpenReplayResult = {
 cursor:ReplayCursor; status:"fresh"|"incompatible"|"resumed"; usesC03:boolean; expected:ReplayExpectation;
 other?:Extract<ReplayRecovery,{status:"other"}>;
};
export async function openReplay(slotId:SlotId,scope:ReplayScope,content:MaxStoryContent|null):Promise<OpenReplayResult>{
 return db.transaction("r",[db.saveSlots,db.narrativeProgress,db.replayCheckpoints],async()=>{
  const slot=await checkedSlot(slotId);
  const saved=await validateReplay(slot.slotId,scope);
  const usesC03=!!saved.maxC03;
  const fallback=replayCursorAt(replayEntry(scope),scope,content,usesC03);
  const raw=await db.replayCheckpoints.get([saved.slotId,saved.adventureId]);
  const expected=replayExpectation(slot,scope,raw);
  if(!raw)return {cursor:fallback,status:"fresh" as const,usesC03,expected};
  const row=ReplayCheckpointSchema.safeParse(raw);
  if(row.success&&row.data.destination!==(scope.destination??null)){
   const otherScope={hero:scope.hero,destination:row.data.destination??undefined};
   const other:Extract<ReplayRecovery,{status:"other"}>|undefined=row.data.slotId===saved.slotId&&row.data.adventureId===saved.adventureId&&
    row.data.contentVersion===contentVersion(scope,content)&&row.data.cursor.stage!=="done"&&canOpenReplay(saved,otherScope)&&
    validCursor(row.data.cursor,otherScope,content,usesC03)?{status:"other",destination:row.data.destination,canStartHere:true,expected}:undefined;
   return {cursor:fallback,status:"fresh" as const,usesC03,expected,...(other?{other}:{})};
  }
  if(!row.success||row.data.slotId!==saved.slotId||row.data.adventureId!==saved.adventureId||
      row.data.contentVersion!==contentVersion(scope,content)||!validCursor(row.data.cursor,scope,content,usesC03)){
   return {cursor:fallback,status:"incompatible" as const,usesC03,expected};
  }
  return {cursor:row.data.cursor,status:"resumed" as const,usesC03,expected};
 });
}
export type ReplayRecovery=
 | {status:"resume"}
 | {status:"other";destination:number|null;canStartHere:boolean;expected:ReplayExpectation}
 | {status:"none";canStartHere:boolean};
export async function recoverReplay(slotId:SlotId,scope:ReplayScope,content:MaxStoryContent|null):Promise<ReplayRecovery>{
 return db.transaction("r",[db.saveSlots,db.narrativeProgress,db.replayCheckpoints],async()=>{
  const slot=await checkedSlot(slotId);
  const adventureId=REPLAY_STORIES[scope.hero];
  const saved=NarrativeProgressStateSchema.safeParse(await db.narrativeProgress.get([slot.slotId,adventureId]));
  if(!saved.success)return {status:"none",canStartHere:false};
  const canStartHere=canOpenReplay(saved.data,scope);
  const raw=await db.replayCheckpoints.get([slot.slotId,adventureId]);
  const row=ReplayCheckpointSchema.safeParse(raw);
  if(!row.success||row.data.slotId!==slot.slotId||row.data.adventureId!==adventureId||
     row.data.contentVersion!==contentVersion(scope,content))return {status:"none",canStartHere};
  const storedScope={hero:scope.hero,destination:row.data.destination??undefined};
  if(!canOpenReplay(saved.data,storedScope)||!validCursor(row.data.cursor,storedScope,content,!!saved.data.maxC03))return {status:"none",canStartHere};
  return row.data.destination===(scope.destination??null)?{status:"resume"}:{status:"other",destination:row.data.destination,canStartHere,expected:replayExpectation(slot,scope,raw)};
 });
}
export async function saveReplayCheckpoint(slotId:SlotId,scope:ReplayScope,content:MaxStoryContent|null,cursor:ReplayCursor,expected:ReplayExpectation){
 return db.transaction("rw",[db.saveSlots,db.narrativeProgress,db.replayCheckpoints],async()=>{
  const slot=await checkedSlot(slotId);
  const current=await db.replayCheckpoints.get([slot.slotId,REPLAY_STORIES[scope.hero]]);
  if(!sameReplayExpectation(replayExpectation(slot,scope,current),expected))throw new ReplayConflictError();
  const saved=await validateReplay(slot.slotId,scope);
  const next:ReplayCheckpoint=ReplayCheckpointSchema.parse({version:1,slotId:saved.slotId,adventureId:saved.adventureId,
   destination:scope.destination??null,contentVersion:contentVersion(scope,content),cursor});
  if(!validCursor(next.cursor,scope,content,!!saved.maxC03))throw Error("Punto de práctica incompatible");
  // Compare, validate and write in one transaction. No learning or canonical writes.
  const committed={...next,localRevision:crypto.randomUUID()};
  await db.replayCheckpoints.put(committed);
  return replayExpectation(slot,scope,committed);
 });
}
