import {db} from "../src/storage/db";
type Case={name:string;ok:boolean;error?:string};
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor<T>(fn:()=>T|undefined|null|false,message:string):Promise<T>{
 const deadline=Date.now()+6000;
 while(Date.now()<deadline){const result=fn();if(result)return result;await delay(60);}
 throw Error(message);
}
function button(doc:Document,match:RegExp){
 return [...doc.querySelectorAll("button")].find(b=>match.test(b.textContent??"")&&!b.disabled);
}
function click(doc:Document,match:RegExp){
 const b=button(doc,match);if(!b)throw Error("Missing enabled button: "+match);b.click();
}
async function withPlay(run:(frame:HTMLIFrameElement,doc:()=>Document)=>Promise<void>){
 const frame=document.createElement("iframe");
 frame.src="/jugar";frame.width="1024";frame.height="768";
 document.body.append(frame);
 const doc=()=>frame.contentDocument!;
 try{
  await waitFor(()=>button(doc(),/Entrar al Nexo/),"Entry did not load");
  await run(frame,doc);
 }finally{frame.remove();}
}
export async function playUiCases(test:(name:string,fn:()=>Promise<void>)=>Promise<void>){
 await test("UX intermediate: entry cannot bypass saved-slot selection",()=>withPlay(async(_,doc)=>{
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>doc().querySelector(".choice-card"),"No slot choices");
  if(button(doc(),/^Nexo del Saber$/))throw Error("Hub available before selecting a save");
 }));
 await test("UX intermediate: create slot, return to selector, reload and reopen",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot does not show Nueva travesía");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub did not open");
  const saved=await db.saveSlots.get("slot_1");
  if(saved?.emblemId!=="SPIRAL")throw Error("No saved Spiral metadata");
  click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Existing slot not recognized");
  frame.contentWindow!.location.reload();
  await waitFor(()=>button(doc(),/Entrar al Nexo/),"Reload did not return to entry");
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Existing slot lost after reload");
  click(doc(),/Continuar.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Saved slot did not reopen");
  if((await db.saveSlots.get("slot_1"))?.createdAtIso!==saved.createdAtIso)throw Error("Creation timestamp overwritten");
 }));
 await test("UX intermediate: preferences saved per slot, not copied between slots",()=>withPlay(async(_,doc)=>{
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Missing Spiral");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>button(doc(),/Audio activado/i),"No audio preference");
  click(doc(),/Audio activado/i);
  await waitFor(()=>button(doc(),/Audio silenciado/i),"Audio not muted");
  click(doc(),/Subtítulos activados/i);
  await waitFor(()=>button(doc(),/Subtítulos desactivados/i),"Subtitles not switched");
  click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Cometa/i),"Missing Comet");
  click(doc(),/Nueva travesía.*Cometa/i);
  await waitFor(()=>button(doc(),/Audio activado/i),"Second slot inherited mute");
  if(!button(doc(),/Subtítulos activados/i))throw Error("Second slot inherited subtitle preference");
  click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Missing saved Spiral");
  click(doc(),/Continuar.*Espiral/i);
  await waitFor(()=>button(doc(),/Audio silenciado/i),"First slot lost mute");
  if(!button(doc(),/Subtítulos desactivados/i))throw Error("First slot lost subtitle preference");
  const a=await db.saveSlots.get("slot_1"),b=await db.saveSlots.get("slot_2");
  if(!a?.audioMuted||a.subtitlesEnabled||b?.audioMuted||!b?.subtitlesEnabled)throw Error("Preferences mixed in IndexedDB");
 }));
 await test("UX intermediate: permission denial warns but does not prevent saving",()=>withPlay(async(frame,doc)=>{
  const storage=frame.contentWindow!.navigator.storage;
  Object.defineProperty(storage,"persist",{configurable:true,value:async()=>false});
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Permission denied blocked the slots");
  await waitFor(()=>doc().body.textContent?.includes("podría borrar los datos"),"No storage warning");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Permission denied blocked saving");
  if(!(await db.saveSlots.get("slot_1")))throw Error("No saved slot after permission denial");
 }));
 await test("UX intermediate: failed IndexedDB save cannot enter the hub",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Slot choices missing");
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval(
   'import("/src/storage/db.ts").then(m=>m.db)'
  );
  frameDb.saveSlots.hook("creating",()=>{throw new Error("Synthetic storage write failure");});
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>[...doc().querySelectorAll('[role="alert"]')].some(el=>el.textContent?.includes("No se ha podido guardar la partida")),"Write failure did not show an error");
  if(doc().querySelector(".play-stage--hub"))throw Error("Entered the hub after failed save");
  if(await db.saveSlots.get("slot_1"))throw Error("Failed save left a slot");
 }));
 await test("UX intermediate: actual Max board accepts the reflected puzzle",()=>withPlay(async(_,doc)=>{
  click(doc(),/Entrar al Nexo/);
  await waitFor(()=>doc().querySelector(".choice-card"),"No slot choices");
  (doc().querySelector(".choice-card") as HTMLButtonElement).click();
  await waitFor(()=>button(doc(),/Aventuras: Max/),"No Max adventure");
  click(doc(),/Aventuras: Max/);
  const svg=await waitFor(()=>doc().querySelector('svg[aria-label="Tablero del Núcleo Latente de Simetría"]'),"No geometry board");
  function place(x:number,y:number){
   const rect=svg.querySelector('rect[x="'+(58*x+3)+'"][y="'+(58*y+3)+'"]');
   if(!rect)throw Error("Missing board cell");
   rect.dispatchEvent(new (frameMouse(doc()))("click",{bubbles:true}));
  }
  click(doc(),/Cristal Turquesa/);await delay(80);place(6,1);await delay(80);place(5,4);await delay(80);
  click(doc(),/Filamento Dorado/);await delay(80);place(5,2);await delay(80);
  click(doc(),/Comprobar equilibrio/);
  await waitFor(()=>[...doc().querySelectorAll('[role="status"]')].some(el=>el.textContent?.includes("Equilibrio axial verificado")),"Exact reflected answer rejected");
 }));
}
function frameMouse(doc:Document){return (doc.defaultView as Window & typeof globalThis).MouseEvent;}
