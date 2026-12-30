import {torreWorldMapCases} from "./torre-world-map-browser";
import {techdomoBoardCases} from "./techdomo-board-browser";
import {adventureBackupCases} from "./adventure-backup-browser";
import {dialoguePanelCases} from "./dialogue-panel-browser";
import {dialogueSaveCases} from "./dialogue-save-browser";
import {dialogueDoubleCases} from "./dialogue-double-browser";
import {dialoguePendingCases} from "./dialogue-pending-browser";
import {levelProgressCases} from "./level-progress-browser";
import {playEntryCases} from "./play-entry-browser";
import {devicePreferenceCases} from "./device-preferences-browser";
import {gameAudioCases} from "./game-audio-browser";
import {walkingSceneCases} from "./walking-scene-browser";
import {adventureIndexedDbCases} from "./adventure-indexeddb-browser";
import {adventureMigrationCases} from "./adventure-migration-browser";
import {maxStoryCases} from "./max-story-browser";
import {maxContentCases} from "./max-content-browser";
import {atomicLearningCases} from "./atomic-learning-browser";
import {playUiCases} from "./play-ui-browser";
import {startGrayZone} from "../src/zones/gray-zone-session";
import {zones} from "../src/zones/registry";
import {novaStoryCases} from "./nova-story-browser";
import {songsScreenCases} from "./songs-screen-browser";
import * as storage from "../src/storage/db";
import {openReplay,ReplayConflictError,saveReplayCheckpoint,type ReplayScope} from "../src/storage/adventure-replay";
import {SaveSlotSchema,SlotBackupPackageSchema,VariantAttemptLedgerSchema,CharacterProgressStateSchema,CompetencyProgressStateSchema} from "@sylzei/content-schemas";
import type {ReplayCursor,SaveSlot} from "@sylzei/content-schemas";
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
async function snapshot(portable=false){
 return Promise.all([db.saveSlots,db.narrativeProgress,db.characterProgress,db.competencyProgress,db.variantLedger,db.evidenceRecords,db.pendingPresentations,db.replayCheckpoints,db.journeyEvents,db.zoneRuns,db.trialRuns].map(async t=>{
  const rows=await t.toArray();
  if(!portable||t.name!=="saveSlots")return rows;
  return rows.map(row=>{const {replayImportRevision:_,...exported}=row;return exported;});
 }));
}
async function writeReplay(slotId:SaveSlot["slotId"],hero:ReplayScope,cursor:ReplayCursor){
 const {expected}=await openReplay(slotId,hero,null);
 return saveReplayCheckpoint(slotId,hero,null,cursor,expected);
}
async function expectReplayConflict(write:()=>Promise<unknown>){
 try{await write();}catch(cause){if(cause instanceof ReplayConflictError)return;throw cause;}
 throw Error("Expected a stale practice conflict, but the write succeeded");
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
 const before=await snapshot(true);
 await db.evidenceRecords.delete(evidence.eventId);await db.pendingPresentations.delete(presentation.presentationId);
 await importSlotBackupSafely(backup,"slot_1");
 equal(await snapshot(true),before,"full restore changed portable data");
});
const novaAdventure="adv.nova.ciudadela_relay";
const maxAdventure="adv.max.symmetry_core";
const narrative=(slotId:SaveSlot["slotId"],adventureId:string)=>({slotId,adventureId,status:"COMPLETED" as const,
 currentNodeId:adventureId===novaAdventure?"N4":"N5",visitedNodeIds:["N1","N2","N3","N4"],unlockedRegionIds:[],updatedAtIso:t1});
