import { JourneyEventSchema, type SlotId } from "@sylzei/content-schemas";
import { JOURNEY_POLICY, journeyStatus, startStory, startTrial } from "@sylzei/core";
import { PUERTA } from "../src/content/torre/puerta.js";
import { TORRE } from "../src/content/torre/guion.js";
import { createIndexedDbAdventureStore } from "../src/storage/adventure-indexeddb.js";
import { activateSlot, db, exportSlotBackup, importSlotBackupSafely } from "../src/storage/db.js";
import { recordLevelResult } from "../src/storage/level-progress.js";

const when="2026-12-26T12:00:00.000Z";
const store=createIndexedDbAdventureStore(db);
async function seed(slotId:SlotId,seed:number) {
  await activateSlot(slotId,"SPIRAL",when);
  const events=Array.from({length:8},(_,i)=>JourneyEventSchema.parse({eventId:`backup.${seed}.${i}`,slotId,characterId:"char.max",
    meritKey:`merit.backup.${i}`,kind:i<6?"REPAIR":"RECOGNIZE",assistance:"A0",timestampIso:when,localDay:"2026-12-26"}));
  const trial=startTrial(PUERTA,"max",journeyStatus({events,slotId,characterId:"char.max",policy:JOURNEY_POLICY}),seed)?.state;
  if(!trial)throw Error("Fixture cannot start trial");
  const before=await store.load(slotId,"max",TORRE.id);
  if((await store.commit(slotId,"max",TORRE.id,before.revision,{story:startStory(TORRE,"max").state,trial,moments:events})).status!=="SAVED")throw Error("Fixture did not save");
}
const snapshot=async(slotId:SlotId)=>{
  const {story,trial,events}=await store.load(slotId,"max",TORRE.id);
  return JSON.stringify({story,trial,events:events.map(({slotId:_slot,...event})=>event)});
};
export async function adventureBackupCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>){
  await test("AC-183: a copy keeps each zone's point",async()=>{
    await seed("slot_1",5);
    const otra={...startStory(TORRE,"max").state,scriptId:"story.ciudadela",beatId:"llegada"};
    const before=await store.load("slot_1","max","story.ciudadela");
    if((await store.commit("slot_1","max","story.ciudadela",before.revision,{story:otra})).status!=="SAVED")throw Error("Second zone did not save");
    const portable=JSON.parse(JSON.stringify(await exportSlotBackup("slot_1",when)));
    await importSlotBackupSafely(portable,"slot_2");
    const torre=await store.load("slot_2","max",TORRE.id), zone=await store.load("slot_2","max","story.ciudadela");
    if(!torre.story||zone.story?.beatId!=="llegada")throw Error("A copy lost one of the two zones");
    if(zone.story.scriptId!=="story.ciudadela")throw Error("The copied zone changed identity");
  });
  await test("TC-081: portable backup restores all v3 tables and invalidates a gesture from before the import",async()=>{
    await seed("slot_1",1);await seed("slot_2",2);
    const expected=await snapshot("slot_1"),old=await store.load("slot_2","max",TORRE.id);
    const portable=JSON.parse(JSON.stringify(await exportSlotBackup("slot_1",when)));
    await importSlotBackupSafely(portable,"slot_2");
    if(await snapshot("slot_2")!==expected||await snapshot("slot_1")!==expected)throw Error("Restore did not remap all three v3 tables without touching the source");
    if((await store.commit("slot_2", "max", TORRE.id,TORRE.id,old.revision,{story:startStory(TORRE,"max").state})).status!=="STALE")throw Error("Import accepted a stale gesture");
  });
  await test("TC-081: a write failure during v3 restoration rolls back every table",async()=>{
    await seed("slot_1",3);await seed("slot_2",4);
    const portable=await exportSlotBackup("slot_1",when);
    const tables=async()=>JSON.stringify(await Promise.all(db.tables.map(t=>t.toArray())));
    const before=await tables();const stop=()=>{throw Error("Synthetic trial restore failure");};
    db.trialRuns.hook("creating",stop);
    let rejected=false;
    try{await importSlotBackupSafely(portable,"slot_2");}catch{rejected=true;}
    finally{db.trialRuns.hook("creating").unsubscribe(stop);}
    if(!rejected||await tables()!==before)throw Error("Failed restore committed at least part of the backup");
  });
  await test("AC-130: a damaged source row is counted and detached without losing valid moments",async()=>{
    await seed("slot_1",5);await seed("slot_2",6);
    const legal=(await db.journeyEvents.where("slotId").equals("slot_1").first())!;
    await db.journeyEvents.put({...legal,eventId:"backup.malformed",localDay:"not-a-day"});
    const copy=await exportSlotBackup("slot_1",when);
    if(copy.saveSchemaVersion!==3||copy.skippedRows!==1||copy.payload.journeyEvents.length!==8)throw Error("Export did not count and omit exactly the damaged row");
    if(await db.journeyEvents.where("slotId").equals("slot_1").count()!==9)throw Error("Export changed the source");
    const legacy={format:copy.format,saveSchemaVersion:2,exportedAtIso:copy.exportedAtIso,payload:{...copy.payload}};
    const {storyRuns,trialRuns,journeyEvents,zoneRuns,...v2}=legacy.payload;
    const sum=(value:unknown)=>{let n=2166136261,s=JSON.stringify(value);for(let i=0;i<s.length;i++){n^=s.charCodeAt(i);n=Math.imul(n,16777619);}return (n>>>0).toString(16).padStart(8,"0");};
    const damaged={...copy,payload:{...copy.payload,journeyEvents:[...copy.payload.journeyEvents,
      {...legal,eventId:"backup.malformed",localDay:"not-a-day"},{...legal,assistance:"A2"}]}};
    const tables=async()=>JSON.stringify(await Promise.all(db.tables.map(t=>t.toArray())));
    const prior=await tables();let failed=false;
    try{await importSlotBackupSafely(damaged,"slot_2");}catch{failed=true;}
    if(!failed||await tables()!==prior)throw Error("A changed backup with the original checksum wrote to the save");
    // Use a self-consistent synthetic fixture to exercise row validation after integrity checks.
    const outcome=await importSlotBackupSafely({...damaged,checksumHex:sum(damaged.payload)},"slot_2");
    if(outcome.skippedRows!==2||await db.journeyEvents.where("slotId").equals("slot_2").count()!==8)throw Error("Restore did not report one damaged row and one duplicate, without counting an export omission twice");
    const valid=await db.journeyEvents.get(["slot_2",legal.characterId,legal.eventId]);
    if(valid?.assistance!==legal.assistance)throw Error("A subsequent duplicate altered the first valid merit");
    await importSlotBackupSafely({...legacy,payload:v2,checksumHex:sum(v2)},"slot_2");
    const old=await store.load("slot_2","max",TORRE.id);
    if(old.story||old.trial||old.events.length)throw Error("Restoring a v2 file retained v3 history belonging to the replaced slot");
    if(await db.journeyEvents.where("slotId").equals("slot_1").count()!==9)throw Error("Legacy restore changed the source slot");
  });

  await test("TC-081: deleting a slot is atomic and leaves the other slot intact",async()=>{
    const {deleteSlotSafely}=await import("../src/storage/db.js");
    if(typeof deleteSlotSafely!=="function")throw Error("Atomic slot deletion is missing");
    await seed("slot_1",7);await seed("slot_2",8);
    const source=await snapshot("slot_2");
    const tables=async()=>JSON.stringify(await Promise.all(db.tables.map(t=>t.toArray())));
    const before=await tables(),stop=()=>{throw Error("Synthetic trial deletion failure");};
    db.trialRuns.hook("deleting",stop);
    let failed=false;
    try{await deleteSlotSafely("slot_1");}catch{failed=true;}
    finally{db.trialRuns.hook("deleting").unsubscribe(stop);}
    if(!failed||await tables()!==before)throw Error("Deletion failure leaked a partial state");
    await deleteSlotSafely("slot_1");
    for(const table of db.tables)if(await table.filter(row=>row.slotId==="slot_1").count())throw Error(`Deletion left rows in ${table.name}`);
    if(await snapshot("slot_2")!==source)throw Error("Deletion touched another slot");
  });

  await test("TC-081: a deleted slot never accepts an old gesture even with identical creation metadata",async()=>{
    const {deleteSlotSafely}=await import("../src/storage/db.js");
    const firstSlot=await activateSlot("slot_1","SPIRAL",when);
    const old=await store.load("slot_1","max",TORRE.id);
    const reactivated=await activateSlot("slot_1","SPIRAL",when);
    if((await store.load("slot_1","max",TORRE.id)).revision!==old.revision||reactivated.replayImportRevision!==firstSlot.replayImportRevision)throw Error("Reactivation changed the same instance");
    const change={story:startStory(TORRE,"max").state};
    await deleteSlotSafely("slot_1");
    try{await store.commit("slot_1", "max", TORRE.id,TORRE.id,old.revision,change);}catch{/* A missing slot can reject the gesture. */}
    if(await db.saveSlots.get("slot_1")||await db.zoneRuns.count()||await db.trialRuns.count()||await db.journeyEvents.count())throw Error("An old gesture recreated a deleted slot");
    const created=await activateSlot("slot_1","SPIRAL",when);
    const newState=await store.load("slot_1","max",TORRE.id);
    if(!created.replayImportRevision||newState.revision===old.revision)throw Error("An identical date and emblem reused a deleted instance's revision");
    if((await store.commit("slot_1", "max", TORRE.id,TORRE.id,old.revision,change)).status!=="STALE"||(await store.load("slot_1","max",TORRE.id)).story)throw Error("A stale gesture changed the new instance");
    const portable=await exportSlotBackup("slot_1",when);
    if("replayImportRevision" in portable.payload.slot)throw Error("A local instance identity escaped the backup");
    await importSlotBackupSafely(portable,"slot_1");
    const restored=await db.saveSlots.get("slot_1");
    if(!restored?.replayImportRevision||restored.replayImportRevision===created.replayImportRevision)throw Error("Restore reused a live identity");
    if((await store.commit("slot_1", "max", TORRE.id,TORRE.id,newState.revision,change)).status!=="STALE")throw Error("Restore accepted a pre-restore gesture");
  });

  await test("AC-169: el avance por niveles viaja en la copia y vuelve entero",async()=>{
    await seed("slot_1",9);
    const base={slotId:"slot_1" as const,nowIso:when};
    await recordLevelResult(db,{...base,hero:"max",familyId:"ordenes-caminos",level:10,passed:true,assistance:"A1"});
    await recordLevelResult(db,{...base,hero:"nova",familyId:"experimento-justo",level:3,passed:false,assistance:"A0"});
    const copy=await exportSlotBackup("slot_1",when);
    const carried=(copy.payload as {levelProgress?:unknown[]}).levelProgress??[];
    if(carried.length!==2)throw Error(`la copia lleva ${carried.length} filas de avance, se esperaban 2`);
    // Restaurar en otra partida trae el avance con la partida de destino.
    await importSlotBackupSafely(copy,"slot_2");
    const moved=await db.levelProgress.where("slotId").equals("slot_2").toArray();
    if(moved.length!==2)throw Error(`la restauración dejó ${moved.length} filas de avance, se esperaban 2`);
    const max=moved.find(row=>row.hero==="max"&&row.familyId==="ordenes-caminos"&&row.level===10);
    if(!max||!max.done||max.assistance!=="A1")throw Error("el nivel pasado no volvió como estaba: "+JSON.stringify(max));
    const nova=moved.find(row=>row.hero==="nova"&&row.familyId==="experimento-justo"&&row.level===3);
    if(!nova||nova.done)throw Error("el intento fallido no volvió como intento fallido");
    // Restaurar sobre la misma partida no borra el avance.
    await importSlotBackupSafely(copy,"slot_1");
    if(await db.levelProgress.where("slotId").equals("slot_1").count()!==2)throw Error("restaurar la copia borró el avance de la partida");
  });
}
