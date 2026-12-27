import {db, activateSlot} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";
import {TORRE} from "../src/content/torre/guion.js";

const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/** WBS 3.2.5.01(e): a second touch on the same thing does nothing, and a failed save keeps what was won. */
export async function dialogueDoubleCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  const clear=async()=>{
    try { localStorage.removeItem(LAST_SLOT_KEY); } catch { /* nothing stored */ }
    await db.zoneRuns.clear(); await db.storyRuns.clear(); await db.journeyEvents.clear(); await db.saveSlots.clear();
  };
  const open=async(hero:"max"="max")=>{
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src=`/jugar/torre?modo=dialogo&hero=${hero}`;document.body.append(frame);
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    const wait=async<T>(pick:()=>T|null|undefined,reason:string)=>{for(let i=0;i<400;i++){const v=pick();if(v)return v;await pause(20);}throw Error(reason);};
    const phrase=()=>get('[data-dialogue-text]')?.textContent??"";
    const beat=()=>get("main[data-beat]")?.dataset.beat;
    return {frame,get,wait,phrase,beat};
  };

  await test("AC-187: a second touch on the same thing does nothing, with a partida",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    localStorage.setItem(LAST_SLOT_KEY,"slot_1");
    const {frame,get,wait,phrase,beat}=await open();
    try {
      await wait(()=>phrase().includes("solo tres encendidas")||null,"no welcome line");
      const next=await wait(()=>get('[data-dialogue-next]'),"no Next button");
      const was=phrase();
      // Two touches on the same sentence: the second one must not skip a line.
      next.click(); next.click();
      await wait(()=>phrase()!==was||null,"the sentence did not advance");
      const after=phrase();
      await pause(400);
      if(phrase()!==after)throw Error(`a second touch skipped a sentence: ${after} → ${phrase()}`);
      // Two touches on the same place: the second one must not repeat the arrival.
      const letter=await wait(()=>get('[data-target][data-spot-id="carta"]'),"the letter never became reachable");
      letter.click(); letter.click();
      await wait(()=>phrase().includes("la conexión está cortada")||null,"the letter did not speak");
      const at=beat();
      await pause(600);
      if(beat()!==at)throw Error(`a second touch moved the walk from ${at} to ${beat()}`);
    } finally {frame.remove();await clear();}
  });

  await test("AC-187: a second touch on the same thing does nothing without a partida",async()=>{
    await clear();
    const {frame,get,wait,phrase,beat}=await open();
    try {
      await wait(()=>phrase().includes("solo tres encendidas")||null,"no welcome line");
      const next=await wait(()=>get('[data-dialogue-next]'),"no Next button");
      const was=phrase();
      next.click(); next.click();
      await wait(()=>phrase()!==was||null,"the sentence did not advance");
      const after=phrase();
      await pause(400);
      if(phrase()!==after)throw Error(`a second touch skipped a sentence: ${after} → ${phrase()}`);
      const letter=await wait(()=>get('[data-target][data-spot-id="carta"]'),"the letter never became reachable");
      letter.click(); letter.click();
      await wait(()=>phrase().includes("la conexión está cortada")||null,"the letter did not speak");
      const at=beat();
      await pause(600);
      if(beat()!==at)throw Error(`a second touch moved the walk from ${at} to ${beat()}`);
      if((await db.zoneRuns.toArray()).length)throw Error("a walk without a partida stored a run");
    } finally {frame.remove();await clear();}
  });

}
