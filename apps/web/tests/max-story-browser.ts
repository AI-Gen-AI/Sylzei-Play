import {db,activateSlot} from "../src/storage/db";
import type {SlotId} from "@sylzei/content-schemas";
import {evaluateAxialSymmetryR1,type PlayerMechanicResponse} from "@sylzei/core";
import {loadMaxAdventureBundle} from "../src/content/max-adventure";
type Test=(name:string,run:()=>Promise<void>)=>Promise<void>;
const ts="2026-12-09T10:00:00Z", ADV="adv.max.symmetry_core", COMP="comp.logizei.axial_reflection";
function equal(a:unknown,b:unknown,m:string){if(JSON.stringify(a)!==JSON.stringify(b))throw Error(m+": "+JSON.stringify(a)+" != "+JSON.stringify(b));}
function check(v:unknown,m:string){if(!v)throw Error(m);}
async function reject(fn:()=>Promise<unknown>){let failed=false;try{await fn();}catch{failed=true;}check(failed,"Expected rejection");}
function api(){
 const m=import.meta.glob("../src/storage/max-story.ts",{eager:true})["../src/storage/max-story.ts"] as any;
 if(!m?.loadMaxStoryContent||!m?.openMaxStory||!m?.advanceMaxIntro||!m?.submitStoryTurn||!m?.recordStoryAssistance||!m?.finishMaxStory)throw Error("Persistent narrative contract missing");
 return m;
}
function diagnostic():PlayerMechanicResponse & {selectedDiscordantPiece:{sealId:string;x:number;y:number}}{
 return {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:["seal_a"],selectedDiscordantPiece:{sealId:"seal_b",x:6,y:1}};
}
const expected:Record<string,PlayerMechanicResponse>={
 "var.max.diagnosis_1":diagnostic(),
 "var.max.construction_1":{mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[{x:6,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"270"},{x:5,y:2,kind:"FILAMENT_GOLD",orientationDeg:"0"},{x:6,y:3,kind:"ANCHOR_NODE",orientationDeg:"180"}]},
 "var.max.construction_2":{mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[{x:1,y:5,kind:"CRYSTAL_CYAN",orientationDeg:"180"},{x:3,y:4,kind:"FILAMENT_GOLD",orientationDeg:"90"},{x:4,y:5,kind:"ANCHOR_NODE",orientationDeg:"270"}]},
 "var.max.repair_3":{mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[{x:2,y:0,kind:"CRYSTAL_CYAN",orientationDeg:"180"},{x:5,y:2,kind:"FILAMENT_GOLD",orientationDeg:"90"},{x:4,y:1,kind:"ANCHOR_NODE",orientationDeg:"270"}]},
};
async function start(slotId:SlotId="slot_1"){
 const a=api(),c=await a.loadMaxStoryContent();
 await activateSlot(slotId,slotId==="slot_1"?"SPIRAL":"STAR",ts);
 await a.openMaxStory(c,slotId,ts);
 return {a,c,slotId};
}
function turn(slotId:SlotId,variantId:string,eventId:string,playerResponse=expected[variantId],sessionId="story_session"){
 return {slotId,variantId,eventId,playerResponse,sessionId,timestampIso:ts};
}
async function snapshot(){return Promise.all([db.saveSlots,db.narrativeProgress,db.characterProgress,db.competencyProgress,db.variantLedger,db.evidenceRecords,db.pendingPresentations].map(t=>t.toArray()));}
async function complete(guided:boolean){
 const {a,c,slotId}=await start();
 await a.advanceMaxIntro(c,slotId,ts);
 const ids=Object.keys(expected);
 for(let i=0;i<ids.length;i++){
  const id=ids[i]!;
  if(guided)await a.recordStoryAssistance(c,{slotId,variantId:id,sessionId:"story_session",level:"A2"});
  const result=await a.submitStoryTurn(c,turn(slotId,id,"story_event_"+i));
  equal(result.snapshot.narrative.currentNodeId,["N3","N3","N4","N5"][i],"narrative node");
  if(i===1)equal(result.snapshot.variant?.id,ids[2],"second independent configuration");
 }
 const before=await db.narrativeProgress.get([slotId,ADV]);
 equal(before?.status,"IN_PROGRESS","closure not acknowledged");
 const done=await a.finishMaxStory(c,slotId,ts);
 equal(done.narrative.status,"COMPLETED","not closed");
 equal(done.narrative.visitedNodeIds,["N1","N2","N3","N4","N5"],"visited nodes");
 equal(done.narrative.unlockedRegionIds,[c.bundle.adventure.regionId],"region milestone");
 equal(done.character.currentFormTier,guided?1:2,"wrong form");
 equal(done.competency.accreditedStage,guided?"NONE":"CONSOLIDATED","wrong mastery");
 equal(done.character.unlockedManifestationIds,guided?[]:["manif.max.axial_balance"],"wrong manifestation");
 equal(await db.pendingPresentations.count(),guided?0:1,"wrong pending evolution");
 equal(await db.evidenceRecords.count(),4,"wrong evidence count");
 const persisted=await snapshot();
 await a.finishMaxStory(c,slotId,ts);
 equal(await snapshot(),persisted,"duplicate closure changed state");
 db.close();await db.open();
 equal((await a.openMaxStory(c,slotId,ts)).narrative.status,"COMPLETED","completed story lost");
}
export async function maxStoryCases(test:Test){
 await test("N2: correct seal alone cannot accredit diagnosis without correct discordant piece",async()=>{
  const b=await loadMaxAdventureBundle(),v=b.variants.find(v=>v.id==="var.max.diagnosis_1")!;
  check(v.mechanic.mechanicType==="R1_AXIAL_SYMMETRY","invalid fixture");
  if(v.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")return;
  equal(evaluateAxialSymmetryR1(v.mechanic,{placedMutablePieces:[],selectedValidSealIds:["seal_a"]}).outcomeBand,"PARTIAL","missing piece accepted");
  const wrong={...diagnostic(),selectedDiscordantPiece:{sealId:"seal_b",x:6,y:2}};
  equal(evaluateAxialSymmetryR1(v.mechanic,wrong).outcomeBand,"PARTIAL","wrong piece accepted");
  equal(evaluateAxialSymmetryR1(v.mechanic,diagnostic()).outcomeBand,"SATISFIED","correct diagnosis rejected");
 });
 await test("N1: exposure saves N2 and reopens without mastery or evidence",async()=>{
  const {a,c,slotId}=await start();
  equal((await a.openMaxStory(c,slotId,ts)).narrative.currentNodeId,"N1","initial node");
  await a.advanceMaxIntro(c,slotId,ts);
  db.close();await db.open();
  const s=await a.openMaxStory(c,slotId,ts);
  equal(s.narrative.currentNodeId,"N2","lost node");
  equal(s.competency.exposureRecorded,true,"exposure missing");
  equal(s.competency.accreditedStage,"NONE","intro granted mastery");
  equal(s.character.currentFormTier,1,"intro granted form");
  equal(await db.evidenceRecords.count(),0,"intro granted evidence");
 });
 await test("N1-N5: autonomous complete story evolves only on eligible evidence",()=>complete(false));
 await test("N1-N5: A2 guided complete story unlocks region without mastery or evolution",()=>complete(true));
 await test("N2/N3: incorrect response, stale variant and duplicate event cannot advance twice",async()=>{
  const {a,c,slotId}=await start();
  await reject(()=>a.submitStoryTurn(c,turn(slotId,"var.max.construction_1","premature_event")));
  await a.advanceMaxIntro(c,slotId,ts);
  await reject(()=>a.finishMaxStory(c,slotId,ts));
  const failed=await a.submitStoryTurn(c,turn(slotId,"var.max.diagnosis_1","wrong_event",{mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:["seal_a"]}));
  equal(failed.snapshot.narrative.currentNodeId,"N2","failed answer advanced");
  equal(failed.snapshot.competency.accreditedStage,"NONE","failed diagnostic granted mastery");
  const evt=turn(slotId,"var.max.diagnosis_1","correct_event");
  await a.submitStoryTurn(c,evt);
  const old=await snapshot();
  const replay=await a.submitStoryTurn(c,evt);
  equal(replay.result.kind,"ALREADY_COMMITTED","duplicate event");
  equal(await snapshot(),old,"duplicate mutated story");
  await reject(()=>a.submitStoryTurn(c,{...evt,eventId:"stale_event"}));
  await reject(()=>a.recordStoryAssistance(c,{slotId,variantId:"var.max.diagnosis_1",sessionId:"story_session",level:"A2"}));
  equal(await snapshot(),old,"stale request changed state");
 });
 await test("N3: failed narrative write rolls back learning and retry resumes at second variant",async()=>{
  const {a,c,slotId}=await start();
  await a.advanceMaxIntro(c,slotId,ts);
  await a.submitStoryTurn(c,turn(slotId,"var.max.diagnosis_1","diagnose_event"));
  await a.submitStoryTurn(c,turn(slotId,"var.max.construction_1","build_first"));
  db.close();await db.open();
  equal((await a.openMaxStory(c,slotId,ts)).variant?.id,"var.max.construction_2","lost second configuration");
  const before=await snapshot(),fail=()=>{throw Error("Injected narrative write failure");};
  db.narrativeProgress.hook("updating",fail);
  try{await reject(()=>a.submitStoryTurn(c,turn(slotId,"var.max.construction_2","build_second")));}finally{db.narrativeProgress.hook("updating").unsubscribe(fail);}
  equal(await snapshot(),before,"partial learning survived failed narrative write");
  const r=await a.submitStoryTurn(c,turn(slotId,"var.max.construction_2","build_second"));
  equal(r.snapshot.narrative.currentNodeId,"N4","retry did not advance");
  equal(r.snapshot.competency.distinctAppliedSemanticGroups,["max_construction_1","max_construction_2"],"wrong groups");
 });
}
