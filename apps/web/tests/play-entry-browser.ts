import {db, activateSlot} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";

const pause=(ms:number)=>new Promise(r=>setTimeout(r,ms));

/** WBS 3.4.1.01: el enlace del Inicio con héroe entra jugando cuando ya hay partida. */
export async function playEntryCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  const clear=async()=>{
    try { localStorage.removeItem(LAST_SLOT_KEY); } catch { /* nothing marked */ }
    await db.saveSlots.clear();
  };
  const open=async(url:string)=>{
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src=url;document.body.append(frame);
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    const wait=async<T>(pick:()=>T|null|undefined,reason:string)=>{for(let i=0;i<400;i++){const value=pick();if(value)return value;await pause(20);}throw Error(reason);};
    return {frame,get,wait};
  };

  for (const hero of ["max","nova"] as const) await test(`AC-190: /jugar?hero=${hero} entra directo al territorio del héroe con partida`,async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    localStorage.setItem(LAST_SLOT_KEY,"slot_1");
    const {frame,get,wait}=await open(`/jugar?hero=${hero}`);
    try {
      const screen=await wait(()=>get('[data-ux3-screen="territory"]'),"the play screen did not open the territory");
      if(screen.dataset.territory!==hero)throw Error(`the territory is ${screen.dataset.territory} instead of ${hero}`);
      if(get('[data-ux3-screen="slots"]')||get('#slots-title'))throw Error("the child had to choose a partida again");
    } finally {frame.remove();await clear();}
  });

  await test("AC-190: /jugar?hero=nova sin partida sigue eligiendo partida",async()=>{
    await clear();
    const {frame,get,wait}=await open("/jugar?hero=nova");
    try {
      await wait(()=>get("#slots-title"),"the partida picker did not open");
      if(get('[data-ux3-screen="territory"]'))throw Error("a territory opened without a partida");
    } finally {frame.remove();await clear();}
  });

  await test("AC-190: /jugar sin héroe con partida sigue entrando por el Inicio",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    localStorage.setItem(LAST_SLOT_KEY,"slot_1");
    const {frame,get,wait}=await open("/jugar");
    try {
      await wait(()=>get('[data-ux3-screen="home"]'),"the play screen did not open the home screen");
      if(get('[data-ux3-screen="territory"]'))throw Error("a bare /jugar jumped into a territory");
    } finally {frame.remove();await clear();}
  });

  await test("AC-190: la portada entra al juego con un toque real",async()=>{
    await clear();
    await activateSlot("slot_1","SPIRAL",new Date().toISOString());
    localStorage.setItem(LAST_SLOT_KEY,"slot_1");
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";
    frame.src="/";document.body.append(frame);
    const wait=async<T>(pick:()=>T|null|undefined,reason:string)=>{for(let i=0;i<500;i++){const value=pick();if(value)return value;await pause(20);}throw Error(reason);};
    try {
      const card=await wait(()=>frame.contentDocument?.querySelector<HTMLElement>('[data-start-hero="max"]'),"la portada no enseñó la tarjeta de Max");
      // El arnés da el toque con entrada real, no con element.click().
      card.setAttribute("data-test-user-gesture","touch");
      const territory=await wait(()=>frame.contentDocument?.querySelector<HTMLElement>('[data-ux3-screen="territory"]'),"un toque en la portada no llevó al territorio de Max");
      if(territory.dataset.territory!=="max")throw Error(`el territorio abierto es ${territory.dataset.territory}`);
      if(frame.contentDocument?.querySelector('[data-ux3-screen="slots"]'))throw Error("el niño tuvo que elegir partida después del toque");
    } finally {frame.remove();await clear();}
  });
}
