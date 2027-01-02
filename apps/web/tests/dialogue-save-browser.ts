import {db, activateSlot} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";
import {PLAY_SESSION_KEY, playSessionLive} from "../src/storage/play-session.js";
import {TORRE} from "../src/content/torre/guion.js";
import {JourneyEventSchema} from "@sylzei/content-schemas";
import {newMoment, startStory} from "@sylzei/core";
import {createMemoryAdventureStore, type AdventureStore} from "../src/storage/adventure-store.js";
import {clearPending, createStoryRun} from "../src/storage/story-run.js";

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

  // QA: lo pendiente vive en el navegador (localStorage) y en Node no existe, así que se prueba aquí.
  const pendingKey=`sylzei.run.pending.slot_1.max.${TORRE.id}`;
  const torreMoment=(id:string)=>newMoment([],JourneyEventSchema.parse({
    eventId:id,slotId:"slot_1",characterId:"char.max",kind:"DISCOVER",meritKey:"merit.test.torre",
    assistance:"A0",timestampIso:"2026-12-26T10:00:00.000Z",localDay:"2026-12-26"}));
  const cutsUntil=(real:AdventureStore)=>{
    let cut=true;
    const store:AdventureStore={
      load:(slotId,hero,scriptId)=>real.load(slotId,hero,scriptId),
      async commit(slotId,hero,scriptId,from,change){if(cut)throw Error("corte a propósito");return real.commit(slotId,hero,scriptId,from,change);},
    };
    return {store,stop:()=>{cut=false;}};
  };

  await test("3.6.4.02: lo pendiente se apunta en el navegador y se guarda al volver",async()=>{
    await clear();
    try { localStorage.removeItem(pendingKey); } catch { /* nada apuntado */ }
    const real=createMemoryAdventureStore(),{store,stop}=cutsUntil(real),moment=torreMoment("pendiente.1");
    try {
      const first=createStoryRun(store,"slot_1","max",TORRE);
      await first.open();
      await first.save(startStory(TORRE,"max").state,[moment]).catch(()=>undefined);
      const raw=localStorage.getItem(pendingKey);
      if(!raw)throw Error("con el guardado cortado no se apuntó nada en el navegador");
      if(!raw.includes(moment.eventId))throw Error("lo apuntado no lleva el momento pendiente: "+raw);
      // Se recarga la página: otra vuelta del juego, el mismo localStorage.
      stop();
      const second=createStoryRun(store,"slot_1","max",TORRE);
      await second.open();
      if(!second.pending.some(event=>event.eventId===moment.eventId))throw Error("al volver, el momento pendiente no estaba");
      await second.save(startStory(TORRE,"max").state);
      const saved=await real.load("slot_1","max",TORRE.id);
      if(!saved.events.some(event=>event.eventId===moment.eventId))throw Error("al volver, el momento pendiente no llegó a guardarse");
      if(localStorage.getItem(pendingKey))throw Error("lo pendiente no se borró después de guardarse");
    } finally {await clear();try{localStorage.removeItem(pendingKey);}catch{ /* nada apuntado */ }}
  });

  await test("3.6.4.02: lo pendiente se va con su partida y no entra en la que ocupe su hueco",async()=>{
    await clear();
    const keyOf=(slotId:string)=>`sylzei.run.pending.${slotId}.max.${TORRE.id}`;
    try {
      const real=createMemoryAdventureStore(),{store}=cutsUntil(real);
      for(const slotId of ["slot_1","slot_2"]){
        const run=createStoryRun(store,slotId as "slot_1"|"slot_2","max",TORRE);
        await run.open();
        await run.save(startStory(TORRE,"max").state,[torreMoment(`hueco.${slotId}`)]).catch(()=>undefined);
        if(!localStorage.getItem(keyOf(slotId)))throw Error(`la partida ${slotId} no apuntó lo suyo`);
      }
      // Se borra (o se restaura una copia en) el hueco de slot_1: lo pendiente de la anterior se va con ella.
      clearPending("slot_1");
      if(localStorage.getItem(keyOf("slot_1")))throw Error("lo pendiente de la partida borrada siguió ahí");
      if(!localStorage.getItem(keyOf("slot_2")))throw Error("borrar una partida se llevó por delante lo pendiente de otra");
      // La partida nueva que ocupe ese hueco no hereda los puntos de la anterior.
      const fresh=createStoryRun(store,"slot_1","max",TORRE);
      await fresh.open();
      if(fresh.pending.length)throw Error("la partida nueva heredó puntos pendientes de la anterior");
    } finally {
      try{localStorage.removeItem(keyOf("slot_1"));localStorage.removeItem(keyOf("slot_2"));}catch{ /* nada apuntado */ }
      await clear();
    }
  });

  await test("3.6.4.02: con localStorage lleno se sigue jugando, pero cerrar pierde lo pendiente",async()=>{
    await clear();
    const filled:string[]=[];
    try {
      // Se llena hasta el borde: primero a bloques grandes y al final byte a byte, hasta que no quepa ni uno.
      for(const size of [64*1024,1024,64,1]){
        for(let i=0;i<2000;i++){
          const key=`relleno.${size}.${i}`;
          try { localStorage.setItem(key,"x".repeat(size)); filled.push(key); } catch { break; }
        }
      }
      if(!filled.length)throw Error("no se pudo llenar localStorage: la prueba no mide nada");
      const real=createMemoryAdventureStore(),{store}=cutsUntil(real),moment=torreMoment("lleno.1");
      const first=createStoryRun(store,"slot_1","max",TORRE);
      await first.open();
      await first.save(startStory(TORRE,"max").state,[moment]).catch(()=>undefined);
      // Lo que se conserva: el momento sigue en memoria y la pantalla puede seguir guardando.
      if(!first.pending.some(event=>event.eventId===moment.eventId))throw Error("con localStorage lleno se perdió también lo pendiente en memoria");
      if(localStorage.getItem(pendingKey))throw Error("localStorage lleno y aun así se apuntó algo: la prueba no está llenando de verdad");
      // Lo que no se conserva: al cerrar, ese momento no vuelve. Se dice claro a propósito.
      const second=createStoryRun(store,"slot_1","max",TORRE);
      await second.open();
      if(second.pending.length)throw Error("con localStorage lleno lo pendiente no debería sobrevivir al cierre");
      if(first.pending.length!==1)throw Error("la pantalla anterior no debería haberse quedado sin lo pendiente");
    } finally {
      for(const key of filled)localStorage.removeItem(key);
      try{localStorage.removeItem(pendingKey);}catch{ /* nada apuntado */ }
      await clear();
    }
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
