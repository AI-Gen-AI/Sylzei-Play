import * as storage from "../src/storage/db";
import type {ChallengeVariant, SlotId} from "@sylzei/content-schemas";
import {applyA,applyB,recognize,transfer,input,response,COMP} from "../../../packages/core/tests/progression-fixture";
const {db,activateSlot}=storage;
const ts="2026-12-09T10:00:00Z";
type Test=(name:string,run:()=>Promise<void>)=>Promise<void>;
function equal(a:unknown,b:unknown,msg:string){
 if(JSON.stringify(a)!==JSON.stringify(b))throw Error(msg+": "+JSON.stringify(a)+" != "+JSON.stringify(b));
}
async function reject(fn:()=>Promise<unknown>){let failed=false;try{await fn();}catch{failed=true;}if(!failed)throw Error("Expected operation to fail");}
function api(){
 const {saveMaxAssistance,submitMaxTurn,getPendingMaxPresentations,confirmMaxPresentation}=storage;
 return {saveMaxAssistance,submitMaxTurn,getPendingMaxPresentations,confirmMaxPresentation};
}
function turn(v:ChallengeVariant,eventId:string,slotId:SlotId="slot_1",sessionId="session_one"){
 const i=input(v,{eventId,slotId,sessionId,timestampIso:ts});
 return {eventId,slotId,sessionId,timestampIso:ts,adventureId:i.adventureId,variant:v,playerResponse:response(v),
 masteryPolicy:i.masteryPolicy,evolutionPoliciesForCharacter:i.evolutionPoliciesForCharacter,characterManifestations:i.characterManifestations,
 availablePoolVariants:[],sessionExtraChecksUsed:0};
}
async function snap(){
 return Promise.all([db.saveSlots,db.narrativeProgress,db.characterProgress,db.competencyProgress,db.variantLedger,db.evidenceRecords,db.pendingPresentations].map(t=>t.toArray()));
}
async function begin(){await activateSlot("slot_1","SPIRAL",ts);}
async function seedLearning(){
 await begin();
 const {submitMaxTurn}=api();
 await submitMaxTurn(turn(recognize,"event_recognize"));
 await submitMaxTurn(turn(applyA,"event_apply_a"));
 await submitMaxTurn(turn(applyB,"event_apply_b"));
}
export async function atomicLearningCases(test:Test){
 await test("G5 backup atomic snapshot across concurrent evolution",async()=>{
  await seedLearning();
  const before=await storage.exportSlotBackup("slot_1",ts);
  const frame=document.createElement("iframe");frame.src="/jugar";
  const loaded=new Promise<void>((ok,fail)=>{frame.onload=()=>ok();frame.onerror=()=>fail(Error("iframe load failed"));});
  document.body.append(frame);
  try{
   await loaded;
   const remote=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts")') as typeof storage;
   if(remote.db===db)throw Error("Expected independent DB connection");
   await remote.db.open();
   let concurrent:Promise<Awaited<ReturnType<typeof storage.submitMaxTurn>>>|undefined;
   const read=(row:Awaited<ReturnType<typeof db.characterProgress.get>>)=>{
    if(row?.characterId==="char.max"&&!concurrent){
     // Queue a genuine atomic turn in another connection immediately after reading the old character.
     concurrent=remote.submitMaxTurn(turn(transfer,"event_g5_export_transfer"));
    }
    return row;
   };
   db.characterProgress.hook("reading",read);
   let actual:Awaited<ReturnType<typeof storage.exportSlotBackup>>;
   try{actual=await storage.exportSlotBackup("slot_1",ts);}
   finally{db.characterProgress.hook("reading").unsubscribe(read);}
   if(!concurrent)throw Error("Interleaving did not execute");
   const result=await concurrent;
   if(result.kind!=="COMMITTED"||result.resolution.updatedCharacter.currentFormTier!==2)throw Error("Fixture failed to evolve");
   const after=await storage.exportSlotBackup("slot_1",ts);
   const payload=JSON.stringify(actual.payload);
   if(payload!==JSON.stringify(before.payload)&&payload!==JSON.stringify(after.payload)){
    const summarize=(b:typeof actual)=>({tier:b.payload.characterProgress[0]?.currentFormTier,evidence:b.payload.evidenceRecords.length,presentations:b.payload.pendingPresentations.length,ledger:b.payload.variantLedger.length});
    throw Error("G5 inconsistent backup: "+JSON.stringify({before:summarize(before),exported:summarize(actual),after:summarize(after)}));
   }
   await storage.importSlotBackupSafely(actual,"slot_1");
   equal((await storage.exportSlotBackup("slot_1",ts)).payload,actual.payload,"coherent export restore");
   remote.db.close();
  }finally{frame.remove();}
 });

 await test("WBS 3.2.2.03: manual A2 survives reopen and never grants independent application",async()=>{
  await begin();
  const {saveMaxAssistance,submitMaxTurn}=api();
  const saved=await saveMaxAssistance({slotId:"slot_1",variant:applyA,sessionId:"session_one",level:"A2"});
  equal(saved.everRevealedA2,true,"A2 returned before durable save");
  equal((await db.variantLedger.get(["slot_1",applyA.id]))?.firstRevealSource,"USER_HINT","missing persisted source");
  db.close();await db.open();
  const r=await submitMaxTurn(turn(applyA,"event_reopen","slot_1","session_two"));
  equal(r.kind,"COMMITTED","turn not committed");
  if(r.kind!=="COMMITTED")throw Error("Expected committed turn");
  equal(r.resolution.evidenceRecord.evidenceRole,"RETENTION_CHECK","false autonomous credit");
  equal((await db.competencyProgress.get(["slot_1",COMP]))?.distinctAppliedSemanticGroups,[],"revealed variant granted application");
 });
 await test("WBS 3.2.2.03: failed hint write never resolves as a saved reveal",async()=>{
  await begin();
  const {saveMaxAssistance}=api();
  const before=await snap();
  const fail=()=>{throw Error("Injected ledger write failure");};
  db.variantLedger.hook("creating",fail);
  try{await reject(()=>saveMaxAssistance({slotId:"slot_1",variant:applyA,sessionId:"session_one",level:"A2"}));}
  finally{db.variantLedger.hook("creating").unsubscribe(fail);}
  equal(await snap(),before,"failed hint altered database");
 });
 await test("WBS 3.2.2.02: failure on presentation rolls back the entire learning turn",async()=>{
  await seedLearning();
  const {submitMaxTurn}=api();
  const before=await snap();
  const fail=()=>{throw Error("Injected last-table write failure");};
  db.pendingPresentations.hook("creating",fail);
  try{await reject(()=>submitMaxTurn(turn(transfer,"event_transfer")));}
  finally{db.pendingPresentations.hook("creating").unsubscribe(fail);}
  equal(await snap(),before,"rollback left partial writes");
  const success=await submitMaxTurn(turn(transfer,"event_transfer"));
  if(success.kind!=="COMMITTED")throw Error("Expected committed turn");
  equal(success.resolution.updatedCharacter.currentFormTier,2,"expected fixture ascension");
  equal(await db.pendingPresentations.count(),1,"expected one presentation");
 });
 await test("WBS 3.2.2.02: repeated event remains idempotent and cannot cross slots",async()=>{
  await seedLearning();
  const {submitMaxTurn}=api();
  await activateSlot("slot_2","STAR",ts);
  const event=turn(transfer,"event_transfer");
  const a=await submitMaxTurn(event);
  equal(a.kind,"COMMITTED","first turn");
  const before=await snap();
  const b=await submitMaxTurn(event);
  equal(b.kind,"ALREADY_COMMITTED","duplicate must not reevaluate");
  equal(await snap(),before,"duplicate modified database");
  await reject(()=>submitMaxTurn({...event,slotId:"slot_2"}));
  equal(await snap(),before,"cross-slot collision modified database");
 });
 await test("WBS 3.2.4.02: concurrent distinct turns retain both groups and same event is only counted once",async()=>{
  await begin();
  const {submitMaxTurn}=api();
  await submitMaxTurn(turn(recognize,"event_recognize"));
  const a=turn(applyA,"event_apply_a"),b=turn(applyB,"event_apply_b");
  await Promise.all([submitMaxTurn(a),submitMaxTurn(b),submitMaxTurn(a)]);
  equal(await db.evidenceRecords.count(),3,"duplicate or missing evidence");
  equal((await db.competencyProgress.get(["slot_1",COMP]))?.distinctAppliedSemanticGroups.sort(),["horizontal_group","vertical_group"],"lost competency update");
  equal((await db.variantLedger.get(["slot_1",applyA.id]))?.totalSubmissions,1,"duplicate counted");
 });
 await test("WBS 3.2.2.03: automatic rescue persists the A2 ledger before returning",async()=>{
  await begin();
  const {submitMaxTurn}=api();
  for(let i=1;i<=3;i++){
   const result=await submitMaxTurn({...turn(applyA,"event_fail_"+i),playerResponse:response(applyA,false)});
   if(result.kind!=="COMMITTED")throw Error("Expected committed failure");
   equal(result.resolution.rubricOutcome.autoTriggeredRevealA2,i===3,"incorrect rescue threshold");
   equal((await db.variantLedger.get(["slot_1",applyA.id]))?.everRevealedA2,i===3,"rescue returned before ledger persisted");
  }
  equal((await db.variantLedger.get(["slot_1",applyA.id]))?.firstRevealSource,"AUTO_FEEDBACK_REVEAL","wrong source");
  equal((await db.competencyProgress.get(["slot_1",COMP]))?.distinctAppliedSemanticGroups,[],"failed responses granted credit");
 });
 await test("WBS 3.2.4.02: independent browser contexts share the committed ledger and serialize turns",async()=>{
  await begin();
  const frame=document.createElement("iframe");frame.src="/jugar";
  const loaded=new Promise<void>((ok,fail)=>{frame.onload=()=>ok();frame.onerror=()=>fail(Error("iframe load failed"));});
  document.body.append(frame);
  try{
   await loaded;
   const remote=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts")') as typeof storage;
   if(remote.db===db)throw Error("Expected independent database connection");
   await remote.saveMaxAssistance({slotId:"slot_1",variant:applyA,sessionId:"session_one",level:"A2"});
   const old=await storage.submitMaxTurn(turn(applyA,"event_reopen","slot_1","session_two"));
   if(old.kind!=="COMMITTED")throw Error("Expected committed turn");
   equal(old.resolution.evidenceRecord.evidenceRole,"RETENTION_CHECK","cross-context A2 lost");
   const next=turn(applyB,"event_other");
   await Promise.all([storage.submitMaxTurn(next),remote.submitMaxTurn(next)]);
   equal(await db.evidenceRecords.count(),2,"duplicate evidence across contexts");
   equal((await db.variantLedger.get(["slot_1",applyB.id]))?.totalSubmissions,1,"cross-context double submit");
   remote.db.close();
  }finally{frame.remove();}
 });
 await test("WBS 3.2.4.03: failed presentation acknowledgement remains recoverable",async()=>{
  await seedLearning();
  const {submitMaxTurn,getPendingMaxPresentations,confirmMaxPresentation}=api();
  await submitMaxTurn(turn(transfer,"event_transfer"));
  const pending=(await getPendingMaxPresentations("slot_1"))[0]!;
  const before=await snap();
  const fail=()=>{throw Error("Injected confirmation failure");};
  db.pendingPresentations.hook("updating",fail);
  try{await reject(()=>confirmMaxPresentation("slot_1",pending.presentationId));}
  finally{db.pendingPresentations.hook("updating").unsubscribe(fail);}
  equal(await snap(),before,"failed confirmation changed state");
  await confirmMaxPresentation("slot_1",pending.presentationId);
  equal(await getPendingMaxPresentations("slot_1"),[],"retry failed");
 });
 await test("WBS 3.2.4.01/.03: pending evolution recovered after reopen and acknowledgement is idempotent",async()=>{
  await seedLearning();
  const {submitMaxTurn,getPendingMaxPresentations,confirmMaxPresentation}=api();
  await submitMaxTurn(turn(transfer,"event_transfer"));
  db.close();await db.open();
  equal((await db.characterProgress.get(["slot_1","char.max"]))?.currentFormTier,2,"lost form");
  const pending=await getPendingMaxPresentations("slot_1");
  equal(pending.length,1,"lost pending");
  equal(await getPendingMaxPresentations("slot_2"),[],"cross-slot presentation");
  await reject(()=>confirmMaxPresentation("slot_2",pending[0]!.presentationId));
  equal((await db.pendingPresentations.get(pending[0]!.presentationId))?.status,"PENDING","other slot confirmed");
  await confirmMaxPresentation("slot_1",pending[0]!.presentationId);
  await confirmMaxPresentation("slot_1",pending[0]!.presentationId);
  equal(await getPendingMaxPresentations("slot_1"),[],"presentation still pending");
  equal(await db.pendingPresentations.count(),1,"duplicated presentation");
  equal(await db.evidenceRecords.count(),4,"presentation changed evidence");
 });
}
