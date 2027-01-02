import {seedLegacyMax} from "./max-legacy-fixture";
import {db,activateSlot} from "../src/storage/db";
import type {SlotId} from "@sylzei/content-schemas";
import type {MaxStoryContent} from "../src/storage/max-story";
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
 await seedLegacyMax(slotId,ts);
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
function practiceResponse(c:MaxStoryContent,id:string):PlayerMechanicResponse{
 const v=c.bundle.variants.find(v=>v.id===id)!;
 if(v.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("Invalid practice variant");
 const m=v.mechanic;
 return m.subMode==="DIAGNOSTIC_MULTI_SEAL"?
  {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:m.diagnosticSeals.filter(x=>x.isSymmetricValid).map(x=>x.sealId),selectedDiscordantPiece:m.requiredDiscordantPiece!}:
  {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:c.bundle.solutions[id]!};
}
export async function maxStoryCases(test:Test){
 await test("MAX-UX-C03 checkpoint: A2 is durable practice, replay is idempotent and three slots isolate",async()=>{
  const a=api(),c=await a.loadMaxStoryContent();
  for(const slotId of ["slot_1","slot_2","slot_3"] as const){
   await activateSlot(slotId,"SPIRAL",ts);
   await a.openMaxStory(c,slotId,ts);await a.advanceMaxIntro(c,slotId,ts);
  }
  const id="slot_1",now="2026-12-09T11:00:00Z";
  const other=()=>db.narrativeProgress.where("slotId").anyOf("slot_2","slot_3").toArray();
  const untouched=await other();
  const run=(action:import("../src/storage/max-story").MaxC03Action,replay=false,replayRound=0)=>a.actMaxC03(c,{slotId:id,timestampIso:now,replay,replayRound,action});
  const read=()=>db.narrativeProgress.get([id,ADV]);
  const initial=await read();
  await reject(()=>run({kind:"answer",answer:{step:"B",point:{x:3,y:0}},eventId:crypto.randomUUID()}));
  const bad=await run({kind:"answer",answer:{step:"A",choice:1},eventId:crypto.randomUUID()});
  equal(bad.accepted,false,"Incorrect symmetric figure accepted");equal(await read(),initial,"Bad response changed IndexedDB");
  const fail=()=>{throw Error("Synthetic write failure");};
  db.narrativeProgress.hook("updating",fail);
  try{await reject(()=>run({kind:"hint",step:"A"}));}finally{db.narrativeProgress.hook("updating").unsubscribe(fail);}
  equal(await read(),initial,"Failed help persisted");
  await run({kind:"hint",step:"A"});
  db.close();await db.open();equal((await read())?.maxC03?.guided,["A"],"Guide lost on reentry");
  const first={kind:"answer",answer:{step:"A",choice:0},eventId:crypto.randomUUID()} as const;
  await run(first);const after=await read();await run(first);equal(await read(),after,"Resend mutated C03");
  equal(after?.maxC03?.steps.map(x=>x.role),["PRACTICE"],"A2 was treated as retention or accreditation");
  await run({kind:"answer",answer:{step:"B",point:{x:3,y:0}},eventId:crypto.randomUUID()});
  await run({kind:"answer",answer:{step:"C",point:{x:4,y:0}},eventId:crypto.randomUUID()});
  const resolved=await read();equal(resolved?.currentNodeId,"N3","C03 did not advance the story atomically");
  equal(resolved?.maxC03?.steps.map(x=>x.step),["A","B","C"],"Durable independent progress missing");
  equal(resolved?.visitedNodeIds.filter(x=>x==="N2").length,1,"Narrative merit duplicated");
  const repeatA={...first,eventId:crypto.randomUUID()};
  await reject(()=>run(first,true));await run(repeatA,true);await run(repeatA,true);
  await run({kind:"answer",answer:{step:"B",point:{x:3,y:0}},eventId:crypto.randomUUID()},true);
  await run({kind:"answer",answer:{step:"C",point:{x:4,y:0}},eventId:crypto.randomUUID()},true);
  equal((await read())?.maxC03?.steps,resolved?.maxC03?.steps,"Replay changed original work");
  equal((await read())?.maxC03?.replay?.length,3,"Replay is not saved");
  await run({kind:"restart"},true);await reject(()=>run(repeatA,true,0));
  equal((await read())?.maxC03?.replay,[],"Restart let a stale response into a new repeat");
  equal(await db.evidenceRecords.count(),0,"Unapproved C03 accreditation");
  equal((await db.competencyProgress.get([id,COMP]))?.accreditedStage,"NONE","C03 changed accredited stage");
  equal(await other(),untouched,"C03 leaked across slots");
 });

 await test("N2 restored guide: one practice event after re-entry and idempotent retry",async()=>{
  const {a,c,slotId}=await start();
  const variantId="var.max.diagnosis_1";
  await a.advanceMaxIntro(c,slotId,ts);
  await a.recordStoryAssistance(c,{slotId,variantId,sessionId:"prior_story_session",level:"A2"});
  const before=await db.variantLedger.get([slotId,variantId]);
  check(before?.everRevealedA2,"Guide was not saved");
  db.close();await db.open();
  const resumed=await a.openMaxStory(c,slotId,ts);
  check(resumed.previouslyRevealedA2,"Guide missing on resume");
  const input=turn(slotId,variantId,"story_restored_guide",diagnostic(),"resumed_story_session");
  const first=await a.submitStoryTurn(c,input);
  equal(first.result.kind,"COMMITTED","First submission");
  equal(first.result.resolution.evidenceRecord.evidenceRole,"PRACTICE","Visible guide misclassified");
  equal(first.snapshot.narrative.currentNodeId,"N3","Story did not advance");
  equal(first.snapshot.competency.accreditedStage,"NONE","Guided solution earned mastery");
  const after=await snapshot();
  const again=await a.submitStoryTurn(c,input);
  equal(again.result.kind,"ALREADY_COMMITTED","Retry counted as a new turn");
  equal(await db.evidenceRecords.count(),1,"Duplicate evidence");
  equal((await db.variantLedger.get([slotId,variantId]))?.firstRevealSource,before?.firstRevealSource,"Reveal origin changed");
  equal(await snapshot(),after,"Replay changed persistent state");
 });
 await test("G5 P07/P12/P13: guided closure, real practice cap, fresh evidence, later evolution and safe replay",async()=>{
  await complete(true);
  const a=api(),c:MaxStoryContent=await a.loadMaxStoryContent(),slotId="slot_1";
  const closed=await db.narrativeProgress.get([slotId,ADV]);
  const context=(sessionId:string)=>({slotId,sessionId});
  const first=context("practice_session_a");
  const original=await snapshot();
  const options=await a.readMaxPractice(c,first);
  equal(options.options.length,15,"approved visited bank");
  equal(options.options.filter((o:{fresh:boolean})=>o.fresh).length,11,"guided groups not fresh");
  equal(await snapshot(),original,"practice entry wrote state");
  const run=(sessionId:string,id:string,eventId:string)=>a.submitPracticeTurn(c,turn(slotId,id,eventId,practiceResponse(c,id),sessionId));
  const result=await run(first.sessionId,"var.max.diagnosis_2","practice_diagnosis");
  equal(result.result.resolution.evidenceRecord.evidenceRole,"COMPREHENSION","fresh diagnostic not credited");
  equal(result.practice.used,1,"first actual check not counted");
  await run(first.sessionId,"var.max.construction_3","practice_build_a");
  const capped=await snapshot();
  await reject(()=>run(first.sessionId,"var.max.construction_4","practice_over_cap"));
  await reject(()=>a.recordPracticeAssistance(c,{...first,variantId:"var.max.construction_4",level:"A2"}));
  equal(await snapshot(),capped,"cap violation wrote state");
  db.close();await db.open();
  equal((await a.readMaxPractice(c,first)).used,2,"reopened cap lost");
  const second="practice_session_b";
  await run(second,"var.max.construction_4","practice_build_b");
  const learned=await run(second,"var.max.repair_1","practice_transfer");
  equal(learned.practice.story.character.currentFormTier,2,"fresh evidence did not evolve Max");
  equal(learned.practice.story.competency.accreditedStage,"CONSOLIDATED","missing mastery");
  equal(learned.practice.story.pendingPresentations.length,1,"wrong pending presentation");
  equal(await db.narrativeProgress.get([slotId,ADV]),closed,"practice reset narrative");
  const {confirmMaxPresentation}=await import("../src/storage/db");
  await confirmMaxPresentation(slotId,learned.practice.story.pendingPresentations[0].presentationId);
  const third="practice_session_c";
  const before=await db.competencyProgress.get([slotId,COMP]);
  const repeated=await run(third,"var.max.diagnosis_2","practice_revisit_diagnosis");
  equal(repeated.result.resolution.evidenceRecord.evidenceRole,"RETENTION_CHECK","revisit repeated comprehension merit");
  const again=await run(third,"var.max.repair_1","practice_revisit_transfer");
  equal(again.result.resolution.evidenceRecord.evidenceRole,"RETENTION_CHECK","revisit repeated transfer merit");
  equal(again.practice.story.competency.comprehensionChecksPassed,before?.comprehensionChecksPassed,"repeat comprehension count");
  equal(again.practice.story.character.currentFormTier,2,"form regressed");
  equal(await db.pendingPresentations.count(),1,"duplicate presentation");
  const guided=await run("practice_session_d","var.max.construction_1","practice_revisit_guided");
  equal(guided.result.resolution.evidenceRecord.evidenceRole,"RETENTION_CHECK","old A2 gave autonomy");
  equal((await db.variantLedger.get([slotId,"var.max.construction_1"]))?.everRevealedA2,true,"A2 history erased");
  equal(await db.narrativeProgress.get([slotId,ADV]),closed,"replay reset story");
  await activateSlot("slot_2","STAR",ts);
  await a.openMaxStory(c,"slot_2",ts);
  await reject(()=>a.readMaxPractice(c,{slotId:"slot_2",sessionId:third}));
  equal((await db.characterProgress.get(["slot_2","char.max"]))?.currentFormTier,1,"practice crossed slot");
 });
 await test("G5 P07: exhausted approved practice bank offers safe pause without false autonomous variants",async()=>{
  await complete(true);
  const a=api(),c:MaxStoryContent=await a.loadMaxStoryContent(),ctx={slotId:"slot_1",sessionId:"practice_exhausted"};
  for(const v of c.bundle.variants)await a.recordPracticeAssistance(c,{...ctx,variantId:v.id,level:"A2"});
  const before=await snapshot(),state=await a.readMaxPractice(c,ctx);
  equal(state.options.filter((o:{fresh:boolean})=>o.fresh).length,0,"A2 bank wrongly fresh");
  equal(state.used,0,"assistance alone consumed check");
  equal(state.story.narrative.status,"COMPLETED","exhaustion blocked story");
  equal(await snapshot(),before,"reading exhausted bank mutated progress");
 });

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
