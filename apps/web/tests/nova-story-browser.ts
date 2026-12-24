import {activateSlot,db,exportSlotBackup,importSlotBackupSafely} from "../src/storage/db";
import {openNovaStory,applyNovaAction,NOVA_ADVENTURE_ID,type NovaAction} from "../src/storage/nova-story";
const timestamp="2026-12-09T12:00:00Z";
type Snapshot=Awaited<ReturnType<typeof openNovaStory>>;
const check=(condition:unknown,message:string)=>{if(!condition)throw Error(message);};
async function rejects(action:()=>Promise<unknown>){let failed=false;try{await action();}catch{failed=true;}check(failed,"Expected rejection");}
const act=(s:Snapshot,action:NovaAction)=>applyNovaAction({expected:s.narrative,action,sessionId:"nova-test-session"});
const begin=async()=>{await activateSlot("slot_1","SPIRAL",timestamp);return openNovaStory("slot_1");};
export async function novaStoryCases(test:(name:string,fn:()=>Promise<void>)=>Promise<void>){
 await test("Nova V01: fresh N2 hides graph; explicit A2 reveal is atomic and persists",async()=>{
  const entry=await begin();
  const initial=await act(entry,{kind:"advance"});
  check(!initial.revealed&&initial.narrative.currentNodeId==="N2","N2 automatically revealed");
  check(await db.variantLedger.count()===0,"Introduction awarded assistance");
  const fail=()=>{throw Error("Synthetic ledger failure");};
  db.variantLedger.hook("creating",fail);
  try{await rejects(()=>act(initial,{kind:"help"}));}finally{db.variantLedger.hook("creating").unsubscribe(fail);}
  const resumed=await openNovaStory("slot_1");
  check(!resumed.revealed&&resumed.narrative.novaRelay?.revision===initial.narrative.novaRelay?.revision,"Failed reveal changed N2");
  check(await db.variantLedger.count()===0,"Failed reveal left ledger");
  const guided=await act(resumed,{kind:"help"});
  check(guided.revealed&&guided.narrative.currentNodeId==="N2","Explicit guide not saved");
  check((await openNovaStory("slot_1")).revealed,"Guide lost on reentry");
  check((await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))?.firstRevealSource==="USER_HINT","Wrong assistance source");
 });
 await test("Nova checkpoint: stale concurrent actions cannot overwrite valid prefix",async()=>{
  const guided=await act(await begin(),{kind:"advance"});
  const core=await act(guided,{kind:"activate",id:"stabilize_core"});
  const results=await Promise.allSettled([act(core,{kind:"activate",id:"channel_a"}),act(core,{kind:"activate",id:"channel_b"})]);
  check(results.filter(r=>r.status==="fulfilled").length===1,"Stale concurrent writes accepted");
  const resumed=await openNovaStory("slot_1");
  const prefix=resumed.narrative.novaRelay?.activatedStepIds??[];
  check(prefix.length===2&&prefix[0]==="stabilize_core"&&["channel_a","channel_b"].includes(prefix[1]!),"Verified prefix lost");
  await rejects(()=>act(resumed,{kind:"advance"}));
 });
 await test("Nova checkpoint: slot backup restores actual prefix and irreversible A2 without new evidence",async()=>{
  let s=await act(await begin(),{kind:"advance"});
  s=await act(s,{kind:"activate",id:"stabilize_core"});
  s=await act(s,{kind:"activate",id:"channel_b"});
  s=await act(s,{kind:"help"});
  const backup=await exportSlotBackup("slot_1",timestamp);
  await db.narrativeProgress.delete(["slot_1",NOVA_ADVENTURE_ID]);
  await db.variantLedger.delete(["slot_1","var.nova.relay_initial"]);
  await importSlotBackupSafely(backup,"slot_1");
  const restored=await openNovaStory("slot_1");
  check(restored.revealed,"A2 lost on restore");
  check(JSON.stringify(restored.narrative.novaRelay?.activatedStepIds)===JSON.stringify(["stabilize_core","channel_b"]),"Checkpoint lost on restore");
  check(await db.evidenceRecords.count()===0&&await db.characterProgress.count()===0&&await db.competencyProgress.count()===0,"Backup created learning");
 });
 await test("Nova checkpoint: transfer reveal is saved before any dependency disclosure; reset cannot erase A2",async()=>{
  let s=await act(await begin(),{kind:"advance"});
  for(const id of ["stabilize_core","channel_a","channel_b","calibrate_emitter"])s=await act(s,{kind:"activate",id});
  s=await act(s,{kind:"advance"});
  check(!s.revealed&&s.narrative.currentNodeId==="N3","Transfer starts revealed");
  const fail=()=>{throw Error("Synthetic transfer hint failure");};
  db.variantLedger.hook("creating",fail);
  try{await rejects(()=>act(s,{kind:"help"}));}finally{db.variantLedger.hook("creating").unsubscribe(fail);}
  const transfer=await openNovaStory("slot_1");
  check(!transfer.revealed&&JSON.stringify(transfer.narrative)===JSON.stringify(s.narrative),"Failed hint altered the saved transfer cursor or revision");
  check(!(await db.variantLedger.get(["slot_1","var.nova.relay_transfer"]))?.everRevealedA2,"Failed transfer hint left a committed reveal");
  const revision=transfer.narrative.novaRelay?.revision;
  s=await act(transfer,{kind:"help"});
  check(s.revealed&&revision!==undefined&&s.narrative.novaRelay?.revision===revision+1,"Saved hint should commit exactly one revision");
  s=await act(s,{kind:"reset"});
  check((await openNovaStory("slot_1")).revealed,"Reset erased A2");
 });
}