await test("GX04 P1e backup V2: exact replay round trip, cross-slot remap, legacy restore and rollback",async()=>{
 const {NOVA_RELAY_VARIANT}=await import("../src/content/nova-adventure");
 const hero={hero:"Nova" as const};
 const point={kind:"nova" as const,stage:"N2" as const,variantId:NOVA_RELAY_VARIANT.id,sequence:["stabilize_core","channel_b"],guided:true};
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 await db.narrativeProgress.bulkAdd([narrative("slot_1",novaAdventure),narrative("slot_1",maxAdventure),narrative("slot_2",maxAdventure),narrative("slot_3",novaAdventure)]);
 await writeReplay("slot_1",hero,point);
 await writeReplay("slot_3",hero,{...point,sequence:["stabilize_core"]});
 await db.replayCheckpoints.bulkAdd([{slotId:"slot_1",adventureId:maxAdventure,step:"N2-C"},{slotId:"slot_2",adventureId:maxAdventure,step:"N2-B"}]);
 const backup=await exportSlotBackup("slot_1",t2);
 equal(backup.saveSchemaVersion,2,"portable format version");
 equal(backup.payload.slot.saveSchemaVersion,1,"local save schema is not bumped");
 equal(backup.payload.replayCheckpoints.map(r=>r.cursor),[point],"only the selected slot's restorable checkpoint is in the file");
 const before=await snapshot();
 const fail=()=>{throw Error("synthetic failing checkpoint write");};
 db.replayCheckpoints.hook("creating",fail);
 try{await rejects(()=>importSlotBackupSafely(backup,"slot_2"),"failed replay write accepted");}
 finally{db.replayCheckpoints.hook("creating").unsubscribe(fail);}
 equal(await snapshot(),before,"failed restore is atomic across all eleven tables");
 await importSlotBackupSafely(JSON.parse(JSON.stringify(backup)),"slot_2");
 const {expected:_restoredToken,...restored}=await openReplay("slot_2",hero,null);
 equal(restored,{cursor:point,status:"resumed",usesC03:false},"restored exact practice after remap");
 equal(await db.replayCheckpoints.get(["slot_2",maxAdventure]),undefined,"old destination checkpoint must be removed");
 equal((await openReplay("slot_3",hero,null)).cursor,{...point,sequence:["stabilize_core"]},"untouched third slot");
 equal((await openReplay("slot_1",{hero:"Nova",destination:1},null)).status,"fresh","whole-adventure checkpoint must not leak into a single challenge");
 // Historical V1 file with no replay table, exported before P1e.
 const v1={format:"sylzei-play-slot-backup",saveSchemaVersion:1,exportedAtIso:t2,checksumHex:"a0d8bcf7",payload:{
  slot:slot("slot_1"),narrativeProgress:[],characterProgress:[],competencyProgress:[],variantLedger:[],evidenceRecords:[],pendingPresentations:[]}};
 await importSlotBackupSafely(v1,"slot_2");
 equal((await db.replayCheckpoints.toArray()).filter(r=>r.slotId==="slot_2"),[],"V1 import must clear destination replay state");
 equal((await openReplay("slot_1",hero,null)).cursor,point,"V1 import must not touch other slots");
});
await test("GX04 P1e backup V2: every table owns its rows and rejects duplicate keys before any write",async()=>{
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR"),slot("slot_3","LEAF")]);
 await db.narrativeProgress.add(narrative("slot_1",novaAdventure));
 await db.characterProgress.add(CharacterProgressStateSchema.parse({slotId:"slot_1",characterId:"char.max",currentFormTier:1,unlockedCapabilityIds:[]}));
 await db.competencyProgress.add(CompetencyProgressStateSchema.parse({slotId:"slot_1",competencyId:"comp.logizei.axial_reflection"}));
 await db.variantLedger.add(VariantAttemptLedgerSchema.parse({slotId:"slot_1",variantId:"var.max.test_a",semanticGroup:"group_a",lastAttemptSessionId:"test_session"}));
 await db.evidenceRecords.add(evidence);await db.pendingPresentations.add(presentation);
 await writeReplay("slot_1",{hero:"Nova"},{kind:"at",stage:"N1"});
 const backup=await exportSlotBackup("slot_1",t2);
 const before=await snapshot();
 for(const table of ["narrativeProgress","characterProgress","competencyProgress","variantLedger","evidenceRecords","pendingPresentations","replayCheckpoints"] as const){
  const row=backup.payload[table][0]!;
  for(const rows of [[{...row,slotId:"slot_3"}],[row,{...row}]]){
   const invalid={...backup,payload:{...backup.payload,[table]:rows}};
   const parsed=SlotBackupPackageSchema.safeParse(invalid);
   assert(!parsed.success&&parsed.error.issues.some(issue=>issue.path[1]===table),table+" passed structural checks");
   await rejects(()=>importSlotBackupSafely(invalid,"slot_2"),table+" invalid rows imported");
   equal(await snapshot(),before,table+" invalid import altered some destination or source table");
  }
 }
});
await test("GX04 P1e replay: incompatible installed version or causal prefix is never resumed",async()=>{
 const {NOVA_RELAY_VARIANT}=await import("../src/content/nova-adventure");
 await db.saveSlots.add(slot("slot_1"));await db.narrativeProgress.add(narrative("slot_1",novaAdventure));
 const hero={hero:"Nova" as const};
 await writeReplay("slot_1",hero,{kind:"at",stage:"N1"});
 const point=await db.replayCheckpoints.get(["slot_1",novaAdventure]);
 if(!point||!("contentVersion" in point))throw Error("Missing valid replay point");
 const stale={...point,contentVersion:"0.0.0"};
 await db.replayCheckpoints.put(stale);
 const {expected:_staleToken,...recovered}=await openReplay("slot_1",hero,null);
 equal(recovered,{cursor:{kind:"at",stage:"N1"},status:"incompatible",usesC03:false},"stale content must start safely");
 equal(await db.replayCheckpoints.get(["slot_1",novaAdventure]),stale,"reading a stale point must not rewrite anything");
 await db.replayCheckpoints.put({...point,cursor:{kind:"nova",stage:"N2",variantId:NOVA_RELAY_VARIANT.id,sequence:["channel_a"],guided:true}});
 equal((await openReplay("slot_1",hero,null)).status,"incompatible","structurally valid but impossible Nova prefix must not resume");
 equal(await db.evidenceRecords.count(),0,"replay cursor checks must not write learning");
});
await test("GX04 P1e2 storage: imports invalidate even empty or identical replay points without exporting local revisions",async()=>{
 const {NOVA_RELAY_VARIANT}=await import("../src/content/nova-adventure");
 const hero={hero:"Nova" as const};
 const source={kind:"nova" as const,stage:"N2" as const,variantId:NOVA_RELAY_VARIANT.id,sequence:["stabilize_core"],guided:false};
 await db.saveSlots.bulkAdd([slot("slot_1"),slot("slot_2","STAR")]);
 await db.narrativeProgress.add(narrative("slot_1",novaAdventure));
 const emptyCopy=await exportSlotBackup("slot_1",t2);
 const first=await openReplay("slot_1",hero,null);
 await importSlotBackupSafely(emptyCopy,"slot_1");
 const reopened=await openReplay("slot_1",hero,null);
 equal(reopened.cursor,first.cursor,"both reads start empty");
 assert(reopened.expected.importRevision!==first.expected.importRevision,"restore must update local generation even without replay rows");
 const emptyAfterImport=await snapshot();
 await expectReplayConflict(()=>saveReplayCheckpoint("slot_1",hero,null,source,first.expected));
 equal(await snapshot(),emptyAfterImport,"a pre-import empty practice wrote to the restored slot");
 await saveReplayCheckpoint("slot_1",hero,null,source,reopened.expected);
 const portable=await exportSlotBackup("slot_1",t2);
 assert(!JSON.stringify(portable).includes("localRevision")&&!JSON.stringify(portable).includes("replayImportRevision"),"local revisions leaked to the backup");
 await importSlotBackupSafely(portable,"slot_1");
 const original=await openReplay("slot_1",hero,null);
 await importSlotBackupSafely(portable,"slot_1");
 const imported=await openReplay("slot_1",hero,null);
 equal(imported.cursor,original.cursor,"the restored point is deliberately identical");
 equal(imported.expected.pointRevision,original.expected.pointRevision,"this exact case relies on the import generation");
 const after=await snapshot();
 await expectReplayConflict(()=>saveReplayCheckpoint("slot_1",hero,null,{...source,sequence:[...source.sequence,"channel_a"]},original.expected));
 equal(await snapshot(),after,"an older identical point overwrote the newer imported save");
 await saveReplayCheckpoint("slot_1",hero,null,{...source,sequence:[...source.sequence,"channel_b"]},imported.expected);
 equal((await openReplay("slot_1",hero,null)).cursor,{...source,sequence:[...source.sequence,"channel_b"]},"explicit reread can continue safely");
 const beforeReimport=await snapshot();
 await rejects(()=>importSlotBackupSafely({...portable,checksumHex:"00000000"},"slot_1"),"bad import accepted");
 equal(await snapshot(),beforeReimport,"failed import must preserve the generation too");
});
await atomicLearningCases(test);
await maxContentCases(test);
await maxStoryCases(test);
await novaStoryCases(test);
await playUiCases(test);
await walkingSceneCases(test);
await torreWorldMapCases(test);
await techdomoBoardCases(test);
await dialoguePanelCases(test);
await dialogueSaveCases(test);
await dialogueDoubleCases(test);
await dialoguePendingCases(test);
await levelProgressCases(test);
await playEntryCases(test);
await devicePreferenceCases(test);
await gameAudioCases(test);
await songsScreenCases(test);
await adventureMigrationCases(test);
await adventureIndexedDbCases(test);
await adventureBackupCases(test);
await db.delete();
await test("WBS 3.6.1.02: la Biblioteca carga por el camino del juego y el reto no se salta",async()=>{
 const pack=await zones.load("biblioteca");
 equal(pack.challenges.length,6,"seis retos declarados");
 const zone=startGrayZone(pack,"max");
 equal(zone.read().beatId,"llegada","arranca en la llegada");
 zone.dispatch({type:"STORY",beatId:"llegada",input:{type:"NEXT"}});
 equal(zone.read().beatId,"sala","el paseo");
 zone.dispatch({type:"STORY",beatId:"sala",input:{type:"ARRIVE",spotId:"carrito"}});
 equal(zone.read().beatId,"sala","sin la nota no se abre el tablero");
 zone.dispatch({type:"STORY",beatId:"sala",input:{type:"ARRIVE",spotId:"nota"}});
 zone.dispatch({type:"STORY",beatId:"sala",input:{type:"ARRIVE",spotId:"carrito"}});
 zone.dispatch({type:"STORY",beatId:"carrito",input:{type:"NEXT"}});
 equal(zone.read().beatId,"pagina-1","primer tablero");
 equal(zone.read().challenge,{familyId:"routes",caseId:"biblioteca.1"},"el reto dice familia y caso");
 zone.dispatch({type:"STORY",beatId:"pagina-1",input:{type:"NEXT"}});
 equal(zone.read().beatId,"pagina-1","un avanzar suelto no cierra el reto");
 zone.dispatch({type:"SOLVED",beatId:"pagina-1"});
 equal(zone.read().beatId,"pagina-2","la llegada de la familia sí");
});
(window as any).__sylzeiStorageTests={tests,filter,registered};
