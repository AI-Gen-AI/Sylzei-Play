import {maxStoryCases} from "./max-story-browser";
import {maxContentCases} from "./max-content-browser";
import {atomicLearningCases} from "./atomic-learning-browser";
import {playUiCases} from "./play-ui-browser";
import {novaStoryCases} from "./nova-story-browser";
import * as storage from "../src/storage/db";
import {SaveSlotSchema,VariantAttemptLedgerSchema} from "@sylzei/content-schemas";
import type {SaveSlot} from "@sylzei/content-schemas";
const {db,exportSlotBackup,importSlotBackupSafely}=storage;
const t1="2026-12-08T10:00:00Z",t2="2026-12-08T11:00:00Z";
const slot=(slotId:SaveSlot["slotId"],emblemId:SaveSlot["emblemId"]="CRYSTAL")=>SaveSlotSchema.parse({slotId,emblemId,createdAtIso:t1,lastActiveAtIso:t1,activeCompanionId:"char.max",saveSchemaVersion:1});
const tests:{name:string;ok:boolean;error?:string}[]=[];
// Test-only selector for focal regression; the default remains the full suite.
const filter=new URLSearchParams(location.search).get("filter");
// Optional deterministic partitions for independent workers, covering every registered case once.
const shardParam=new URLSearchParams(location.search).get("shard");
const [shardIndex,shardCount]=(shardParam??"1/1").split("/").map(Number) as [number,number];
if(!Number.isInteger(shardIndex)||!Number.isInteger(shardCount)||shardIndex<1||shardIndex>shardCount)throw Error("Invalid suite shard (use index/count)");
let registered=0;
const selectedTest=filter?new RegExp(filter,"i"):null;
const assert=(condition:unknown,message:string)=>{if(!condition)throw Error(message);};
const equal=(actual:unknown,expected:unknown,message:string)=>assert(JSON.stringify(actual)===JSON.stringify(expected),message+": "+JSON.stringify(actual)+" != "+JSON.stringify(expected));
async function rejects(fn:()=>Promise<unknown>,message:string){
 let rejected=false;try{await fn();}catch{rejected=true;}assert(rejected,message);
}
async function test(name:string,fn:()=>Promise<void>){
 if(registered++%shardCount!==shardIndex-1||(selectedTest&&!selectedTest.test(name)))return;
 try{await db.delete();await db.open();await fn();tests.push({name,ok:true});}
 catch(e){tests.push({name,ok:false,error:String(e)});}
}
await test("native IndexedDB smoke: create three separate slots and reopen",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1","SPIRAL"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 db.close();await db.open();
 equal((await db.saveSlots.toArray()).map(s=>[s.slotId,s.emblemId]),[["slot_1","SPIRAL"],["slot_2","STAR"],["slot_3","LEAF"]],"persisted slots");
});
await test("WBS 3.2.1.01/.02: activate existing slot preserves emblem and creation time",async()=>{
 const activate=storage.activateSlot;
 assert(typeof activate==="function","activateSlot contract missing");
 await activate("slot_1","SPIRAL",t1);
 await activate("slot_2","STAR",t1);
 const other=await db.saveSlots.get("slot_2");
 const first=await activate("slot_1","LEAF",t2);
 equal([first.emblemId,first.createdAtIso,first.lastActiveAtIso],["SPIRAL",t1,t2],"existing slot metadata");
 equal(await db.saveSlots.get("slot_2"),other,"other slot unchanged");
 await activate("slot_3","LEAF",t2);
 await rejects(()=>activate("slot_4" as SaveSlot["slotId"],"STAR",t2),"slot_4 accepted");
 equal(await db.saveSlots.count(),3,"only three slots");
 db.close();await db.open();
 equal((await db.saveSlots.get("slot_1"))?.lastActiveAtIso,t2,"reopened activity timestamp");
});
await test("WBS 3.2.1.03: storage persistence outcomes never prevent saving",async()=>{
 const request=storage.requestPersistentStorage;
 const activate=storage.activateSlot;
 assert(typeof request==="function","requestPersistentStorage contract missing");
 equal(await request({persist:async()=>true}),"GRANTED","persistence granted");
 equal(await request({persist:async()=>false}),"NOT_GRANTED","persistence denied");
 equal(await request({}),"UNAVAILABLE","persistence unavailable");
 equal(await request({persist:async()=>{throw Error("denied")}}),"NOT_GRANTED","persistence rejected");
 // The request may remain pending while the actual local save proceeds.
 let release:(value:boolean)=>void=()=>{};
 const pending=request({persist:()=>new Promise<boolean>(resolve=>{release=resolve;})});
 await activate("slot_1","SPIRAL",t1);
 equal((await db.saveSlots.get("slot_1"))?.emblemId,"SPIRAL","saving is independent of permission");
 release(false);equal(await pending,"NOT_GRANTED","late denial");
});
await test("WBS 3.2.1.04: switching slots retains distinct saved narrative progress and preferences",async()=>{
 const activate=storage.activateSlot;
 for(const [id,emblem] of [["slot_1","SPIRAL"],["slot_2","STAR"],["slot_3","LEAF"]] as const){
  await activate(id,emblem,t1);
  await db.narrativeProgress.put({slotId:id as SaveSlot["slotId"],adventureId:"adv.max.symmetry_core",status:"IN_PROGRESS",currentNodeId:id==="slot_1"?"N3":id==="slot_2"?"N4":"N1",visitedNodeIds:[],unlockedRegionIds:[],updatedAtIso:t1});
 }
 await db.saveSlots.update("slot_1",{audioMuted:true,subtitlesEnabled:false});
 const before=await db.narrativeProgress.toArray();
 for(const id of ["slot_1","slot_2","slot_3","slot_1"] as const)await activate(id,"CRYSTAL",t2);
 db.close();await db.open();
 equal(await db.narrativeProgress.toArray(),before,"all narrative records remain");
 equal((await db.saveSlots.get("slot_1"))?.audioMuted,true,"mute preserved");
 equal((await db.saveSlots.get("slot_1"))?.subtitlesEnabled,false,"subtitles preserved");
 equal((await db.saveSlots.get("slot_2"))?.audioMuted,false,"other preferences preserved");
});
await test("WBS 3.2.3.01: backup includes only selected slot ledger and restores",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR")]);
 const revealed=VariantAttemptLedgerSchema.parse({slotId:"slot_1",variantId:"var.max.test_a",semanticGroup:"group_a",everRevealedA2:true,firstRevealSource:"USER_HINT",lastAttemptSessionId:"test_session"});
 const other=VariantAttemptLedgerSchema.parse({...revealed,slotId:"slot_2",everRevealedA2:false,firstRevealSource:"NONE"});
 await db.variantLedger.bulkAdd([revealed,other]);
 const backup=await exportSlotBackup("slot_1",t2);
 equal(backup.payload.variantLedger,[revealed],"backup contains only selected ledger");
 await db.variantLedger.delete(["slot_1","var.max.test_a"]);
 await importSlotBackupSafely(backup,"slot_1");
 equal(await db.variantLedger.get(["slot_1","var.max.test_a"]),revealed,"restore irreversible help");
 equal(await db.variantLedger.get(["slot_2","var.max.test_a"]),other,"other ledger untouched");
});
const evidence = {
 eventId:"evt_storage_fixture",slotId:"slot_1" as const,sessionId:"session_one",timestampIso:t1,
 protagonistCharacterId:"char.max",adventureId:"adv.max.symmetry_core",challengeId:"chal.max.core",
 variantId:"var.max.test_a",semanticGroup:"group_a",competencyId:"comp.logizei.axial_reflection",
 contentVersion:"1.0.0",rubricVersion:"1.0.0",policyVersion:"1.0.0",
 outcomeBand:"SATISFIED" as const,criteriaSatisfied:[],assistanceLevel:"A0" as const,evidenceRole:"INDEPENDENT_APPLICATION" as const
};
const presentation={
 presentationId:"pres_storage_fixture",slotId:"slot_1" as const,characterId:"char.max",
 fromFormTier:1 as const,toFormTier:2 as const,newlyUnlockedCapabilityIds:[],newlyUnlockedManifestationIds:[],
 createdAtIso:t1,status:"PENDING" as const
};
async function snapshot(){
 return Promise.all([db.saveSlots,db.narrativeProgress,db.characterProgress,db.competencyProgress,db.variantLedger,db.evidenceRecords,db.pendingPresentations].map(t=>t.toArray()));
}
await test("WBS 3.2.3.02: corrupted checksum or unsupported version does not modify any slot",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 await db.evidenceRecords.add(evidence);
 const backup=await exportSlotBackup("slot_1",t2);
 const before=await snapshot();
 await rejects(()=>importSlotBackupSafely({...backup,checksumHex:"00000000"},"slot_1"),"corrupt checksum accepted");
 equal(await snapshot(),before,"corrupt import altered state");
 await rejects(()=>importSlotBackupSafely({...backup,saveSchemaVersion:99},"slot_1"),"unsupported version accepted");
 equal(await snapshot(),before,"incompatible import altered state");
});
await test("WBS 3.2.3.02: evidence ID collision with another slot is rejected atomically",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 await db.evidenceRecords.add(evidence);
 await db.narrativeProgress.add({slotId:"slot_2",adventureId:"adv.max.symmetry_core",status:"IN_PROGRESS",currentNodeId:"N4",visitedNodeIds:[],unlockedRegionIds:[],updatedAtIso:t1});
 const backup=await exportSlotBackup("slot_1",t2);
 const before=await snapshot();
 await rejects(()=>importSlotBackupSafely(backup,"slot_2"),"cross-slot event collision accepted");
 equal(await snapshot(),before,"collision modified data");
});
await test("WBS 3.2.3.02: presentation ID collision with another slot is rejected atomically",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 await db.pendingPresentations.add(presentation);
 const backup=await exportSlotBackup("slot_1",t2);
 const before=await snapshot();
 await rejects(()=>importSlotBackupSafely(backup,"slot_2"),"cross-slot presentation collision accepted");
 equal(await snapshot(),before,"collision modified data");
});
await test("WBS 3.2.3.02: invalid destination cannot create a fourth slot",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 const backup=await exportSlotBackup("slot_1",t2);
 const before=await snapshot();
 await rejects(()=>importSlotBackupSafely(backup,"slot_4" as SaveSlot["slotId"]),"invalid destination accepted");
 equal(await snapshot(),before,"invalid destination modified data");
});
await test("WBS 3.2.3.01: a same-slot full restore preserves pending presentation and evidence",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 await db.evidenceRecords.add(evidence);
 await db.pendingPresentations.add(presentation);
 const backup=await exportSlotBackup("slot_1",t2);
 const before=await snapshot();
 await db.evidenceRecords.delete(evidence.eventId);await db.pendingPresentations.delete(presentation.presentationId);
 await importSlotBackupSafely(backup,"slot_1");
 equal(await snapshot(),before,"full restore changed data");
});
await atomicLearningCases(test);
await maxContentCases(test);
await maxStoryCases(test);
await novaStoryCases(test);
await playUiCases(test);
await db.delete();
(window as any).__sylzeiStorageTests={tests,filter};
