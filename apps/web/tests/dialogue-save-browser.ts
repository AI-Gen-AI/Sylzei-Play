import {db, activateSlot} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";
import {PLAY_SESSION_KEY, playSessionLive} from "../src/storage/play-session.js";
import {TORRE} from "../src/content/torre/guion.js";

const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/** WBS 3.2.5.01(d): the Torre walk plays in the partida in play and stores its point there. */
export async function dialogueSaveCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  const clear=async()=>{
    try { localStorage.removeItem(LAST_SLOT_KEY); } catch { /* nothing was stored */ }
    await db.zoneRuns.clear(); await db.storyRuns.clear(); await db.journeyEvents.clear(); await db.saveSlots.clear();
  };
  const wait=async<T>(pick:()=>T|null|undefined,reason:string)=>{for(let i=0;i<400;i++){const v=pick();if(v)return v;await pause(20);}throw Error(reason);};

  await test("AC-133: the Torre walk reopens at the same point after a reload",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    localStorage.setItem(LAST_SLOT_KEY,"slot_1");
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src="/jugar/torre?modo=dialogo&hero=max";document.body.append(frame);
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    const phrase=()=>get('[data-dialogue-text]')?.textContent??"";
    const beat=()=>get("main[data-beat]")?.dataset.beat;
    try {
      await wait(()=>phrase().includes("solo tres encendidas")||null,"no welcome line");
      (await wait(()=>get('[data-dialogue-next]'),"no Next button")).click();
      const letter=await wait(()=>get('[data-target][data-spot-id="carta"]'),"the letter never became reachable");
      letter.click();
      await wait(()=>phrase().includes("la conexión está cortada")||null,"the letter did not speak");
      const before=beat();
      const saved=await wait(()=>db.zoneRuns.get(["slot_1","max",TORRE.id]).then(run=>run?.story??null),"nothing was saved");
      if(saved.beatId!==before)throw Error(`saved ${saved.beatId} but the screen shows ${before}`);
      if(!saved.visited.includes("carta"))throw Error("the visited letter was not stored: "+JSON.stringify(saved.visited));
      frame.contentWindow!.location.reload();
      await wait(()=>frame.contentDocument?.querySelector('main[data-beat]')??null,"the walk did not reopen");
      if(beat()!==before)throw Error(`reopened at ${beat()} instead of ${before}`);
      if(phrase().includes("solo tres encendidas"))throw Error("the welcome was played again over a saved run");
    } finally {frame.remove();await clear();}
  });

  await test("3.6.4.02: un doble toque mientras se guarda avanza lo mismo que uno solo",async()=>{
    // El segundo toque llega con el primero todavía guardando: no puede contar dos veces.
    const run=async(taps:number)=>{
      await clear();
      await activateSlot("slot_1","SPIRAL",new Date().toISOString());
      localStorage.setItem(LAST_SLOT_KEY,"slot_1");
      const frame=document.createElement("iframe");frame.width="390";frame.height="844";
      frame.src="/jugar/torre?modo=dialogo&hero=max";document.body.append(frame);
      const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
      const phrase=()=>get('[data-dialogue-text]')?.textContent??"";
      const beat=()=>get("main[data-beat]")?.dataset.beat??"";
      try {
        await wait(()=>phrase().includes("solo tres encendidas")||null,"no welcome line");
        const next=await wait(()=>get('[data-dialogue-next]'),"no Next button");
        for(let i=0;i<taps;i++)next.click();
        await pause(400);
        const after=beat();
        const saved=await wait(()=>db.zoneRuns.get(["slot_1","max",TORRE.id]).then(row=>row?.story??null),"nothing was saved");
        if(saved.beatId!==after)throw Error(`guardado ${saved.beatId} pero la pantalla está en ${after}`);
        return after;
      } finally {frame.remove();}
    };
    const once=await run(1), twice=await run(2);
    await clear();
    if(once!==twice)throw Error(`un toque lleva a ${once} y dos toques a ${twice}: el doble toque avanza de más`);
  });

  await test("AC-133: without a partida the walk stores nothing and the exit warning still warns",async()=>{
    await clear();
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src="/jugar/torre?modo=dialogo&hero=max";document.body.append(frame);
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    const phrase=()=>get('[data-dialogue-text]')?.textContent??"";
    try {
      await wait(()=>phrase().includes("solo tres encendidas")||null,"no welcome line");
      (await wait(()=>get('[data-dialogue-next]'),"no Next button")).click();
      (await wait(()=>get('[data-target][data-spot-id="carta"]'),"the letter never became reachable")).click();
      await wait(()=>phrase().includes("la conexión está cortada")||null,"the letter did not speak");
      const stored=await db.zoneRuns.toArray();
      if(stored.length)throw Error(`a walk without a partida stored ${stored.length} run(s)`);
      if((await db.saveSlots.toArray()).length)throw Error("the walk created a partida of its own");
      const back=await wait(()=>get('.torre-bar a[href="/jugar"]'),"no way back");
      back.click();
      const warning=await wait(()=>get('.torre-end p')?.textContent??null,"the exit warning never appeared");
      if(!warning.includes("desde el principio"))throw Error("the warning no longer tells the truth: "+warning);
    } finally {frame.remove();await clear();}
  });

  await test("AC-189: the Torre beats while it is open and the beat stops when it closes",async()=>{
    await clear();
    try { localStorage.removeItem(PLAY_SESSION_KEY); } catch { /* nothing beating */ }
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src="/jugar/torre?modo=dialogo&hero=max";document.body.append(frame);
    try {
      await wait(()=>frame.contentDocument?.querySelector('[data-dialogue-text]')??null,"the walk did not open");
      await wait(()=>playSessionLive(Date.now(), localStorage)||null,"the Torre is open but nothing beats");
      if(!localStorage.getItem(PLAY_SESSION_KEY))throw Error("the beat left no entry to read");
    } finally {
      frame.remove();
      // Closing the screen must not leave a beat behind, or the adult zone stays blocked for ever.
      await wait(()=>!playSessionLive(Date.now(), localStorage)||null,"the beat outlived the screen");
      await clear();
      try { localStorage.removeItem(PLAY_SESSION_KEY); } catch { /* nothing beating */ }
    }
  });
}
