import React from "react";
import {createRoot} from "react-dom/client";
import {zones} from "../src/zones/registry.js";
import {loadCastArt} from "../src/adventure/cast-art.js";
import {DialogueWalkPreview} from "../src/adventure/dialogue/DialogueWalkPreview.js";
import {createIndexedDbAdventureStore} from "../src/storage/adventure-indexeddb.js";
import type {AdventureStore} from "../src/storage/adventure-store.js";
import {db, activateSlot} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";

const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/**
 * WBS 3.2.5.01(f): the walk with a store that fails. It is mounted here, not on the route,
 * because a failure has to be injected into the very store the screen is using.
 */
export async function dialoguePendingCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  const clear=async()=>{await db.zoneRuns.clear();await db.journeyEvents.clear();await db.saveSlots.clear();};
  const settle=async<T>(pick:()=>T|null|undefined,reason:string)=>{for(let i=0;i<500;i++){const value=pick();if(value)return value;await pause(20);}throw Error(reason);};

  const mount=async(store:AdventureStore,slotId:"slot_1"|undefined="slot_1")=>{
    const [pack,art]=await Promise.all([zones.load("torre"),loadCastArt()]);
    const host=document.createElement("div");host.style.width="390px";host.style.height="844px";document.body.append(host);
    const root=createRoot(host);
    root.render(React.createElement(DialogueWalkPreview,{pack,hero:"max" as const,gardens:false,art,store,...(slotId?{slotId}:{})}));
    const get=(selector:string)=>host.querySelector<HTMLElement>(selector);
    const phrase=()=>get("[data-dialogue-text]")?.textContent??"";
    return {host,root,get,phrase};
  };

  await test("AC-188: a save that fails keeps what was won, the next save stores it, and the warning tells",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    const real=createIndexedDbAdventureStore(db);
    let failing=true, commits=0;
    const store:AdventureStore={load:(...args)=>real.load(...args),commit:(...args)=>{commits++;return failing?Promise.reject(new Error("Synthetic write failure")):real.commit(...args);}};
    const {host,root,get,phrase}=await mount(store);
    try {
      await settle(()=>phrase().includes("solo tres encendidas")||null,"the walk did not open");
      (await settle(()=>get("[data-dialogue-next]"),"no Next button")).click();
      (await settle(()=>get('[data-target][data-spot-id="carta"]'),"the letter never became reachable")).click();
      await settle(()=>phrase().includes("la conexión está cortada")||null,"the letter did not speak");
      const won=await settle(()=>{const value=Number(get('[data-kind="syl"] dd')?.textContent);return value>0?value:null;},"the energy just won is not shown");
      if(await db.journeyEvents.where("slotId").equals("slot_1").count())throw Error("a failed save stored a moment anyway");
      // Leaving now would lose it, so the warning has to say so.
      (await settle(()=>get(".torre-bar a, .torre-bar button"),"no way back")).click();
      const warning=await settle(()=>get(".torre-end p")?.textContent??null,"the exit warning says nothing");
      if(!/guardar/i.test(warning))throw Error(`the warning does not mention the pending save: ${warning}`);
      (await settle(()=>get("[data-stay]"),"cannot stay")).click();
      await settle(()=>!get("[data-stay]")||null,"the exit dialog did not close");
      // The write works again: the next accepted change carries what was won while it was failing.
      failing=false;
      const before=commits;
      // Sentences advance inside the panel; the walk only stores when a whole moment is done.
      for(let i=0;i<40&&commits===before;i++){
        const step=get("[data-dialogue-next]")??get("[data-target]")??get("[data-choice]");
        if(step)step.click();
        await pause(100);
      }
      if(commits===before)throw Error("the next touch was never saved");
      let stored=0;
      for(let i=0;i<500&&!stored;i++){stored=await db.journeyEvents.where("slotId").equals("slot_1").count();if(!stored)await pause(20);}
      if(!stored)throw Error(`the energy won was not stored by the next save (zones=${await db.zoneRuns.count()}, commits=${commits}, text=${phrase()})`);
      if(Number(get('[data-kind="syl"] dd')?.textContent)!==won)throw Error("the screen lost the energy it was showing");
      (await settle(()=>get(".torre-bar a, .torre-bar button"),"no way back")).click();
      const dialog=await settle(()=>get(".torre-end"),"the exit dialog did not open");
      if(dialog.querySelector("p")?.textContent)throw Error(`the warning still speaks after a good save: ${dialog.querySelector("p")?.textContent}`);
    } finally {root.unmount();host.remove();await clear();}
  });

  await test("AC-188: a partida that cannot be read explains itself, retries, and lets the child play",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    const real=createIndexedDbAdventureStore(db);
    let readable=false;
    const store:AdventureStore={load:(...args)=>readable?real.load(...args):Promise.reject(new Error("Synthetic read failure")),commit:(...args)=>real.commit(...args)};
    const {host,root,get,phrase}=await mount(store);
    try {
      const panel=await settle(()=>get('[role="alert"]'),"an unreadable partida left the screen empty");
      if(!/No se puede abrir/i.test(panel.textContent??""))throw Error("the screen does not explain what happened");
      // Retrying while the partida is still unreadable keeps the explanation on screen.
      ([...host.querySelectorAll("button")].find(b=>/Reintentar/i.test(b.textContent??""))!).click();
      await settle(()=>get('[role="alert"]'),"the retry lost the explanation");
      // Once it can be read, the retry opens the walk.
      readable=true;
      ([...host.querySelectorAll("button")].find(b=>/Reintentar/i.test(b.textContent??""))!).click();
      await settle(()=>phrase().includes("solo tres encendidas")||null,"the retry did not open the walk");
    } finally {root.unmount();host.remove();await clear();}
  });

  await test("AC-188: playing without saving from the explanation starts the walk and stores nothing",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    const store:AdventureStore={load:()=>Promise.reject(new Error("Synthetic read failure")),commit:()=>Promise.reject(new Error("Synthetic write failure"))};
    const {host,root,get,phrase}=await mount(store);
    try {
      await settle(()=>get('[role="alert"]'),"an unreadable partida left the screen empty");
      ([...host.querySelectorAll("button")].find(b=>/Jugar sin guardar/i.test(b.textContent??""))!).click();
      await settle(()=>phrase().includes("solo tres encendidas")||null,"playing without saving did not start");
      (await settle(()=>get("[data-dialogue-next]"),"no Next button")).click();
      await pause(300);
      if(await db.zoneRuns.count())throw Error("playing without saving stored a run");
      if(await db.journeyEvents.count())throw Error("playing without saving stored a moment");
    } finally {root.unmount();host.remove();await clear();}
  });

  await test("AC-189: the Torre marks the partida in play and invents none",async()=>{
    await clear();
    const real=createIndexedDbAdventureStore(db);
    try { localStorage.removeItem(LAST_SLOT_KEY); } catch { /* nothing marked */ }
    // Without a partida the Torre marks nothing: the adult zone must not see a game that is not there.
    const alone=await mount(real,null as never);
    try {
      await settle(()=>alone.phrase().includes("solo tres encendidas")||null,"the walk did not open");
      if(localStorage.getItem(LAST_SLOT_KEY))throw Error("the Torre marked a partida it does not have");
    } finally {alone.root.unmount();alone.host.remove();}
    // With a partida in play the mark is written, so a tab playing the Torre is detected.
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    const playing=await mount(real);
    try {
      await settle(()=>playing.phrase().includes("solo tres encendidas")||null,"the walk did not open with a partida");
      if(localStorage.getItem(LAST_SLOT_KEY)!=="slot_1")throw Error(`the Torre did not mark its partida: ${localStorage.getItem(LAST_SLOT_KEY)}`);
    } finally {playing.root.unmount();playing.host.remove();await clear();}
  });
}
