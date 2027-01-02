import {db, activateSlot} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";
import {AUDIO_MUTED_KEY, REDUCED_MOTION_KEY} from "../src/storage/device-preferences.js";

const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/** WBS 3.2.5.02: sonido y menos movimiento, con el aparato por delante de la partida. */
export async function devicePreferenceCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  const clear=async()=>{
    try { localStorage.removeItem(LAST_SLOT_KEY); localStorage.removeItem(AUDIO_MUTED_KEY); localStorage.removeItem(REDUCED_MOTION_KEY); } catch { /* nothing stored */ }
    await db.saveSlots.clear(); await db.zoneRuns.clear(); await db.journeyEvents.clear();
  };
  const mutePartida=async(muted:boolean)=>{
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    const slot=await db.saveSlots.get("slot_1");
    await db.saveSlots.put({...slot!,audioMuted:muted});
    localStorage.setItem(LAST_SLOT_KEY,"slot_1");
  };
  const openWalk=async()=>{
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src="/jugar/torre?modo=dialogo&hero=max";document.body.append(frame);
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    for(let i=0;i<400;i++){const button=get('[aria-label="Sonido"]');if(button)return {frame,get,button};await pause(20);}
    frame.remove();
    throw Error("the Torre did not open its sound button");
  };
  /** El sonido se decide al abrir, así que se espera a que la pantalla lo aplique. */
  const sound=async(walk:{get:(selector:string)=>HTMLElement|null|undefined},quiet:boolean,reason:string)=>{
    for(let i=0;i<100;i++){
      const pressed=walk.get('[aria-label="Sonido"]')?.getAttribute("aria-pressed");
      if(pressed===String(!quiet))return;
      await pause(20);
    }
    throw Error(`${reason}: el botón dice ${walk.get('[aria-label="Sonido"]')?.getAttribute("aria-pressed")}`);
  };

  await test("AC-189: el aparato silenciado manda sobre una partida con sonido",async()=>{
    await clear();
    await mutePartida(false);
    localStorage.setItem(AUDIO_MUTED_KEY,"1");
    const walk=await openWalk();
    try {
      await sound(walk,true,"the Torre played sound although the device is muted");
    } finally {walk.frame.remove();await clear();}
  });

  await test("AC-189: sin elección en el aparato manda la partida",async()=>{
    await clear();
    await mutePartida(true);
    const muted=await openWalk();
    try {
      await sound(muted,true,"a muted partida opened the Torre with sound");
    } finally {muted.frame.remove();await clear();}
    await mutePartida(false);
    const loud=await openWalk();
    try {
      await sound(loud,false,"a partida with sound opened the Torre muted");
    } finally {loud.frame.remove();await clear();}
  });

  await test("AC-189: el aparato con sonido manda sobre una partida silenciada",async()=>{
    await clear();
    await mutePartida(true);
    localStorage.setItem(AUDIO_MUTED_KEY,"0");
    const walk=await openWalk();
    try {
      await sound(walk,false,"the device asked for sound and the Torre stayed muted");
    } finally {walk.frame.remove();await clear();}
  });
}
