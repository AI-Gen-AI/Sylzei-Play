import {seedLegacyMax} from "./max-legacy-fixture";
import {db} from "../src/storage/db";
import {evaluateCausalDagR2} from "@sylzei/core";
import {evaluateRelayActivation,NOVA_RELAY_PARAMS,NOVA_TRANSFER_CANDIDATE,NOVA_ADVENTURE_CANDIDATE} from "../src/content/nova-adventure";
type Case={name:string;ok:boolean;error?:string};
const delay=(ms:number)=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitFor<T>(fn:()=>T|undefined|null|false,message:string,timeout=6000):Promise<T>{
 const deadline=Date.now()+timeout;
 while(Date.now()<deadline){const result=fn();if(result)return result;await delay(60);}
 throw Error(message);
}
function button(doc:Document,match:RegExp){
 return [...doc.querySelectorAll("button")].find(b=>(match.test((b.textContent??"").trim())||match.test(b.getAttribute("aria-label")??""))&&!b.disabled);
}
function click(doc:Document,match:RegExp){
 const b=button(doc,match);if(!b)throw Error("Missing enabled button: "+match);b.click();
}
async function gestureClick(doc:Document,match:RegExp){
 const b=button(doc,match);if(!b)throw Error("Missing enabled gesture button: "+match);
 b.setAttribute("data-test-user-gesture","");
 await waitFor(()=>!b.isConnected||!b.hasAttribute("data-test-user-gesture"),"Browser did not deliver pointer gesture");
}
async function captureScene(doc:Document,selector:string,name:string){
 const target=doc.querySelector<HTMLElement>(selector);if(!target)throw Error("Evidence scene missing: "+selector);
 target.setAttribute("data-test-capture",name);
 await waitFor(()=>!target.hasAttribute("data-test-capture"),"Scene capture acknowledgement missing");
}
async function withPlay(run:(frame:HTMLIFrameElement,doc:()=>Document)=>Promise<void>){
 localStorage.removeItem("sylzei.play.lastSlot.v1");
 const frame=document.createElement("iframe");
 frame.src="/jugar";frame.width="1024";frame.height="768";
 document.body.append(frame);
 const doc=()=>frame.contentDocument!;
 try{
  await waitFor(()=>doc().querySelector(".choice-card")||doc().querySelector("[data-world-slot]"),"Game entry did not load",18000);
  await run(frame,doc);
 }finally{frame.remove();}
}
export async function playUiCases(test:(name:string,fn:()=>Promise<void>)=>Promise<void>){
 async function openSettings(doc:()=>Document){
  if(doc().querySelector("[data-settings-panel]"))return;
  await waitFor(()=>button(doc(),/^Configuración$/),"Settings unavailable");
  click(doc(),/^Configuración$/);
  await waitFor(()=>doc().querySelector("[data-settings-panel]"),"Settings not opened");
 }
 async function launchFromTerritory(doc:()=>Document){
  const launch=await waitFor(()=>{const b=doc().querySelector<HTMLButtonElement>('[data-ux3-screen="territory"] [data-world-launch]');return b&&!b.disabled?b:null;},"Territory launch unavailable");
  launch.click();
 }
 async function ensureMap(doc:()=>Document){
  if(doc().querySelector('[data-ux3-screen="map"]'))return;
  await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-nav="map"]:not(:disabled)'),"Map tab unavailable");
  doc().querySelector<HTMLButtonElement>('[data-nav="map"]')!.click();
  await waitFor(()=>doc().querySelector('[data-ux3-screen="map"]'),"Map did not open");
 }
 async function openWorldAdventure(doc:()=>Document,id:"max"|"nova"){
  await ensureMap(doc);
  const region=await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-world-alternative="'+id+'"]'),"Missing world region "+id);
  region.click();
  const launch=await waitFor(()=>{const b=doc().querySelector<HTMLButtonElement>('[data-world-launch="'+id+'"]');return b&&!b.disabled?b:null;},"Adventure unavailable "+id);
  launch.click();
 }
 async function resumeWorld(doc:()=>Document){
  await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Last valid slot did not reopen directly");
  if(doc().querySelector(".choice-card"))throw Error("Last valid slot asked again");
 }
 async function worldStatus(doc:()=>Document,id:"max"|"nova",status:string){
  await ensureMap(doc);
  return waitFor(()=>doc().querySelector('[data-world-alternative="'+id+'"][data-world-status="'+status+'"]'),"Incorrect saved world status "+id+" "+status);
 }

 await test("DP01 G2: versioned Nova graph, distinct transfer and rejected forbidden/duplicate/unknown prefix",async()=>{
  if(NOVA_ADVENTURE_CANDIDATE.nodes.length!==4||NOVA_ADVENTURE_CANDIDATE.protagonistCharacterId!=="char.nova")throw Error("Nova adventure contract invalid");
  const t=NOVA_TRANSFER_CANDIDATE.mechanic;
  if(t.mechanicType!=="R2_CAUSAL_DAG")throw Error("Transfer lacks R2 mechanic");
  if(evaluateCausalDagR2(t,["source","filter","sensor","terminal"]).outcomeBand!=="SATISFIED"||
     evaluateCausalDagR2(t,["source","sensor","filter","terminal"]).outcomeBand==="SATISFIED")throw Error("Transfer does not exercise chain dependencies");
  const p=NOVA_RELAY_PARAMS,prev=["stabilize_core"];
  for(const [params,id] of [[p,"unknown"],[p,"stabilize_core"],[{...p,forbiddenSteps:["channel_a"]},"channel_a"]] as const){
   const result=evaluateRelayActivation(params,prev,id);
   if(result.accepted||result.sequence.join(",")!=="stabilize_core")throw Error("Invalid prefix accepted: "+id);
  }
  const cycle={...p,edges:[...p.edges,{fromPrecondition:"calibrate_emitter",toStep:"stabilize_core"}]};
  if(evaluateRelayActivation(cycle,[],"stabilize_core").accepted)throw Error("Invalid graph accepted");
  if(!evaluateRelayActivation(p,prev,"channel_b").accepted)throw Error("Valid partial prefix rejected");
 });

 await test("DP05 shared HUD: dedicated game route, compact controls, accessible help and no redundant Nova backdrop",()=>withPlay(async(frame,doc)=>{
  const hud=()=>doc().querySelector<HTMLElement>("[data-game-hud]")!;
  if(doc().querySelector(".site-header")||!hud())throw Error("Marketing chrome remains in game");
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector("[data-world-slot]"),"World missing");
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova entrance missing");
  click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N2"]'),"Nova relay missing");
  if(doc().querySelector(".play-stage--nova .immersive-backdrop"))throw Error("Duplicated Nova backdrop");
  for(const [w,h] of [[1280,720],[390,844]]){
   frame.width=String(w);frame.height=String(h);await delay(120);
   const r=hud().getBoundingClientRect();
   if(r.height>132||r.top<0||r.right>doc().documentElement.clientWidth+1)throw Error("HUD not compact "+w);
   for(const b of hud().querySelectorAll<HTMLButtonElement>("button")){
    const br=b.getBoundingClientRect();if(br.width<44||br.height<43.5)throw Error("HUD control too small "+b.textContent);
   }
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("Game overflow "+w);
   await captureScene(doc(),"[data-game-hud]",w===1280?"hud-desktop":"hud-mobile");
  }
  click(doc(),/^Ayuda$/);await waitFor(()=>doc().querySelector("[data-game-help]"),"Help unavailable");
  click(doc(),/^Configuración$/);await waitFor(()=>doc().querySelector("[data-settings-panel]"),"Settings unavailable");
  if(doc().querySelector("[data-game-help]"))throw Error("Overlapping help and settings");
  click(doc(),/^Configuración$/);
  await waitFor(()=>!doc().querySelector("[data-settings-panel]"),"Settings failed to close");
  click(doc(),/^Mapa$/);await waitFor(()=>doc().querySelector("[data-world-slot]"),"Return to world lost");
  await openWorldAdventure(doc,"max");await waitFor(()=>doc().querySelector('[data-story-node="N1"]'),"Max not accessible from shared HUD");
  if(!hud().textContent?.includes("Max")||doc().querySelector(".site-header"))throw Error("Max not in shared shell");
 }));
 await test("UX intermediate: entry cannot bypass saved-slot selection",()=>withPlay(async(_,doc)=>{
  await waitFor(()=>doc().querySelector(".choice-card"),"No slot choices");
  if(button(doc(),/^Mapa$/)||button(doc(),/^Jugar$/)||await db.saveSlots.count())throw Error("Entry bypasses explicit initial save or repeats Play");
 }));
 await test("UX intermediate: create slot, return to selector, reload and reopen",()=>withPlay(async(frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot does not show Nueva travesía");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub did not open");
  const saved=await db.saveSlots.get("slot_1");
  if(saved?.emblemId!=="SPIRAL")throw Error("No saved Spiral metadata");
  await openSettings(doc);click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Existing slot not recognized");
  frame.contentWindow!.location.reload();
  await resumeWorld(doc);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Saved slot did not reopen");
  if((await db.saveSlots.get("slot_1"))?.createdAtIso!==saved.createdAtIso)throw Error("Creation timestamp overwritten");
 }));
 await test("UX intermediate: preferences saved per slot, not copied between slots",()=>withPlay(async(_,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Missing Spiral");
  click(doc(),/Nueva travesía.*Espiral/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Audio activado/i),"No audio preference");
  click(doc(),/Audio activado/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Audio silenciado/i),"Audio not muted");
  click(doc(),/Subtítulos activados/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Subtítulos desactivados/i),"Subtitles not switched");
  await openSettings(doc);click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Cometa/i),"Missing Comet");
  click(doc(),/Nueva travesía.*Cometa/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Audio activado/i),"Second slot inherited mute");
  if(!button(doc(),/Subtítulos activados/i))throw Error("Second slot inherited subtitle preference");
  await openSettings(doc);click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Missing saved Spiral");
  click(doc(),/Continuar.*Espiral/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Audio silenciado/i),"First slot lost mute");
  if(!button(doc(),/Subtítulos desactivados/i))throw Error("First slot lost subtitle preference");
  const a=await db.saveSlots.get("slot_1"),b=await db.saveSlots.get("slot_2");
  if(!a?.audioMuted||a.subtitlesEnabled||b?.audioMuted||!b?.subtitlesEnabled)throw Error("Preferences mixed in IndexedDB");
 }));
 await test("UX intermediate: permission denial warns but does not prevent saving",()=>withPlay(async(frame,doc)=>{
  const storage=frame.contentWindow!.navigator.storage;
  Object.defineProperty(storage,"persist",{configurable:true,value:async()=>false});
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Permission denied blocked the slots");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().body.textContent?.includes("podría borrar los datos"),"No storage warning");
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Permission denied blocked saving");
  if(!(await db.saveSlots.get("slot_1")))throw Error("No saved slot after permission denial");
 }));
 await test("UX intermediate: failed IndexedDB save cannot enter the hub",()=>withPlay(async(frame,doc)=>{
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
 async function openCollection(doc:()=>Document){
  await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-nav="collection"]:not(:disabled)'),"Collection tab unavailable");
  doc().querySelector<HTMLButtonElement>('[data-nav="collection"]')!.click();
  await waitFor(()=>doc().querySelector('[data-current-form-tier]'),"No live character form");
 }
 function assertCollection(doc:Document,tier:number,earned:boolean,pending=false){
  const max=doc.querySelector('[data-current-form-tier="'+tier+'"]');
  if(!max)throw Error("Wrong current form");
  const path=tier===2?"/assets/characters/SYL-MAX-06.webp":"/assets/characters/SYL-MAX-05.webp";
  if(!max.querySelector('img[src="'+path+'"]'))throw Error("Wrong form art");
  const check=(id:string,kind:string,unlocked:boolean)=>{
   const el=max.querySelector('[data-'+kind+'-id="'+id+'"]');
   if(!el||el.getAttribute("data-unlocked")!==String(unlocked))throw Error("Wrong state "+id);
  };
  check("cap.max.axis_sight_basic","capability",true);
  check("cap.max.composite_pattern_reveal","capability",tier===2);
  check("manif.max.axial_balance","manifestation",tier===2);
  for(const id of ["op_add","op_sub","op_mul","op_div"])check("manif.max."+id,"manifestation",false);
  if(Boolean(doc.querySelector('[data-reward-id="reward.max.equilibrium"][data-earned="true"]'))!==earned)throw Error("Wrong amulet ownership");
  if(doc.querySelectorAll('[data-reward-id="reward.max.equilibrium"][data-earned="true"]').length>1)throw Error("Duplicate amulet");
  if(Boolean(doc.querySelector('[data-evolution-pending="true"]'))!==pending)throw Error("Wrong pending evolution display");
 }
 await test("UX 3.3.4: fresh slot shows only Explorer, innate capability, latent symbols and no reward; read-only",()=>withPlay(async(_,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openCollection(doc);
  assertCollection(doc(),1,false);
  if(await db.characterProgress.count()||await db.competencyProgress.count()||await db.narrativeProgress.count()||await db.evidenceRecords.count())throw Error("Collection reading granted progress");
 }));
 async function startLegacyMax(doc:()=>Document,existing=false){
  if(existing)await resumeWorld(doc);
  else{
   await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Slot missing");
   click(doc(),/Nueva travesía.*Espiral/i);
   await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Legacy fixture slot not yet saved");
   await seedLegacyMax();
  }
  await openWorldAdventure(doc,"max");
 }
 const waitNode=(doc:()=>Document,node:string)=>waitFor(()=>doc().querySelector('[data-story-node="'+node+'"]'),"Missing narrative node "+node);
 function exactButton(doc:Document,label:string){
  const b=[...doc.querySelectorAll("button")].find(b=>!b.disabled&&b.getAttribute("aria-label")===label);
  if(!b)throw Error("Missing control "+label);
  b.click();
 }
 async function inspectMaxSeal(doc:()=>Document,letter:string){
  const detail='[data-seal-detail="seal_'+letter.toLowerCase()+'"]';
  if(!doc().querySelector(detail)){
   await waitFor(()=>doc().querySelector<HTMLButtonElement>('[aria-label="Examinar sello '+letter+'"]:not(:disabled)'),"Seal unavailable "+letter);
   exactButton(doc(),"Examinar sello "+letter);
  }
  await waitFor(()=>doc().querySelector(detail),"Max did not arrive at seal "+letter);
 }
 async function place(doc:()=>Document,kind:string,orientation:string,x:number,y:number){
  exactButton(doc(),"Pieza "+kind);await delay(60);
  const isRepair=!!doc().querySelector('[data-max-world="repair"]');
  const desired=({"arriba":"0","derecha":"90","abajo":"180","izquierda":"270"} as Record<string,string>)[orientation];
  if(doc().querySelector('[data-core-preview]')){
   for(let i=0;i<4&&doc().querySelector("[data-core-preview]")?.getAttribute("data-core-preview")!==desired;i++){
    exactButton(doc(),"Girar pieza 90 grados");await delay(60);
   }
   if(doc().querySelector("[data-core-preview]")?.getAttribute("data-core-preview")!==desired)throw Error("Wrong preview orientation");
  }else{exactButton(doc(),"Orientación "+orientation);await delay(60);}
  exactButton(doc(),(isRepair?"Casilla ":"Colocar o retirar pieza ")+x+","+y);await delay(60);
 }
 async function help(doc:()=>Document,variant:string){
  click(doc(),/Mostrar guía de Max/);
  await waitFor(()=>doc().querySelector('[data-guided="true"]'),"No guided state");
  if(!(await db.variantLedger.get(["slot_1",variant]))?.everRevealedA2)throw Error("Revealed without committed A2");
 }
 async function openExploration(doc:()=>Document){
  await waitFor(()=>button(doc(),/^Mapa$/),"Navigation must become available after saving");
  click(doc(),/^Mapa$/);
  await waitFor(()=>button(doc(),/Explorar con Max o Nova/),"Exploration station missing");
  click(doc(),/Explorar con Max o Nova/);
  await waitFor(()=>doc().querySelector('[data-exploration-companion="Max"]'),"Exploration did not load");
 }
 async function reach(doc:()=>Document,name:string,target:string){
  exactButton(doc(),target);
  await waitFor(()=>doc().querySelector('[data-exploration-travel="ARRIVED"] [aria-label="'+name+' en '+target+'"]'),"Arrival not confirmed "+target);
 }
 async function goToTarget(doc:()=>Document,name:string){
  await reach(doc,name,"Sendero");
  await reach(doc,name,name==="Max"?"Raíces":"Conductos");
  await reach(doc,name,name==="Max"?"Núcleo":"Relé");
 }
 await test("UX exploration: choose either companion, move only between connected points and enter the actual Max adventure",()=>withPlay(async(_,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openExploration(doc);
  if(button(doc(),/Entrar en aventura de Max/)||button(doc(),/Usar Amuleto del Equilibrio/))throw Error("Portal or amulet enabled before discovery");
  const target=doc().querySelector<HTMLButtonElement>('button[aria-label="Núcleo"]');
  if(!target?.disabled)throw Error("Can jump to distant nucleus");
  const scene=doc().querySelector<HTMLElement>('[aria-label="Campo de los Ensayos"]');
  if(!scene)throw Error("Missing Max scene");
  scene.focus();
  scene.dispatchEvent(new (doc().defaultView as Window & typeof globalThis).KeyboardEvent("keydown",{key:"ArrowLeft",bubbles:true,cancelable:true}));
  await delay(60);
  if(!doc().querySelector('[aria-label="Max en Entrada"]'))throw Error("Max left scene");
  await goToTarget(doc,"Max");
  click(doc(),/Investigar núcleo/);
  await waitFor(()=>button(doc(),/Entrar en aventura de Max/),"No actual Max portal");
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.narrativeProgress.count())throw Error("Exploration granted learning");
  click(doc(),/Entrar en aventura de Max/);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await openExploration(doc);
  await goToTarget(doc,"Max");click(doc(),/Investigar núcleo/);
  await waitFor(()=>button(doc(),/Entrar en aventura de Max/),"No resumed Max portal");
  click(doc(),/Entrar en aventura de Max/);
  await waitNode(doc,"N2");
  if(await db.evidenceRecords.count())throw Error("Exploration granted evidence");
 }));
 await test("UX exploration: Nova enters the existing relay without awarding competence or modifying saved Max",()=>withPlay(async(_,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openExploration(doc);
  exactButton(doc(),"Elegir a Nova");
  await waitFor(()=>doc().querySelector('[data-exploration-companion="Nova"]'),"Nova not selected");
  await goToTarget(doc,"Nova");click(doc(),/Investigar relé/);
  await waitFor(()=>button(doc(),/Abrir relé de Nova/),"Relay portal missing");
  click(doc(),/Abrir relé de Nova/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N1"]'),"Nova story entrance missing");
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.competencyProgress.count())throw Error("Nova exploration granted learning");
  if((await db.narrativeProgress.get(["slot_1","adv.nova.ciudadela_relay"]))?.currentNodeId!=="N1")throw Error("Nova entrance not saved");
 }));
 await test("P1 caminos vivos: finite confirmed travel, cancellation, companion switch, reduced motion and no learning writes",()=>withPlay(async(frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openExploration(doc);
  const scene=()=>doc().querySelector<HTMLElement>(".exploration-scene")!;
  const state=()=>doc().querySelector<HTMLElement>("[data-exploration-travel]")!;
  const avatar=()=>doc().querySelector<HTMLElement>(".exploration-avatar")!;
  const arrived=(name:string,place:string)=>doc().querySelector('[aria-label="'+name+' en '+place+'"]');
  const snapshot=async()=>JSON.stringify([await db.characterProgress.toArray(),await db.narrativeProgress.toArray(),await db.evidenceRecords.toArray(),await db.variantLedger.toArray(),await db.pendingPresentations.toArray()]);
  const before=await snapshot();
  const maxImg=await waitFor(()=>{const img=avatar()?.querySelector("img");return img?.complete&&img.naturalWidth>0?img:null;},"Max body not loaded");
  if(!maxImg.src.endsWith("max-explorer.png")||doc().defaultView!.getComputedStyle(maxImg).borderRadius!=="0px")throw Error("Max still portrait");
  exactButton(doc(),"Sendero");
  await waitFor(()=>state().dataset.explorationTravel==="TRAVELLING","No finite movement");
  if(!arrived("Max","Entrada")||state().dataset.explorationDestination!=="1,1"||button(doc(),/Investigar núcleo/))throw Error("Movement granted arrival or interaction early");
  click(doc(),/Cancelar desplazamiento/);
  await waitFor(()=>state().dataset.explorationTravel==="CANCELLED","Cancel unavailable");
  await delay(700);
  if(!arrived("Max","Entrada")||state().dataset.explorationDestination)throw Error("Stale timer granted cancelled arrival");
  exactButton(doc(),"Elegir a Nova");
  await waitFor(()=>state().dataset.explorationCompanion==="Nova","Nova not selected");
  await waitFor(()=>doc().querySelector('[data-nova-animation="idle"][data-nova-ready="true"]'),"Nova idle atlas not loaded");
  exactButton(doc(),"Sendero");
  await waitFor(()=>doc().querySelector('[data-nova-animation="walk"]'),"Nova did not walk");
  await waitFor(()=>state().dataset.explorationTravel==="ARRIVED"&&arrived("Nova","Sendero"),"Nova did not arrive");
  await waitFor(()=>doc().querySelector('[data-nova-animation="idle"]'),"Nova did not return to idle");
  exactButton(doc(),"Conductos");
  await waitFor(()=>state().dataset.explorationTravel==="TRAVELLING","No second movement");
  exactButton(doc(),"Elegir a Max");
  await delay(700);
  if(!arrived("Max","Entrada")||state().dataset.explorationTravel!=="AT_REST")throw Error("Switch retained previous arrival");
  scene().focus();scene().dispatchEvent(new (doc().defaultView as Window & typeof globalThis).KeyboardEvent("keydown",{key:"d",bubbles:true,cancelable:true}));
  await waitFor(()=>state().dataset.explorationTravel==="ARRIVED"&&arrived("Max","Sendero"),"WASD did not move");
  for(const width of [390,320]){
   frame.width=String(width);await delay(120);
   const area=doc().querySelector(".exploration-map")!.getBoundingClientRect();
   const rect=avatar().getBoundingClientRect();
   if(rect.left<area.left||rect.right>area.right||rect.top<area.top||rect.bottom>area.bottom)throw Error("Body clipped at "+width);
   for(const b of doc().querySelectorAll<HTMLButtonElement>(".exploration-waypoint")){const r=b.getBoundingClientRect();if(r.height<43.5||r.width<43.5)throw Error("Waypoint too small");}
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2){const viewport=doc().documentElement.clientWidth;const offenders=Array.from(doc().querySelectorAll<HTMLElement>("body *")).filter(e=>e.getBoundingClientRect().right>viewport+2).slice(0,8).map(e=>[e.tagName,e.className,e.getBoundingClientRect().right]);throw Error("Exploration overflow "+width+": "+JSON.stringify(offenders));}
   if(width===390)await captureScene(doc(),".exploration-scene","paths-max-mobile");
  }
  exactButton(doc(),"Elegir a Nova");
  await mediaPreference(frame,true);
  try{
   await reach(doc,"Nova","Sendero");
   const sprite=doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
   if(sprite?.dataset.novaReady!=="false"||doc().defaultView!.getComputedStyle(avatar()).transitionDuration!=="0s")throw Error("Reduced movement not static");
   await captureScene(doc(),".exploration-scene","paths-nova-reduced");
  }finally{await mediaPreference(frame,false);}
  if(await snapshot()!==before)throw Error("Exploration mutated learning or narrative state");
 }));
 async function startNova(doc:()=>Document){
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova narrative opening missing");
  click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-position="spawn"]'),"Nova not at scene entry");
  const check=doc().querySelector<HTMLButtonElement>(".nova-check")!;
  if(!check.hidden||!check.disabled||doc().querySelector("[data-nova-selected]"))throw Error("Spawn wrongly authorizes device activation");
 }
 function overlaps(a:DOMRect,b:DOMRect){
  return Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
 }
 async function assertBody(doc:()=>Document,scope:string,name:"max"|"nova",state:string,asset:string){
  const body=await waitFor(()=>doc().querySelector<HTMLElement>(scope+' [data-companion-body="'+name+'"][data-companion-state="'+state+'"]'),"Missing "+name+" body state "+state);
  const img=await waitFor(()=>{const i=body.querySelector("img");return i?.complete&&i.naturalWidth>0?i:null;},"Body sprite failed to load");
  if(!img.getAttribute("src")?.endsWith(asset))throw Error("Wrong body form "+img.getAttribute("src"));
  const css=doc().defaultView!.getComputedStyle(img);
  if(css.borderRadius!=="0px"||css.objectFit!=="contain")throw Error("Sprite still clipped into portrait");
  return body;
 }
 async function assertNovaClear(doc:()=>Document){
  await waitFor(()=>doc().querySelector('[data-nova-travel="ARRIVED"]'),"Nova has not arrived");
  await delay(120);
  const d=doc(),board=d.querySelector<HTMLElement>(".nova-network")!,body=board.querySelector<HTMLElement>(".nova-scene-companion")!;
  const b=board.getBoundingClientRect(),r=body.getBoundingClientRect();
  if(r.left<b.left||r.right>b.right||r.top<b.top||r.bottom>b.bottom)throw Error("Nova clipped at scene edge");
  if(board.dataset.n2Art==="true"||board.dataset.n3Art==="true"){
   const art=board.dataset.n3Art==="true"?(await import("../src/mechanics/scene-contract/scene-nova-n3-v01.json")).default:(await import("../src/mechanics/scene-contract/scene-nova-art-v01.json")).default;
   const x=Number(body.dataset.groundX),y=Number(body.dataset.groundY);
   const polygon=art.walkable_polygon;
   const inside=(px:number,py:number)=>{let hit=false;for(let i=0,j=polygon.length-1;i<polygon.length;j=i++){const [xi,yi]=polygon[i]!,[xj,yj]=polygon[j]!;if((yi!>py)!==(yj!>py)&&px<(xj!-xi!)*(py-yi!)/(yj!-yi!)+xi!)hit=!hit;}return hit;};
   for(let i=0;i<32;i++){
    const a=2*Math.PI*i/32,pt=[x+31*Math.cos(a),y+11*Math.sin(a)];
    if(!inside(pt[0]!,pt[1]!))throw Error("Nova ground contact leaves floor");
   }
   for(const station of art.stations)if(Math.hypot((x-station.base[0]!)/(31+station.footprint[0]!/2),(y-station.base[1]!)/(11+station.footprint[1]!/2))<=1)throw Error("Ground contact intersects "+station.id);
   const modules=[...board.querySelectorAll("button[data-nova-module]")];
   for(let i=0;i<modules.length;i++)for(let j=i+1;j<modules.length;j++)if(overlaps(modules[i]!.getBoundingClientRect(),modules[j]!.getBoundingClientRect()))throw Error("Nova hit areas overlap");
  }else for(const module of board.querySelectorAll("button[data-nova-module]")){
   if(overlaps(r,module.getBoundingClientRect()))throw Error("Nova overlaps "+module.getAttribute("data-nova-module"));
  }
  if(d.defaultView!.getComputedStyle(body).pointerEvents!=="none")throw Error("Nova can intercept device input");
 }
 async function inspectNova(doc:()=>Document,label:string,id:string,waitForArrival=true){
  exactButton(doc(),label);
  await waitFor(()=>doc().querySelector('[data-nova-target="'+id+'"] img,[data-nova-position="'+id+'"] img'),"Nova did not approach "+label+" (travel="+doc().querySelector<HTMLElement>(".nova-relay")?.dataset.novaTravel+" target="+doc().querySelector<HTMLElement>(".n2-art-actor")?.dataset.novaTarget+" position="+doc().querySelector<HTMLElement>(".n2-art-actor")?.dataset.novaPosition+")");
  if(waitForArrival)await waitFor(()=>doc().querySelector('[data-nova-travel="ARRIVED"] [data-nova-position="'+id+'"] img'),"Nova did not arrive "+label);
 }
 async function activateNova(doc:()=>Document,label:string,id:string){
  await inspectNova(doc,label,id);
  click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector('[data-nova-selected="'+id+'"]'),"Device did not activate: "+id);
 }
 await test("DP04 World: canonical map, native touch and keyboard, actual statuses, direct resume and missing pointer",()=>withPlay(async(frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"New save unavailable");
  click(doc(),/Nueva travesía.*Espiral/i);
  await worldStatus(doc,"max","DISPONIBLE");await worldStatus(doc,"nova","DISPONIBLE");
  const map=()=>doc().querySelector<HTMLElement>("[data-world-map]")!;
  if(await db.narrativeProgress.count()||await db.evidenceRecords.count())throw Error("Map read created progress");
  click(doc(),/Ver ilustración del mundo/);
  const panorama=await waitFor(()=>{const img=map().parentElement!.querySelector<HTMLImageElement>(".scene-art");return img?.complete&&img.naturalWidth===1600?img:null;},"Canonical panorama not loaded");
  if(!panorama.src.includes("SYL-NEX-01"))throw Error("Wrong panorama art");
  for(const width of [1440,1024,390,320]){
   frame.width=String(width);frame.height="850";await delay(120);
   const area=map().querySelector(".carto-stage")!.getBoundingClientRect();
   for(const pin of map().querySelectorAll<HTMLButtonElement>("[data-world-pin]")){
    const r=pin.getBoundingClientRect();
    if(r.width<43.5||r.height<43.5||r.left<area.left||r.right>area.right||r.top<area.top||r.bottom>area.bottom)throw Error("Map pin clipped or too small at "+width);
   }
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("World horizontal overflow at "+width);
   if(width===1024||width===390)await captureScene(doc(),'[data-ux3-screen="map"]',width===1024?"world-desktop":"world-mobile");
  }
  frame.width="1024";frame.height="768";await delay(120);
  await gestureClick(doc(),/Llanuras/);
  await waitFor(()=>doc().querySelector('[data-ux3-screen="territory"][data-territory="max"]'),"Pointer did not open Max territory");
  click(doc(),/Volver al mapa del Nexo/);
  await waitFor(()=>doc().querySelector('[data-ux3-screen="map"]'),"Map return lost");
  const nova=map().querySelector<HTMLButtonElement>('[data-world-pin="nova"]')!;
  nova.focus();nova.setAttribute("data-test-user-key","Enter");
  await waitFor(()=>!nova.isConnected||!nova.hasAttribute("data-test-user-key"),"Keyboard not delivered");
  await waitFor(()=>doc().querySelector('[data-ux3-screen="territory"][data-territory="nova"]'),"Enter did not open Nova territory");
  click(doc(),/Volver al mapa del Nexo/);
  frame.width="1024";await delay(120);
  await openWorldAdventure(doc,"max");await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await waitFor(()=>button(doc(),/^Mapa$/),"Map return unavailable");click(doc(),/^Mapa$/);
  await worldStatus(doc,"max","EN_CURSO");await worldStatus(doc,"nova","DISPONIBLE");
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova entrance missing");
  click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N2"]'),"Nova story not started");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>button(doc(),/^Mapa$/),"Map return unavailable");click(doc(),/^Mapa$/);
  await worldStatus(doc,"max","EN_CURSO");await worldStatus(doc,"nova","EN_CURSO");
  const saved=JSON.stringify(await db.narrativeProgress.toArray());
  frame.contentWindow!.location.reload();
  await resumeWorld(doc);await worldStatus(doc,"max","EN_CURSO");await worldStatus(doc,"nova","EN_CURSO");
  if(JSON.stringify(await db.narrativeProgress.toArray())!==saved)throw Error("Direct resume mutated narratives");
  frame.contentWindow!.localStorage.setItem("sylzei.play.lastSlot.v1","slot_3");
  frame.contentWindow!.location.reload();
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Missing pointer did not offer existing slot");
  if(await db.saveSlots.count()!==1)throw Error("Missing pointer created another slot");
  click(doc(),/Continuar.*Espiral/i);await worldStatus(doc,"nova","EN_CURSO");
 }));
 await test("G5 AC-WORLD-01: read error cannot reopen stale slot or create a save; retry preserves progress",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);
  await worldStatus(doc,"max","DISPONIBLE");
  await openWorldAdventure(doc,"max");await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await waitFor(()=>button(doc(),/^Mapa$/),"World return unavailable after save");
  click(doc(),/^Mapa$/);await worldStatus(doc,"max","EN_CURSO");
  const remote=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)') as typeof db;
  const before=JSON.stringify(await db.saveSlots.toArray()),story=JSON.stringify(await db.narrativeProgress.toArray());
  let failures=0;
  const reject=()=>{failures++;throw Error("Injected save slot read failure");};
  remote.saveSlots.hook("reading",reject);
  try{
   await openSettings(doc);click(doc(),/^Cambiar partida$/);
   await waitFor(()=>doc().querySelector('[role="alert"]')?.textContent?.includes("No se pueden leer las partidas locales"),"Read failure not shown");
   await waitFor(()=>button(doc(),/^Reintentar$/),"Read retry unavailable");
   if(!failures||doc().querySelector(".choice-card")||button(doc(),/^Mapa$/)||doc().querySelector("[data-world-slot]"))throw Error("Failed reading exposes stale world or creation");
   click(doc(),/^Reintentar$/);
   await waitFor(()=>failures>=2&&button(doc(),/^Reintentar$/),"Repeated failure not recoverable");
   if(JSON.stringify(await db.saveSlots.toArray())!==before||JSON.stringify(await db.narrativeProgress.toArray())!==story)throw Error("Read error mutated data");
  }finally{remote.saveSlots.hook("reading").unsubscribe(reject);}
  click(doc(),/^Reintentar$/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Retry lost previous save");
  if(doc().querySelectorAll(".choice-card").length!==3||JSON.stringify(await db.saveSlots.toArray())!==before)throw Error("Retry created or modified a save");
  click(doc(),/Continuar.*Espiral/i);
  await worldStatus(doc,"max","EN_CURSO");
  if(JSON.stringify(await db.narrativeProgress.toArray())!==story||await db.saveSlots.count()!==1)throw Error("Retry lost progress");
 }));
 await test("G5 Qwen arrival: immediate destination activation must not commit during WALK",()=>withPlay(async(_,doc)=>{
  await startNova(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  const before=JSON.stringify(await db.narrativeProgress.toArray());
  const check=()=>doc().querySelector<HTMLButtonElement>(".nova-check")!;
  const sprite=()=>doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
  const actor=()=>doc().querySelector<HTMLElement>(".nova-scene-companion")!;
  const start=performance.now();
  exactButton(doc(),"Abrir canal B");
  await waitFor(()=>sprite()?.dataset.novaAnimation==="walk","WALK was not entered");
  const disabled=check().disabled;
  const elapsed=Math.round(performance.now()-start);
  if(doc().querySelector(".nova-relay")?.getAttribute("data-nova-travel")!=="TRAVELLING")throw Error("Invalid race test window: "+elapsed+" ms");
  check().click();
  if(!disabled){
   await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Premature control enabled but activation did not commit");
   const after=JSON.stringify(await db.narrativeProgress.toArray());
   throw Error("G5 defect reproduced: enabled at "+elapsed+" ms of WALK; activation committed at "+Math.round(performance.now()-start)+" ms; persisted narrative changed="+(after!==before));
  }
  await delay(80);
  if(JSON.stringify(await db.narrativeProgress.toArray())!==before||doc().querySelector('[data-nova-selected="channel_b"]'))throw Error("Premature activation committed despite disabled control");
  await waitFor(()=>sprite()?.dataset.novaAnimation==="idle"&&!check().disabled,"Arrival did not unlock action");
  if(JSON.stringify(await db.narrativeProgress.toArray())!==before)throw Error("Arrival itself wrote progress");
  check().click();
  await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Activation after confirmed arrival failed");
 }));
 await test("DP03 Nova: actual sprite frames, walking ends, accepted action animates once",()=>withPlay(async(_,doc)=>{
  await startNova(doc);
  const sprite=()=>doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
  const mode=(m:string)=>sprite()?.dataset.novaAnimation===m;
  const frame=()=>Number(sprite()?.dataset.novaFrame);
  await waitFor(()=>sprite()?.dataset.novaReady==="true"&&mode("idle"),"Nova idle sprite not rendered");
  const ctx=sprite()!.getContext("2d")!, rgba=ctx.getImageData(0,0,192,154).data;
  if(!rgba.some((v,i)=>i%4===3&&v===255)||!rgba.some((v,i)=>i%4===3&&v===0))throw Error("No alpha sprite pixels");
  const before=frame();
  await waitFor(()=>frame()!==before,"Idle frame did not advance");
  await inspectNova(doc,"Abrir canal B","channel_b",false);
  await waitFor(()=>mode("walk")&&sprite()?.dataset.novaReady==="true","Walk sprite did not render");
  await waitFor(()=>mode("idle"),"Walk failed to stop at waypoint");
  await assertBody(doc,".nova-network","nova","idle","nova-runtime-v02/fallback.png");
  if(doc().querySelector("[data-nova-selected]"))throw Error("Walk activated device");
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>mode("idle"),"Return movement failed");
  click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Core did not persist");
  await waitFor(()=>mode("activate")&&sprite()?.dataset.novaReady==="true","Committed activation sprite did not render");
  await waitFor(()=>mode("idle"),"Activation did not return to idle");
  await delay(350);
  if(!mode("idle"))throw Error("Activation replayed on unchanged state");
  await inspectNova(doc,"Calibrar emisor","calibrate_emitter");
  click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Invalid emitter did not report failure");
  if(mode("activate")||doc().querySelector('[data-nova-selected="calibrate_emitter"]'))throw Error("Failed device animated as successful");
  click(doc(),/Reiniciar relé/);
  await waitFor(()=>!doc().querySelector("[data-nova-selected]"),"Reset did not persist");
  await waitFor(()=>mode("idle"),"Reset did not settle");
 }));
 async function mediaPreference(frame:HTMLIFrameElement,reduce:boolean){
  frame.setAttribute("data-test-motion-pref",reduce?"reduce":"no-preference");
  await waitFor(()=>!frame.hasAttribute("data-test-motion-pref"),"CDP media preference acknowledgement missing");
  const media=frame.contentWindow!.matchMedia("(prefers-reduced-motion: reduce)");
  await waitFor(()=>media.matches===reduce,"Reduced-motion media did not change");
  media.dispatchEvent(new frame.contentWindow!.Event("change"));
  await delay(30);
 }
 await test("DP03 Nova: actual reduced-motion preference preserves static fallback and saved flow",()=>withPlay(async(frame,doc)=>{
  try{
   await mediaPreference(frame,true);
   await startNova(doc);
   const sprite=()=>doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
   const fallback=()=>doc().querySelector<HTMLImageElement>('.nova-network [data-companion-body="nova"] img')!;
   await waitFor(()=>fallback()?.complete&&fallback()?.naturalWidth>0,"Reduced-motion fallback did not load");
   if(sprite()?.dataset.novaReady!=="false"||doc().defaultView!.getComputedStyle(fallback()).visibility!=="visible")throw Error("Reduced-motion fallback not visible");
   await inspectNova(doc,"Abrir canal B","channel_b");
   await waitFor(()=>sprite()?.dataset.novaAnimation==="idle","Reduced motion did not settle");
   const actor=doc().querySelector<HTMLElement>(".nova-scene-companion")!;
   if(doc().defaultView!.getComputedStyle(actor).transitionDuration!=="0s")throw Error("Reduced motion still translates");
   await activateNova(doc,"Estabilizar núcleo","stabilize_core");
   await activateNova(doc,"Abrir canal B","channel_b");
   await waitFor(()=>sprite()?.dataset.novaAnimation==="idle","Reduced motion blocked activation");
   if(sprite()?.dataset.novaReady!=="false"||doc().querySelectorAll('[data-nova-selected]').length!==2)throw Error("Motion setting changed learning flow");
   await captureScene(doc(),".nova-network","nova-reduced");
   await mediaPreference(frame,false);
   await waitFor(()=>sprite()?.dataset.novaReady==="true","Animation did not recover when preference changed");
  }finally{await mediaPreference(frame,false);}
 }));
 await test("DP03 Nova: failed atlas uses visible fallback and retries on next idle; rapid actions settle",()=>withPlay(async(frame,doc)=>{
  const w=frame.contentWindow as Window & typeof globalThis;
  const desc=Object.getOwnPropertyDescriptor(w.HTMLImageElement.prototype,"src")!;
  let failures=0;
  Object.defineProperty(w.HTMLImageElement.prototype,"src",{...desc,set:function(this:HTMLImageElement,value:string){
   if(value.endsWith("/idle-mobile.webp")&&failures++===0)desc.set!.call(this,"/assets/companions/nova-runtime-v02/not-present.webp");
   else desc.set!.call(this,value);
  }});
  try{
   await startNova(doc);
   const sprite=()=>doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
   const fallback=()=>doc().querySelector<HTMLImageElement>('.nova-network [data-companion-body="nova"] img')!;
   await waitFor(()=>failures>0&&fallback()?.complete&&fallback()?.naturalWidth>0,"Failure or fallback not exercised");
   await delay(350);
   if(sprite()?.dataset.novaReady!=="false"||doc().defaultView!.getComputedStyle(fallback()).visibility!=="visible")throw Error("Failed atlas hides fallback");
   await captureScene(doc(),".nova-network","nova-fallback");
   await inspectNova(doc,"Abrir canal B","channel_b",false);
   await inspectNova(doc,"Abrir canal A","channel_a",false);
   await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
   click(doc(),/Activar dispositivo/);
   await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Rapid action did not persist");
   await inspectNova(doc,"Abrir canal B","channel_b");
   await waitFor(()=>sprite()?.dataset.novaAnimation==="idle"&&sprite()?.dataset.novaReady==="true","Old animation timer interfered or failed asset not retried");
   if(failures<2||doc().querySelectorAll('[data-nova-selected]').length!==1)throw Error("Recovery or rapid-action isolation failed");
   await activateNova(doc,"Abrir canal B","channel_b");
   click(doc(),/Reiniciar relé/);
   await waitFor(()=>sprite()?.dataset.novaAnimation==="idle"&&!doc().querySelector('[data-nova-selected]'),"Reset left stale activation");
  }finally{Object.defineProperty(w.HTMLImageElement.prototype,"src",desc);}
 }));
 await test("DP01 Nova: inspecting moves companion without activation, valid prefixes light only verified links, both orders accepted",()=>withPlay(async(_,doc)=>{
  await startNova(doc);
  await assertBody(doc,".nova-network","nova","idle","nova-runtime-v02/fallback.png");
  await inspectNova(doc,"Abrir canal B","channel_b",false);
  await assertBody(doc,".nova-network","nova","approach","nova-runtime-v02/fallback.png");
  await assertNovaClear(doc);
  if(doc().querySelector('[data-nova-selected]')||doc().querySelector("[data-relay-wire]"))throw Error("Inspection activated a device or exposed the graph");
  const machineArt=[...doc().querySelectorAll<HTMLImageElement>('[data-machine] img')];
  if(!doc().querySelector('[data-nova-world][data-n2-art="true"]')||machineArt.length!==4||!machineArt.every(i=>i.complete&&i.naturalWidth>0&&i.src.includes("/dp06-nova-n2-v01/")))throw Error("Missing scene and physical device objects");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  if(doc().querySelector("[data-relay-wire]"))throw Error("Core falsely connected or disclosed inactive channels");
  await activateNova(doc,"Abrir canal B","channel_b");
  if(doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1)throw Error("Exactly one channel should receive energy");
  await assertBody(doc,".nova-network","nova","interacting","nova-runtime-v02/fallback.png");
  await assertNovaClear(doc);
  await captureScene(doc(),".nova-network","nova-partial");
  await activateNova(doc,"Abrir canal A","channel_a");
  if(doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==2)throw Error("Both channels should receive energy but emitter is still off");
  await activateNova(doc,"Calibrar emisor","calibrate_emitter");
  await waitFor(()=>doc().querySelector('[data-relay-outcome="SATISFIED"]'),"Valid B-A order rejected");
  if(doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==4||!doc().querySelector('[data-relay-powered="true"]'))throw Error("Validated full flow absent");
  await assertBody(doc,".nova-network","nova","result","nova-runtime-v02/fallback.png");
  await assertNovaClear(doc);
  await captureScene(doc(),".nova-network","nova-restored");
  click(doc(),/Reiniciar relé/);
  await waitFor(()=>!doc().querySelector('[data-nova-selected]'),"Reset retained activations");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await activateNova(doc,"Abrir canal A","channel_a");
  await activateNova(doc,"Abrir canal B","channel_b");
  await activateNova(doc,"Calibrar emisor","calibrate_emitter");
  await waitFor(()=>doc().querySelector('[data-relay-outcome="SATISFIED"]'),"Valid A-B order rejected");
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.competencyProgress.count())throw Error("Story granted unapproved learning or evolution");
 }));
 await test("DP01 Nova: blocked emitter explains missing prerequisites, corrects without resetting working devices",()=>withPlay(async(_,doc)=>{
  await startNova(doc);
  await inspectNova(doc,"Calibrar emisor","calibrate_emitter");
  click(doc(),/Activar dispositivo/);
  const result=await waitFor(()=>doc().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Premature emitter did not report failure");
  await assertBody(doc,".nova-network","nova","blocked","nova-runtime-v02/fallback.png");
  await assertNovaClear(doc);
  if(!result.textContent?.includes("entrada necesaria")||result.textContent?.includes("Abrir canal A")||result.textContent?.includes("Abrir canal B"))throw Error("Hidden dependency feedback inaccurate or reveals answer");
  if(doc().querySelector("[data-relay-wire]"))throw Error("Invalid attempt disclosed unconfirmed connections");
  if(doc().querySelector('[data-nova-selected]')||doc().querySelector('[data-relay-wire][data-powered="true"]'))throw Error("Invalid emitter activated");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await activateNova(doc,"Abrir canal A","channel_a");
  await inspectNova(doc,"Calibrar emisor","calibrate_emitter");click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Emitter incorrectly accepted one channel");
  if(doc().querySelectorAll('[data-nova-selected]').length!==2||doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1)throw Error("Error discarded verified work or energized emitter");
  click(doc(),/Pista de Nova/);
  await waitFor(()=>doc().querySelector('[data-tech-scan="true"]'),"Optional hint missing");
  if(!(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))?.everRevealedA2)throw Error("N2 hint visible without saved A2");
  if(doc().querySelectorAll("[data-relay-wire]").length!==4)throw Error("Explicit N2 hint did not disclose graph");
  await activateNova(doc,"Abrir canal B","channel_b");
  await activateNova(doc,"Calibrar emisor","calibrate_emitter");
  await waitFor(()=>doc().querySelector('[data-relay-outcome="SATISFIED"]'),"Correction did not recover");
  click(doc(),/Deshacer/);
  await waitFor(()=>!doc().querySelector('[data-nova-selected="calibrate_emitter"]'),"Undo did not remove emitter");
  if(doc().querySelector('[data-relay-powered="true"]')||doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==2)throw Error("Undo retained stale flow");
  if(await db.evidenceRecords.count()||await db.characterProgress.count())throw Error("Guidance awarded mastery");
 }));
 await test("UX Nova mobile: at 390 and 320 CSS px all four actions are visible, large enough and check close to board",()=>withPlay(async(frame,doc)=>{
  await startNova(doc);
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  for(const width of [390,320]){
   frame.width=String(width);frame.height="760";
   await delay(120);
   const d=doc();
   const relay=d.querySelector<HTMLElement>(".nova-relay");
   const board=d.querySelector<HTMLElement>(".nova-network");
   const check=[...d.querySelectorAll<HTMLButtonElement>("button")].find(b=>/Activar dispositivo/.test(b.textContent??""));
   if(!relay||!board||!check)throw Error("Compact mobile controls absent");
   const modules=[...board.querySelectorAll<HTMLButtonElement>("button[data-nova-module]")];
   if(modules.length!==4)throw Error("Need four direct touch targets");
   const rect=relay.getBoundingClientRect(), br=board.getBoundingClientRect(), cr=check.getBoundingClientRect();
   if(cr.bottom-rect.top>560)throw Error("Mobile check too far below board at "+width+": "+Math.round(cr.bottom-rect.top));
   if(br.top-rect.top>150)throw Error("Long instruction before board at "+width+": "+Math.round(br.top-rect.top)+"; relay width "+Math.round(rect.width)+"; viewport "+d.documentElement.clientWidth+"; intro "+Math.round(relay.querySelector(".nova-intro")!.getBoundingClientRect().height));
   if(d.documentElement.scrollWidth>d.documentElement.clientWidth+1)throw Error("Mobile page horizontally overflows");
   for(const module of modules){
    const r=module.getBoundingClientRect();
    if(r.width<44||r.height<44||r.left<0||r.right>width+1)throw Error("Module touch target too small or clipped");
   }
   for(const module of modules){
    const id=module.getAttribute("data-nova-module")!;
    await inspectNova(doc,module.getAttribute("aria-label")!,id);
    await assertNovaClear(doc);
    await assertBody(doc,".nova-network","nova","idle","nova-runtime-v02/fallback.png");
   }
   if(width===390)await captureScene(doc(),".nova-relay","nova-mobile");
  }
 }));
 const novaId="adv.nova.ciudadela_relay";
 const novaSaved=()=>db.narrativeProgress.get(["slot_1",novaId]);
 async function returnNova(doc:()=>Document){
  await waitFor(()=>button(doc(),/^Mapa$/),"Navigation must become available after saving");
  click(doc(),/^Mapa$/);
  await openWorldAdventure(doc,"nova");
 }
 await test("DP01 Nova journey: resume verified partial flow, transfer, close and retain Max independently",()=>withPlay(async(frame,doc)=>{
  await startNova(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await activateNova(doc,"Abrir canal B","channel_b");
  await returnNova(doc);
  await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Partial flow lost after returning");
  frame.contentWindow!.location.reload();
  await resumeWorld(doc);
  await openWorldAdventure(doc,"max");await waitNode(doc,"N1");
  const maxBefore=await db.narrativeProgress.get(["slot_1","adv.max.symmetry_core"]);
  const learningBefore=JSON.stringify([await db.evidenceRecords.toArray(),await db.characterProgress.toArray(),await db.competencyProgress.toArray(),await db.pendingPresentations.toArray()]);
  await returnNova(doc);
  await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Reload lost validated prefix");
  if(doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1)throw Error("Restored flow inaccurate");
  await activateNova(doc,"Abrir canal A","channel_a");
  await activateNova(doc,"Calibrar emisor","calibrate_emitter");
  await waitFor(()=>button(doc(),/Explorar otra red/),"Transfer unavailable");
  click(doc(),/Explorar otra red/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N3"] [data-nova-module="source"]'),"Different network missing");
  if(doc().querySelector('[data-nova-module="channel_a"]'))throw Error("Transfer reused first graph");
  await inspectNova(doc,"Activar terminal","terminal");click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Transfer premature terminal accepted");
  if(doc().querySelector('[data-tech-scan]')||doc().querySelector('[data-relay-wire][data-powered="true"]'))throw Error("Transfer revealed or powered before help");
  await activateNova(doc,"Preparar fuente","source");
  await activateNova(doc,"Ajustar filtro","filter");
  await activateNova(doc,"Verificar sensor","sensor");
  await activateNova(doc,"Activar terminal","terminal");
  await waitFor(()=>button(doc(),/Volver a la Ciudadela/),"Closure unavailable");
  await assertBody(doc,".nova-network","nova","result","nova-runtime-v02/fallback.png");
  await assertNovaClear(doc);
  for(const width of [390,320]){
   frame.width=String(width);await delay(120);
   for(const module of doc().querySelectorAll<HTMLButtonElement>("[data-nova-module]")){
    await inspectNova(doc,module.getAttribute("aria-label")!,module.getAttribute("data-nova-module")!);
    await assertNovaClear(doc);
   }
  }
  frame.width="1024";await delay(120);
  await captureScene(doc(),".nova-network","nova-transfer");
  click(doc(),/Volver a la Ciudadela/);
  await waitFor(()=>button(doc(),/Finalizar aventura de Nova/),"Closure not entered");
  click(doc(),/Finalizar aventura de Nova/);
  await waitFor(()=>doc().querySelector('[data-nova-completed="true"]'),"Completion missing");
  await assertBody(doc,".nova-closure","nova","result","nova-explorer.png");
  await captureScene(doc(),".nova-closure","nova-closure");
  if((await novaSaved())?.status!=="COMPLETED")throw Error("Closure shown before persistence");
  if(JSON.stringify(await db.narrativeProgress.get(["slot_1","adv.max.symmetry_core"]))!==JSON.stringify(maxBefore))throw Error("Nova modified Max");
  if(JSON.stringify([await db.evidenceRecords.toArray(),await db.characterProgress.toArray(),await db.competencyProgress.toArray(),await db.pendingPresentations.toArray()])!==learningBefore)throw Error("Nova wrote mastery/evolution");
  await waitFor(()=>button(doc(),/^Mapa$/),"World unavailable after completion");
  click(doc(),/^Mapa$/);
  await worldStatus(doc,"nova","COMPLETADA");
  await worldStatus(doc,"max","EN_CURSO");
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>doc().querySelector('[data-nova-completed="true"]'),"Completed story not resumed");
  await openSettings(doc);click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Cometa/i),"Other slot missing");
  click(doc(),/Nueva travesía.*Cometa/i);
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>doc().querySelector('[data-nova-node="N1"]'),"Other slot inherited story");
  if((await novaSaved())?.status!=="COMPLETED")throw Error("Other slot changed original");
 }));
 await test("DP01 Nova journey: failed activation write stays dark; A2 survives reset and reentry",()=>withPlay(async(frame,doc)=>{
  await startNova(doc);
  if((await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))?.everRevealedA2||doc().querySelector("[data-relay-wire]"))throw Error("Fresh N2 exposed guide or wrote A2 automatically");
  click(doc(),/Pista de Nova/);
  await waitFor(()=>doc().querySelector('[data-tech-scan="true"]'),"N2 guide unavailable");
  if(!(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))?.everRevealedA2)throw Error("Guide shown before recording A2");
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  const hook=()=>{throw Error("synthetic write failure")};
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)');
  frameDb.narrativeProgress.hook("updating",hook);
  try{
   click(doc(),/Activar dispositivo/);
   await waitFor(()=>doc().querySelector('[data-nova-save-error]'),"Failed write not reported");
   if(doc().querySelector('[data-nova-selected]'))throw Error("Displayed uncommitted activation");
  }finally{frameDb.narrativeProgress.hook("updating").unsubscribe(hook);}
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  click(doc(),/Reiniciar relé/);
  await waitFor(()=>!doc().querySelector('[data-nova-selected]'),"Reset not saved");
  await returnNova(doc);
  await waitFor(()=>doc().querySelector('[data-nova-node="N2"]'),"Reset reentry missing");
  if(!(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))?.everRevealedA2)throw Error("Reset erased A2");
 }));
 async function story(frame:HTMLIFrameElement,doc:()=>Document,guided:boolean){
  await startLegacyMax(doc);
  await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);
  await waitNode(doc,"N2");
  if(guided)await help(doc,"var.max.diagnosis_1");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  await inspectMaxSeal(doc,"B");exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitNode(doc,"N3");
  if(guided)await help(doc,"var.max.construction_1");
  await place(doc,"Cristal","izquierda",6,1);
  await place(doc,"Filamento","arriba",5,2);
  await place(doc,"Anclaje","abajo",6,3);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitFor(()=>doc().querySelector('[data-story-variant="var.max.construction_2"]'),"Second board missing");
  if(!guided){
   frame.contentWindow!.location.reload();
   await startLegacyMax(doc,true);
   await waitFor(()=>doc().querySelector('[data-story-variant="var.max.construction_2"]'),"Lost second board");
  }
  if(guided)await help(doc,"var.max.construction_2");
  await place(doc,"Cristal","abajo",1,5);
  await place(doc,"Filamento","derecha",3,4);
  await place(doc,"Anclaje","izquierda",4,5);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitNode(doc,"N4");
  if(guided)await help(doc,"var.max.repair_3");
  const world=doc().querySelector('[data-max-world="repair"]');
  if(!world?.querySelector('[data-max-world-position] img')||!world.querySelector('svg[data-piece-kind="CORRUPTED_SHARD"]'))throw Error("N4 has no world objects or integrated companion");
  const maxBody=await assertBody(doc,'[data-max-world="repair"]',"max","idle","max-explorer.png");
  if(overlaps(maxBody.getBoundingClientRect(),world.querySelector(".story-grid")!.getBoundingClientRect()))throw Error("Max covers the puzzle");
  if(!guided){
   for(const width of [390,320]){
    frame.width=String(width);await delay(120);
    const grid=world.querySelector<HTMLElement>(".story-grid")!;
    const scroller=world.querySelector<HTMLElement>(".core-world-grid-scroll")!;
    const touch=world.querySelector<HTMLElement>("button.story-cell")!;
    const rotate=doc().querySelector<HTMLElement>('button[aria-label="Girar pieza 90 grados"]')!;
    if(touch.getBoundingClientRect().width<43.5||rotate.getBoundingClientRect().height<43.5)throw Error("Max touch targets too small at "+width);
    if(grid.scrollWidth>scroller.clientWidth+1&&getComputedStyle(scroller).overflowX==="visible")throw Error("No internal grid scroll");
    if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("Page overflow at "+width);
    if(overlaps(maxBody.getBoundingClientRect(),grid.getBoundingClientRect()))throw Error("Max covers mobile puzzle");
    if(overlaps(maxBody.getBoundingClientRect(),world.querySelector(".core-world-location")!.getBoundingClientRect()))throw Error("Location label covers Max");
    const path=world.querySelector<HTMLElement>(".core-world-path")!;
    const before=maxBody.getBoundingClientRect();
    scroller.scrollLeft=scroller.scrollWidth;await delay(60);
    const after=maxBody.getBoundingClientRect();
    const bounds=path.getBoundingClientRect();
    if(Math.abs(before.left-after.left)>1||after.left<bounds.left||after.right>bounds.right)throw Error("Max moves with grid scroll or is clipped at "+width+": "+[before.left,after.left,after.right,bounds.left,bounds.right].join(","));
    scroller.scrollLeft=0;await delay(60);
    if(width===390)await captureScene(doc(),'[data-max-world="repair"]',"max-mobile");
   }
   frame.width="1024";await delay(120);
   await captureScene(doc(),'[data-max-world="repair"]',"max-repair");
  }
  const cell=(x:number,y:number)=>doc().querySelector('button[aria-label="Casilla '+x+','+y+'"]');
  if(doc().querySelector('button[aria-label^="Orientación "]'))throw Error("Legacy orientation bank still in N4");
  const broken=cell(5,2);
  exactButton(doc(),"Casilla 5,2");await delay(60);
  if(!world.querySelector('svg[data-piece-kind="CORRUPTED_SHARD"]')||broken?.getAttribute("aria-pressed")!=="true")throw Error("Inspecting deleted discordant piece");
  await assertBody(doc,'[data-max-world="repair"]',"max","approach","max-explorer.png");
  click(doc(),/^Retirar pieza$/);await delay(60);
  if(world.querySelector('svg[data-piece-kind="CORRUPTED_SHARD"]')||broken?.getAttribute("aria-description")!=="Casilla libre")throw Error("Explicit removal did not remove discordant crystal");
  await assertBody(doc,'[data-max-world="repair"]',"max","interacting","max-explorer.png");
  click(doc(),/Deshacer pieza/);
  await waitFor(()=>world.querySelector('svg[data-piece-kind="CORRUPTED_SHARD"]'),"Undo did not restore discordant crystal");
  exactButton(doc(),"Casilla 5,2");await delay(60);
  click(doc(),/^Retirar pieza$/);await delay(60);
  await place(doc,"Filamento","derecha",5,2);
  exactButton(doc(),"Casilla 5,2");await delay(60);
  exactButton(doc(),"Girar pieza 90 grados");await delay(60);
  if(!cell(5,2)?.getAttribute("aria-description")?.includes("abajo"))throw Error("Placed piece did not rotate");
  click(doc(),/Deshacer pieza/);await delay(60);
  if(!cell(5,2)?.getAttribute("aria-description")?.includes("derecha"))throw Error("Undo did not restore orientation");
  exactButton(doc(),"Casilla 5,2");await delay(60);
  click(doc(),/^Mover pieza$/);await delay(60);
  click(doc(),/Cancelar selección/);await delay(60);
  if(!cell(5,2)?.getAttribute("aria-description")?.includes("derecha"))throw Error("Cancel moved piece");
  exactButton(doc(),"Casilla 5,2");await delay(60);
  click(doc(),/^Mover pieza$/);await delay(60);
  const target=Array.from(world.querySelectorAll('button[aria-label^="Casilla "]')).find(b=>b.getAttribute("aria-description")==="Casilla libre"&&b.getAttribute("aria-label")!=="Casilla 4,1");
  if(!target)throw Error("No free target");
  exactButton(doc(),target.getAttribute("aria-label")!);await delay(60);
  if(cell(5,2)?.getAttribute("aria-description")!=="Casilla libre"||!target.getAttribute("aria-description")?.includes("derecha"))throw Error("Move lost orientation or copied piece");
  click(doc(),/Deshacer pieza/);await delay(60);
  if(!cell(5,2)?.getAttribute("aria-description")?.includes("derecha"))throw Error("Undo did not restore position");
  if(await db.evidenceRecords.count()!==3)throw Error("Draft manipulation granted evidence");
  await place(doc,"Anclaje","izquierda",4,1);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitNode(doc,"N5");
  if(!doc().querySelector('[data-max-world-restored="true"]'))throw Error("No visible restored world after verified turn");
  await assertBody(doc,'[data-max-world-restored="true"]',"max","result","max-explorer.png");
  if(!guided)await captureScene(doc(),'[data-max-world-restored="true"]',"max-restored");
  if(doc().querySelector("video"))throw Error("Closing video loaded without request");
  if(guided){
   click(doc(),/Ver escena ilustrada/);
   const closing=await waitFor(()=>doc().querySelector("video"),"Closing video missing");
   await waitFor(()=>closing.readyState>=1,"Closing metadata unavailable");
   if(closing.duration<3||closing.duration>5)throw Error("Wrong closing duration");
   if((await db.narrativeProgress.get(["slot_1","adv.max.symmetry_core"]))?.status!=="IN_PROGRESS")throw Error("Media closed story");
   if(await db.evidenceRecords.count()!==4)throw Error("Media granted credit");
  }
  await openCollection(doc);
  assertCollection(doc(),guided?1:2,false,!guided);
  click(doc(),/Continuar aventura de Max/);await launchFromTerritory(doc);
  await waitNode(doc,"N5");
  click(doc(),/Finalizar aventura/);
  await waitFor(()=>doc().querySelector('[data-story-completed="true"]'),"Closure missing");
  const saved=await db.narrativeProgress.get(["slot_1","adv.max.symmetry_core"]);
  if(saved?.status!=="COMPLETED")throw Error("Closure not persisted");
  const max=await db.characterProgress.get(["slot_1","char.max"]);
  if(max?.currentFormTier!==(guided?1:2))throw Error("Wrong form");
  await assertBody(doc,'[data-max-world-restored="true"]',"max","result",guided?"max-explorer.png":"max-apprentice.png");
  if(!guided)await captureScene(doc(),'[data-max-world-restored="true"]',"max-apprentice");
  const evidence=await db.evidenceRecords.toArray();
  if(evidence.length!==4)throw Error("Wrong evidence count: "+evidence.length);
  if(guided&&evidence.some(e=>e.evidenceRole!=="PRACTICE"))throw Error("Guided credited as mastery");
  if(!guided){
   await waitFor(()=>button(doc(),/^Mapa$/),"World unavailable before pending presentation");
   click(doc(),/^Mapa$/);
   await worldStatus(doc,"max","COMPLETADA");
   await waitFor(()=>doc().querySelector('[data-world-pin="max"] img[src$="max-explorer.png"]'),"Map spoiled unpresented evolution");
   doc().querySelector<HTMLButtonElement>('[data-world-alternative="max"]')!.click();
   await waitFor(()=>button(doc(),/Retomar presentación de Max/),"Pending presentation CTA missing");
   await openCollection(doc);
   assertCollection(doc(),2,true,true);
   const beforePresentation=await db.pendingPresentations.toArray();
   if(beforePresentation.length!==1||beforePresentation[0]!.status!=="PENDING")throw Error("Collection prematurely acknowledged evolution");
   frame.contentWindow!.location.reload();
   await resumeWorld(doc);
   await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
   await openCollection(doc);
   assertCollection(doc(),2,true,true);
   click(doc(),/Continuar aventura de Max/);await launchFromTerritory(doc);
   await waitNode(doc,"N5");
   await waitFor(()=>button(doc(),/Continuar con Max Aprendiz/),"Missing evolution presentation");
   click(doc(),/Continuar con Max Aprendiz/);
   await waitFor(()=>doc().body.textContent?.includes("Max · Aprendiz"),"New form not visible");
   const p=await db.pendingPresentations.toArray();
   if(p.length!==1||p[0]!.status!=="PRESENTED")throw Error("Evolution not acknowledged");
   await waitFor(()=>button(doc(),/^Mapa$/),"World unavailable after presentation");
   click(doc(),/^Mapa$/);
   await waitFor(()=>doc().querySelector('[data-world-pin="max"] img[src$="max-apprentice.png"]'),"Map did not reflect presented form");

  }
  await openCollection(doc);
  assertCollection(doc(),guided?1:2,true);
  await openExploration(doc);
  const explorer=doc().querySelector('[data-exploration-companion="Max"]');
  const expectedArt=guided?"/assets/companions/max-explorer.png":"/assets/companions/max-apprentice.png";
  if(!explorer?.querySelector('.exploration-avatar img[src="'+expectedArt+'"]'))throw Error("Exploration ignored saved form");
  const before=JSON.stringify(await db.characterProgress.toArray());
  await reach(doc,"Max","Mirador");
  click(doc(),/Usar Amuleto del Equilibrio/);
  await waitFor(()=>doc().querySelector('[data-amulet-active="true"]'),"Earned amulet did not activate");
  if(await db.evidenceRecords.count()!==4||JSON.stringify(await db.characterProgress.toArray())!==before)throw Error("Amulet granted learning");
  exactButton(doc(),"Elegir a Nova");await delay(60);
  if(doc().querySelector('[data-amulet-active="true"]'))throw Error("Amulet effect survived companion change");
  frame.contentWindow!.location.reload();
  await resumeWorld(doc);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openCollection(doc);
  assertCollection(doc(),guided?1:2,true);
  await openSettings(doc);click(doc(),/Cambiar partida/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Cometa/i),"Other slot missing");
  click(doc(),/Nueva travesía.*Cometa/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Other hub missing");
  await openCollection(doc);
  assertCollection(doc(),1,false);
  await openExploration(doc);
  await reach(doc,"Max","Mirador");
  if(button(doc(),/Usar Amuleto del Equilibrio/)||doc().querySelector('[data-amulet-active="true"]'))throw Error("Other slot inherited amulet");
  if((await db.evidenceRecords.count())!==4)throw Error("Collection modified evidence");
 }
 await test("DP02 separate adventures: warn before losing an unconfirmed Max draft; preserve saved story and Nova",()=>withPlay(async(_,doc)=>{
  await startLegacyMax(doc);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  await waitFor(()=>doc().querySelector('[data-max-draft="true"]'),"Draft not detected");
  await waitFor(()=>button(doc(),/^Mapa$/),"Navigation must become available after saving");
  click(doc(),/^Mapa$/);
  const dialog=await waitFor(()=>doc().querySelector<HTMLDialogElement>('dialog[role="alertdialog"]:modal'),"No modal draft departure warning");
  const background=button(doc(),/Cambiar el sello elegido/)!;
  background.focus();
  if(!dialog.contains(doc().activeElement))throw Error("Modal allows focus behind it");
  dialog.dispatchEvent(new (doc().defaultView as Window & typeof globalThis).Event("cancel",{cancelable:true}));
  await waitFor(()=>!doc().querySelector("dialog[open]"),"Escape cancellation did not dismiss modal");
  await waitFor(()=>doc().activeElement?.textContent?.trim()==="Mapa","Cancel did not restore trigger focus");
  if(!doc().querySelector('[data-story-node="N2"]')||!doc().querySelector('[data-max-chosen-seal="seal_a"]'))throw Error("Cancel discarded selection");
  await waitFor(()=>button(doc(),/^Mapa$/),"Navigation must become available after saving");
  click(doc(),/^Mapa$/);
  await waitFor(()=>button(doc(),/^Salir sin comprobar$/),"Confirmation missing");
  click(doc(),/^Salir sin comprobar$/);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Confirmed exit failed");
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova did not open independently");
  if(doc().querySelector("[data-story-node]"))throw Error("Both adventures active");
  click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N2"]'),"Nova did not progress");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>button(doc(),/^Mapa$/),"Navigation must become available after saving");
  click(doc(),/^Mapa$/);
  await openWorldAdventure(doc,"max");await waitNode(doc,"N2");
  await inspectMaxSeal(doc,"A");
  if(doc().querySelector('[data-max-chosen-seal]'))throw Error("Discarded draft unexpectedly restored");
  if(doc().querySelector("[data-nova-node]"))throw Error("Nova active inside Max mission");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  await inspectMaxSeal(doc,"B");exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);await waitNode(doc,"N3");
  await place(doc,"Cristal","izquierda",6,1);
  await openSettings(doc);click(doc(),/^Cambiar partida$/);
  await waitFor(()=>button(doc(),/^Salir sin comprobar$/),"No warning before slot change");
  click(doc(),/^Seguir con Max$/);await delay(60);
  if(!doc().querySelector('[data-max-draft="true"]'))throw Error("Slot cancellation lost draft");
  await openSettings(doc);click(doc(),/^Cambiar partida$/);
  await waitFor(()=>button(doc(),/^Salir sin comprobar$/),"No second slot warning");
  click(doc(),/^Salir sin comprobar$/);
  await waitFor(()=>button(doc(),/Continuar.*Espiral/i),"Slot selector missing");
  click(doc(),/Continuar.*Espiral/i);
  await openWorldAdventure(doc,"max");await waitNode(doc,"N3");
  if(doc().querySelector('[data-max-draft="true"]'))throw Error("Discarded N3 draft restored");
  if(await db.evidenceRecords.count()!==1)throw Error("Unsubmitted draft granted evidence");
  const nova=await db.narrativeProgress.get(["slot_1","adv.nova.ciudadela_relay"]);
  if(nova?.novaRelay?.activatedStepIds.join(",")!=="stabilize_core")throw Error("Max navigation altered Nova");
 }));
 await test("UX N1-N5: autonomous complete journey, reload at second construction and acknowledge evolution",()=>withPlay((frame,doc)=>story(frame,doc,false)));
 await test("UX N1-N5: guided complete journey keeps Max Explorer",()=>withPlay((frame,doc)=>story(frame,doc,true)));
 await test("G5 P07/P12/P13 UI: voluntary practice from collection and closure, real cap, reload and slot isolation",()=>withPlay(async(frame,doc)=>{
  const a=await import("../src/storage/max-story");
  const c=await a.loadMaxStoryContent(),slotId="slot_1",ts="2026-12-10T12:00:00Z";
  const {activateSlot}=await import("../src/storage/db");
  await activateSlot(slotId,"SPIRAL",ts);
  await seedLegacyMax(slotId,ts);await a.openMaxStory(c,slotId,ts);await a.advanceMaxIntro(c,slotId,ts);
  function response(id:string){
   const v=c.bundle.variants.find(v=>v.id===id)!;
   if(v.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("Fixture invalid");
   const m=v.mechanic;
   return m.subMode==="DIAGNOSTIC_MULTI_SEAL"?{mechanicType:"R1_AXIAL_SYMMETRY" as const,placedMutablePieces:[],selectedValidSealIds:m.diagnosticSeals.filter(o=>o.isSymmetricValid).map(o=>o.sealId),selectedDiscordantPiece:m.requiredDiscordantPiece!}:{mechanicType:"R1_AXIAL_SYMMETRY" as const,placedMutablePieces:c.bundle.solutions[id]!};
  }
  for(const [i,id] of [...c.bundle.storyRoute.N2,...c.bundle.storyRoute.N3,...c.bundle.storyRoute.N4].entries()){
   await a.recordStoryAssistance(c,{slotId,variantId:id,sessionId:"guided_fixture",level:"A2"});
   await a.submitStoryTurn(c,{slotId,variantId:id,sessionId:"guided_fixture",eventId:"guided_fixture_"+i,timestampIso:ts,playerResponse:response(id)});
  }
  await a.finishMaxStory(c,slotId,ts);
  const closed=JSON.stringify(await db.narrativeProgress.get([slotId,c.bundle.adventure.id]));
  frame.contentWindow!.localStorage.setItem("sylzei.play.lastSlot.v1",slotId);
  const reload=async()=>{const previous=doc();frame.contentWindow!.location.reload();await waitFor(()=>doc()&&doc()!==previous,"Reload did not replace document");await resumeWorld(doc);await worldStatus(doc,"max","COMPLETADA");};
  await reload();await openCollection(doc);
  await waitFor(()=>button(doc(),/^Seguir practicando con Max$/),"Collection practice entry missing");
  click(doc(),/^Seguir practicando con Max$/);
  await waitFor(()=>doc().querySelector("[data-max-practice]"),"No practice scene");
  const solve=async(id:string)=>{
   const choice=await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-practice-choice="'+id+'"]'),"Practice choice missing "+id);
   if(choice.disabled)throw Error("Practice choice disabled");
   choice.click();await waitFor(()=>doc().querySelector('[data-practice-variant="'+id+'"]'),"Practice board absent");
   const r=response(id);
   const v=c.bundle.variants.find(v=>v.id===id)!;
   if(v.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("Expected R1");
   if(r.selectedValidSealIds&&r.selectedDiscordantPiece){
    const valid=v.mechanic.diagnosticSeals.find(o=>o.sealId===r.selectedValidSealIds![0])!.label;
    const bad=v.mechanic.diagnosticSeals.find(o=>o.sealId===r.selectedDiscordantPiece!.sealId)!.label;
    exactButton(doc(),"Examinar sello "+valid.replace("Sello ",""));await delay(60);
    exactButton(doc(),"Seleccionar sello "+valid.replace("Sello ",""));await delay(60);
    exactButton(doc(),"Examinar sello "+bad.replace("Sello ",""));await delay(60);
    exactButton(doc(),bad+", pieza "+r.selectedDiscordantPiece.x+","+r.selectedDiscordantPiece.y);await delay(60);
   }else{
    if(v.mechanic.subMode==="RESONATOR_EQUILIBRIUM")for(const piece of v.mechanic.preplacedMutablePieces){
     exactButton(doc(),"Casilla "+piece.x+","+piece.y);await delay(60);click(doc(),/^Retirar pieza$/);await delay(60);
    }
    const kinds={CRYSTAL_CYAN:"Cristal",FILAMENT_GOLD:"Filamento",ANCHOR_NODE:"Anclaje",CORRUPTED_SHARD:"Cristal discordante"} as const;
    const directions={"0":"arriba","90":"derecha","180":"abajo","270":"izquierda"} as const;
    for(const piece of r.placedMutablePieces)await place(doc,kinds[piece.kind],directions[piece.orientationDeg],piece.x,piece.y);
   }
   click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
   await waitFor(()=>!doc().querySelector("[data-practice-variant]"),"Practice success did not return");
  };
  if(doc().querySelector('[data-practice-choice="var.max.diagnosis_1"]')?.getAttribute("data-practice-fresh")!=="false")throw Error("Old A2 presented as fresh");
  await captureScene(doc(),"[data-max-practice]","max-practice-choices");
  await solve("var.max.diagnosis_2");await solve("var.max.construction_3");
  await waitFor(()=>doc().querySelector("[data-practice-break]"),"Real practice cap did not offer pause");
  if(doc().querySelector("[data-practice-choice]")||doc().querySelector("[data-practice-used]")?.getAttribute("data-practice-used")!=="2")throw Error("Cap not applied");
  if(JSON.stringify(await db.narrativeProgress.get([slotId,c.bundle.adventure.id]))!==closed)throw Error("Practice changed completed story");
  await waitFor(()=>button(doc(),/^Volver al Nexo$/),"Practice return unavailable");
  click(doc(),/^Volver al Nexo$/);await worldStatus(doc,"max","COMPLETADA");
  await reload();await openWorldAdventure(doc,"max");await waitNode(doc,"N5");
  await waitFor(()=>button(doc(),/^Seguir practicando con Max$/),"Closure practice entry missing");
  click(doc(),/^Seguir practicando con Max$/);
  await waitFor(()=>doc().querySelector("[data-max-practice]"),"Closure practice scene missing");
  await solve("var.max.construction_4");await solve("var.max.repair_1");
  await waitFor(()=>doc().querySelector("[data-practice-evolution]"),"Practice evolution presentation missing");
  if((await db.characterProgress.get([slotId,"char.max"]))?.currentFormTier!==2)throw Error("Practice did not evolve Max");
  await captureScene(doc(),"[data-max-practice]","max-practice-evolution");
  await waitFor(()=>button(doc(),/^Volver al Nexo$/),"Pending return unavailable");
  click(doc(),/^Volver al Nexo$/);await worldStatus(doc,"max","COMPLETADA");
  await reload();await openWorldAdventure(doc,"max");await waitNode(doc,"N5");
  await waitFor(()=>button(doc(),/Continuar con Max Aprendiz/),"Pending evolution not resumed");
  click(doc(),/Continuar con Max Aprendiz/);
  await waitFor(()=>button(doc(),/^Seguir practicando con Max$/),"Practice unavailable after presentation");
  click(doc(),/^Seguir practicando con Max$/);
  await waitFor(()=>doc().querySelector("[data-max-practice]"),"Practice not restored after presentation");
  if(doc().querySelector('[data-practice-choice="var.max.diagnosis_2"]')?.getAttribute("data-practice-fresh")!=="false")throw Error("Reopen recycled credited group");
  const old=await db.competencyProgress.get([slotId,c.bundle.competency.id]);
  await solve("var.max.diagnosis_2");
  if((await db.competencyProgress.get([slotId,c.bundle.competency.id]))?.comprehensionChecksPassed!==old?.comprehensionChecksPassed)throw Error("New replay event repeated merit");
  await waitFor(()=>button(doc(),/^Volver al Nexo$/),"Return unavailable");
  click(doc(),/^Volver al Nexo$/);await worldStatus(doc,"max","COMPLETADA");
  await openSettings(doc);click(doc(),/^Cambiar partida$/);
  await waitFor(()=>button(doc(),/Nueva travesía.*Cometa/i),"Slot 2 missing");
  click(doc(),/Nueva travesía.*Cometa/i);await worldStatus(doc,"max","DISPONIBLE");
  await openCollection(doc);
  if(button(doc(),/^Seguir practicando con Max$/))throw Error("Other slot inherited completed practice");
  if(JSON.stringify(await db.narrativeProgress.get([slotId,c.bundle.adventure.id]))!==closed)throw Error("Slot switch modified closed story");
  if(await db.pendingPresentations.count()!==1)throw Error("Duplicate presentation");
 }));
 await test("UX Max control: move, protect fixed pieces, act on the board and preserve learning boundaries",()=>withPlay(async(_,doc)=>{
  await startLegacyMax(doc);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  await inspectMaxSeal(doc,"B");exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);await waitNode(doc,"N3");
  const pos=()=>doc().querySelector('[data-max-position]')?.getAttribute("data-max-position");
  await waitFor(()=>pos()==="0,0","Max cursor missing");
  const pad=doc().querySelector<HTMLDetailsElement>(".direct-popover")!;
  if(pad.open)throw Error("D-pad not folded by default");
  pad.querySelector("summary")!.click();
  const move=async(direction:string)=>{exactButton(doc(),"Mover a Max "+direction);await delay(60);};
  if(doc().querySelector('button[aria-label="Mover a Max izquierda"]:not(:disabled)'))throw Error("Max can leave board");
  await move("derecha");await move("abajo");
  if(pos()!=="1,1")throw Error("Max did not move to reference");
  if(doc().querySelector('button[aria-label="Colocar o retirar con Max"]:not(:disabled)'))throw Error("Max may edit a fixed piece");
  for(let i=0;i<5;i++)await move("derecha");
  if(pos()!=="6,1")throw Error("Max position incorrect");
  exactButton(doc(),"Pieza Cristal");await delay(60);
  for(let i=0;i<3;i++){exactButton(doc(),"Girar pieza 90 grados");await delay(60);}
  exactButton(doc(),"Colocar o retirar con Max");await delay(60);
  const cell=doc().querySelector('button[aria-label="Colocar o retirar pieza 6,1"]');
  if(!cell?.getAttribute("aria-description")?.includes("Cristal hacia izquierda"))throw Error("Max did not place piece");
  exactButton(doc(),"Colocar o retirar con Max");await delay(60);
  if(cell.getAttribute("aria-description")!=="Casilla libre")throw Error("Max did not remove piece");
  await place(doc,"Cristal","izquierda",6,1);
  await place(doc,"Filamento","arriba",5,2);
  if(pos()!=="5,2")throw Error("Tap did not move Max");
  await place(doc,"Anclaje","abajo",6,3);
  if(await db.evidenceRecords.count()!==1)throw Error("Movement awarded learning");
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitFor(()=>doc().querySelector('[data-story-variant="var.max.construction_2"]'),"Max action did not preserve actual solution");
  if(await db.evidenceRecords.count()!==2)throw Error("Actual turn not committed once");
  if(pos()!=="0,0")throw Error("New board inherited old position");
 }));
 await test("UX sound: optional challenge bed plays only on request, successful turn cues once, and exit stops audio",()=>withPlay(async(_,doc)=>{
  await startLegacyMax(doc);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  if(doc().querySelector("audio"))throw Error("Sound loaded without user request");
  await gestureClick(doc(),/Activar ambiente y efectos/);
  const bed=await waitFor(()=>doc().querySelector<HTMLAudioElement>('audio[data-sound="ambience"]'),"Missing ambience");
  await waitFor(()=>bed.currentTime>0.1&&!bed.paused,"Ambient playback did not start");
  if(!bed.loop||bed.volume>0.45)throw Error("Ambience should be quiet and looped");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  await inspectMaxSeal(doc,"B");
  const wrong=[...doc().querySelectorAll<HTMLButtonElement>(".seal-detail button.story-cell")].find(b=>b.getAttribute("aria-label")!=="Sello B, pieza 6,1")!;
  wrong.click();await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitFor(()=>[...doc().querySelectorAll('[role="status"]')].some(el=>el.textContent?.includes("Señala también")||el.textContent?.includes("Observa")),"Missing failed turn feedback");
  if(doc().querySelector<HTMLAudioElement>('audio[data-sound="success"]')?.currentTime)throw Error("Incorrect turn played success");
  exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);await waitNode(doc,"N3");
  const cue=await waitFor(()=>doc().querySelector<HTMLAudioElement>('audio[data-sound="success"]'),"Missing success sound");
  await waitFor(()=>cue.currentTime>0.1,"Success sound did not play");
  if(await db.evidenceRecords.count()!==2)throw Error("Wrong persisted turn count");
  click(doc(),/Silenciar ambiente y efectos/);await delay(100);
  if(!bed.paused||!cue.paused||doc().querySelector("audio"))throw Error("Mute failed");
  await gestureClick(doc(),/Activar ambiente y efectos/);
  const next=await waitFor(()=>doc().querySelector<HTMLAudioElement>('audio[data-sound="ambience"]'),"Cannot reenable sound");
  await waitFor(()=>next.currentTime>0.1&&!next.paused,"Sound did not resume");
  await waitFor(()=>button(doc(),/^Mapa$/),"Navigation must become available after saving");
  click(doc(),/^Mapa$/);await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  if(!next.paused||doc().querySelector("audio"))throw Error("Audio survived navigation");
 }));
 await test("UX sound: saved mute prevents challenge audio without blocking visual interaction",()=>withPlay(async(_,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);await openSettings(doc);await waitFor(()=>button(doc(),/Audio activado/i),"No mute setting");
  click(doc(),/Audio activado/i);await openSettings(doc);await waitFor(()=>button(doc(),/Audio silenciado/i),"Mute not saved");
  await seedLegacyMax();await openWorldAdventure(doc,"max");await waitNode(doc,"N1");click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  if(!doc().querySelector('[data-challenge-audio="muted"]'))throw Error("Saved mute not respected in challenge");
  if(button(doc(),/Activar ambiente y efectos/)||doc().querySelector("audio"))throw Error("Muted slot loaded audio");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);await inspectMaxSeal(doc,"B");exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);await waitNode(doc,"N3");
  if(await db.evidenceRecords.count()!==1||doc().querySelector("audio"))throw Error("Mute affected learning or played sound");
 }));
 await test("UX media: optional illustrated opening plays on demand with saved audio/subtitle preferences",()=>withPlay(async(frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Audio activado/i),"No audio preference");
  click(doc(),/Audio activado/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Audio silenciado/i),"Mute not saved");
  await openWorldAdventure(doc,"max");
  await waitNode(doc,"N1");
  if(doc().querySelector("video"))throw Error("Video loaded without request");
  const before=await db.evidenceRecords.count();
  click(doc(),/Ver escena ilustrada/);
  const el=await waitFor(()=>doc().querySelector("video"),"Opening video missing");
  await waitFor(()=>el.readyState>=1,"Opening metadata not loaded");
  if(!el.muted||!el.controls||!el.playsInline)throw Error("Media preferences or controls missing");
  if(el.duration<6||el.duration>9)throw Error("Wrong opening duration "+el.duration);
  const track=el.querySelector("track");
  if(!track||!track.default||track.srclang!=="es")throw Error("Missing captions");
  const vtt=await (await frame.contentWindow!.fetch(track.src)).text();
  if(!vtt.startsWith("WEBVTT")||!vtt.includes("Parece que le falta algo"))throw Error("Invalid caption resource");
  await el.play();await waitFor(()=>el.currentTime>0.1,"No actual playback");
  if(await db.evidenceRecords.count()!==before)throw Error("Media awarded learning");
  click(doc(),/Activar Visión de Patrones/);
  await waitNode(doc,"N2");
  if(doc().querySelector("video"))throw Error("Video remains in next node");
 }));
 await test("UX media: captions disabled and media failure never blocks the story",()=>withPlay(async(frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Subtítulos activados/i),"No subtitle preference");
  click(doc(),/Subtítulos activados/i);
  await openSettings(doc);await waitFor(()=>button(doc(),/Subtítulos desactivados/i),"Preference not saved");
  await openWorldAdventure(doc,"max");await waitNode(doc,"N1");
  click(doc(),/Ver escena ilustrada/);
  const el=await waitFor(()=>doc().querySelector("video"),"Video missing");
  if(el.querySelector("track"))throw Error("Disabled captions still loaded");
  el.dispatchEvent(new (frame.contentWindow as Window & typeof globalThis).Event("error"));
  await waitFor(()=>doc().body.textContent?.includes("La escena no se ha podido reproducir"),"Missing fallback");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  if(await db.evidenceRecords.count())throw Error("Fallback granted evidence");
 }));
 await test("DP05 Max scene: inspect three physical seals, contextual diagnosis, visible controls and recoverable error",()=>withPlay(async(frame,doc)=>{
  await startLegacyMax(doc);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  const scene=()=>doc().querySelector<HTMLElement>("[data-max-seal-world]")!;
  const before=await db.evidenceRecords.count();
  const inspect=async(letter:string,gesture=false)=>{
   const target=scene().querySelector<HTMLButtonElement>('[aria-label="Examinar sello '+letter+'"]')!;
   if(gesture){
    target.setAttribute("data-test-user-gesture","");
    await waitFor(()=>!target.hasAttribute("data-test-user-gesture"),"Native seal pointer not delivered");
   }else target.click();
   await waitFor(()=>scene().querySelector('[data-seal-detail="seal_'+letter.toLowerCase()+'"]'),"Wrong inspected seal");
  };
  await inspectMaxSeal(doc,"A");
  const instruction=scene().querySelector(".seal-discovery h3 + p")?.textContent??"";
  if(!/elige/i.test(instruction)||!/espejo|reflejo/i.test(instruction))throw Error("Missing mirror selection instruction");
  if(scene().querySelectorAll("[data-examine-seal]").length!==3||scene().querySelectorAll("[data-seal-detail] .story-grid").length!==1)throw Error("Not one inspection panel");
  const mini=scene().querySelector('[data-examine-seal="seal_a"]')!;
  const miniCells=Array.from(mini.querySelectorAll("[data-seal-preview-cell]")).map(c=>c.getAttribute("data-seal-preview-cell")).sort();
  const actualCount=scene().querySelectorAll("[data-seal-detail] .story-grid svg[data-piece-kind]").length;
  if(miniCells.length!==actualCount||!miniCells.includes("0,1")||!miniCells.includes("7,1"))throw Error("Seal preview omits fixed or reflected pieces");

  for(const [w,h] of [[1280,720],[390,844]]){
   frame.width=String(w);frame.height=String(h);await delay(100);
   frame.contentWindow!.scrollTo(0,0);
   const confirm=button(doc(),/Elegir este sello/)!;
   const r=confirm.getBoundingClientRect();
   if(r.top<0||r.bottom>h||r.width<44||r.height<43.5)throw Error("Max contextual check outside viewport "+w+": "+Math.round(r.bottom));
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("Max seal world overflow "+w);
   for(const seal of scene().querySelectorAll<HTMLButtonElement>("[data-examine-seal]")){
    const r=seal.getBoundingClientRect();if(r.width<44||r.height<43.5)throw Error("Seal touch target too small");
   }
   await captureScene(doc(),"[data-max-seal-world]",w===1280?"seals-desktop":"seals-mobile");
  }
  click(doc(),/^Comparar sellos$/);
  const comparison=await waitFor(()=>scene().querySelector("[data-seal-comparison]"),"Comparison not opened");
  if(comparison.querySelectorAll("[data-compare-seal]").length!==3||comparison.querySelector("button")||comparison.textContent?.includes("Guía: correcto"))throw Error("Comparison changes answers or reveals solution");
  const count=comparison.querySelector('[data-compare-seal="seal_a"]')?.querySelectorAll('svg[data-piece-kind]').length;
  if(count!==actualCount||await db.evidenceRecords.count()!==before||doc().querySelector('[data-max-draft="true"]'))throw Error("Comparison geometry or draft changed");
  for(const w of [390,320]){
   frame.width=String(w);await delay(100);
   for(const board of comparison.querySelectorAll<HTMLElement>("[data-compare-seal]")){
    const wrap=board.querySelector<HTMLElement>(".story-grid-wrap")!,grid=board.querySelector<HTMLElement>(".story-grid")!;
    const cells=Array.from(grid.querySelectorAll<HTMLElement>(".story-cell"));
    if(cells.length!==scene().querySelectorAll(".seal-detail .story-cell").length||wrap.scrollWidth>wrap.clientWidth+1||grid.getBoundingClientRect().right>wrap.getBoundingClientRect().right+1)throw Error("Comparison clips complete geometry at "+w);
    const cell=cells[0].getBoundingClientRect();
    if(Math.abs(cell.width-cell.height)>1||cell.width<16)throw Error("Comparison distorted or unreadable at "+w);
    if(grid.querySelector("svg.story-axis")?.getAttribute("viewBox")!==scene().querySelector(".seal-detail svg.story-axis")?.getAttribute("viewBox"))throw Error("Comparison axis lost");
   }
  }
  frame.width="390";await delay(100);
  await captureScene(doc(),"[data-seal-comparison]","seals-comparison");
  click(doc(),/^Cerrar comparación$/);
  await waitFor(()=>!scene().querySelector("[data-seal-comparison]"),"Comparison not closed");
  await inspect("B",true);
  await waitFor(()=>scene().querySelector('[data-max-seal-position="seal_b"]'),"Max not near examined seal");
  if(doc().querySelector('[data-max-draft="true"]')||await db.evidenceRecords.count()!==before||scene().textContent?.includes("Guía: correcto"))throw Error("Inspection granted choice, evidence or guidance");
  if(scene().querySelector("button.story-cell")||!scene().querySelector(".seal-detail .story-grid svg[data-piece-kind]"))throw Error("First discovery is not read-only exact geometry");
  await inspect("A");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);
  await waitFor(()=>doc().body.textContent?.includes("Señala también la pieza desplazada"),"Incomplete diagnosis not explained");
  if(!doc().querySelector('[data-story-node="N2"]'))throw Error("Incomplete diagnosis advanced");
  await inspect("B");
  const piece=scene().querySelector<HTMLButtonElement>('[aria-label="Sello B, pieza 6,1"]')!;
  if(!piece?.querySelector("svg[data-piece-kind]")||piece.getBoundingClientRect().width<43.5)throw Error("Exact geometric detail missing or too small");
  exactButton(doc(),"Sello B, pieza 6,1");
  await waitFor(()=>scene().querySelector('[aria-label="Sello B, pieza 6,1"][aria-pressed="true"]'),"Piece choice not shown");
  if(!scene().querySelector(".seal-choice-summary")?.textContent?.includes("Sello elegido: Sello A"))throw Error("Inspecting B discarded choice A");
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);await waitNode(doc,"N3");
  await waitFor(()=>button(doc(),/^Mapa$/),"World unavailable");
  click(doc(),/^Mapa$/);await worldStatus(doc,"max","EN_CURSO");
  await openWorldAdventure(doc,"max");await waitNode(doc,"N3");
 }));
 await test("DP06 C1 Max: arrival, retarget, cancel, preserved draft and no travel credit",()=>withPlay(async(frame,doc)=>{
  await startLegacyMax(doc);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  const scene=()=>doc().querySelector<HTMLElement>("[data-max-seal-world]")!;
  const actor=()=>scene().querySelector<HTMLElement>("[data-max-seal-position]")!;
  const point=()=>[Number(actor().dataset.maxGroundX),Number(actor().dataset.maxGroundY)];
  const same=(a:number[],b:number[])=>Math.hypot(a[0]-b[0],a[1]-b[1])<2;
  const snapshot=async()=>JSON.stringify([await db.narrativeProgress.toArray(),await db.evidenceRecords.toArray(),await db.variantLedger.toArray()]);
  const before=await snapshot(),spawn=point();
  if(scene().dataset.maxTravel!=="IDLE"||scene().querySelector("[data-seal-detail]"))throw Error("No initial approach required");
  exactButton(doc(),"Examinar sello C");
  await waitFor(()=>scene().dataset.maxTravel==="TRAVELLING","No travel phase");
  if(scene().querySelector("[data-seal-detail]")||button(doc(),/Comprobar (equilibrio|los dos descubrimientos)/)||button(doc(),/Mostrar guía de Max/))throw Error("Premature examination, answer or help");
  await delay(120);
  const mid=point();
  if(same(mid,spawn))throw Error("Max did not move continuously");
  exactButton(doc(),"Examinar sello B");
  await delay(35);
  if(!same(mid,point())&&Math.hypot(mid[0]-point()[0],mid[1]-point()[1])>9)throw Error("Retarget jumped");
  await waitFor(()=>scene().querySelector('[data-seal-detail="seal_b"]'),"Retarget arrival B missing");
  if(actor().dataset.maxSealPosition!=="seal_b"||await snapshot()!==before)throw Error("Arrival changed learning or wrong seal");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");await delay(60);
  const atA=point();
  exactButton(doc(),"Examinar sello C");
  await waitFor(()=>scene().dataset.maxTravel==="TRAVELLING","Second travel missing");
  await delay(100);
  click(doc(),/Cancelar desplazamiento de Max/);
  await waitFor(()=>scene().querySelector('[data-seal-detail="seal_a"]'),"Cancel did not return to A");
  if(!same(atA,point())||!scene().querySelector('[data-max-chosen-seal="seal_a"]')||await snapshot()!==before)throw Error("Cancel lost draft, position or learning");
  for(const w of [1280,390,320]){
   frame.width=String(w);await delay(100);
   const r=actor().getBoundingClientRect(),path=scene().querySelector(".seal-world-path")!.getBoundingClientRect();
   if(r.left<path.left-1||r.right>path.right+1||doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("Travel projection clips at "+w);
  }
  try{
   await mediaPreference(frame,true);
   exactButton(doc(),"Examinar sello B");
   await waitFor(()=>scene().querySelector('[data-seal-detail="seal_b"]'),"Reduced motion arrival missing");
   if(scene().dataset.maxTravel!=="ARRIVED"||actor().dataset.maxSealPosition!=="seal_b")throw Error("Reduced motion does not confirm arrival");
  }finally{await mediaPreference(frame,false);}
  exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  if(await snapshot()!==before)throw Error("Draft was persisted before check");
  click(doc(),/Comprobar (equilibrio|los dos descubrimientos)/);await waitNode(doc,"N3");
  if(await db.evidenceRecords.count()!==1)throw Error("Expected one real learning event");
 }));
 await test("MAX-UX-C03 primary scene: independent responses, drag and keyboard, reload and replay across both entries",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await ensureMap(doc);
  click(doc(),/Mis aventuras/);
  await waitFor(()=>doc().querySelector('[data-adventure-card="max"]'),"Aventuras did not show Max");
  doc().querySelector<HTMLButtonElement>('[data-adventure-card="max"]')!.click();await launchFromTerritory(doc);
  await waitNode(doc,"N1");click(doc(),/Activar Visión de Patrones/);
  const get=(q:string)=>doc().querySelector<HTMLButtonElement>(q);
  const press=async(q:string)=>{const b=await waitFor(()=>{const e=get(q);return e&&!e.disabled?e:null;},"Control missing "+q);b.click();};
  const mode=(id:string)=>waitFor(()=>doc().querySelector('[data-max-c03-step="'+id+'"]'),"Wrong C03 mode "+id);
  const confirmed=(id:string)=>waitFor(()=>doc().querySelector('[data-c03-confirmed="'+id+'"]'),"C03 result not confirmed "+id);
  const read=()=>db.narrativeProgress.get(["slot_1","adv.max.symmetry_core"]);
  await mode("A");
  if(!doc().querySelector(".c03-brief p")?.textContent?.includes("espejo")||doc().querySelector("[data-max-seal-world], [data-c03-piece], [data-c03-cell]"))throw Error("First challenge is still the joint diagnosis or misses mirror instructions");
  await press('[data-c03-choice="2"]');await waitFor(()=>doc().querySelector('[role="status"]')?.textContent?.includes("Aún no coincide"),"Recognition error not recoverable");
  if((await read())?.maxC03?.steps.length!==0)throw Error("Wrong figure was written");
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)') as typeof db;
  const fail=()=>{throw Error("Synthetic C03 write failure");};
  frameDb.narrativeProgress.hook("updating",fail);
  try{
   await press('[data-c03-choice="1"]');await waitFor(()=>doc().querySelector('[role="alert"]')?.textContent?.includes("No se ha podido guardar"),"Failed C03 write not reported");
   if(doc().querySelector('[data-c03-confirmed]')||(await read())?.maxC03?.steps.length)throw Error("Success shown without durable progress");
  }finally{frameDb.narrativeProgress.hook("updating").unsubscribe(fail);}
  await press('[data-c03-choice="1"]');await confirmed("A");
  if((await read())?.maxC03?.steps.map(x=>x.step).join()!=="A")throw Error("A not saved separately");
  click(doc(),/^Siguiente$/);await mode("B");
  await press('[data-c03-piece="3:2"]');await waitFor(()=>doc().querySelector('[role="status"]')?.textContent?.includes("Aún no coincide"),"Wrong B choice not explained");
  click(doc(),/Mostrar guía de Max/);await waitFor(()=>doc().querySelector('[data-c03-guided="true"]'),"B guide not shown");
  if(!(await read())?.maxC03?.guided.includes("B"))throw Error("B solution shown before A2 write");
  frame.contentWindow!.location.reload();await resumeWorld(doc);await openWorldAdventure(doc,"max");await mode("B");
  if(!doc().querySelector('[data-c03-guided="true"]'))throw Error("Guide not restored");
  await press('[data-c03-piece="3:0"]');await confirmed("B");
  if((await read())?.maxC03?.steps.at(-1)?.role!=="PRACTICE")throw Error("Restored guidance not recorded as practice");
  click(doc(),/^Siguiente$/);await mode("C");
  const win=doc().defaultView as Window & typeof globalThis;
  const transfer=new win.DataTransfer();
  get('[data-c03-movable]')!.dispatchEvent(new win.DragEvent('dragstart',{bubbles:true,cancelable:true,dataTransfer:transfer}));
  get('[data-c03-cell="4:0"]')!.dispatchEvent(new win.DragEvent('drop',{bubbles:true,cancelable:true,dataTransfer:transfer}));
  await waitFor(()=>get('[data-c03-cell="4:0"][data-c03-movable]'),"Drag did not move the piece");
  click(doc(),/^Deshacer$/);await waitFor(()=>get('[data-c03-cell="3:0"][data-c03-movable]'),"Undo did not restore single piece");
  const activate=async(q:string)=>{const b=await waitFor(()=>get(q),"Keyboard target missing");b.focus();b.setAttribute("data-test-user-key","Enter");await waitFor(()=>!b.hasAttribute("data-test-user-key"),"Native keyboard not delivered");};
  await activate('[data-c03-movable]');await activate('[data-c03-cell="4:0"]');
  await waitFor(()=>get('[data-c03-cell="4:0"][data-c03-movable]'),"Keyboard alternative did not move the piece");
  click(doc(),/^Comprobar reflejo$/);await confirmed("C");const done=await read();
  if(done?.currentNodeId!=="N3"||done.maxC03?.steps.length!==3||done.visitedNodeIds.filter(id=>id==="N2").length!==1)throw Error("C and single milestone were not atomic");
  click(doc(),/^Continuar aventura$/);await waitNode(doc,"N3");
  await press('[data-nav="games"]');await press('[data-retos-card="max"]');await press('[data-c03-repeat="true"]');await mode("A");
  await press('[data-c03-choice="1"]');await confirmed("A");click(doc(),/^Siguiente$/);
  await mode("B");await press('[data-c03-piece="3:0"]');await confirmed("B");click(doc(),/^Siguiente$/);
  await mode("C");await press('[data-c03-movable]');await press('[data-c03-cell="4:0"]');click(doc(),/^Comprobar reflejo$/);await confirmed("C");
  click(doc(),/^Ver resultado$/);await waitFor(()=>doc().querySelector('[data-c03-replay-complete]'),"Practice result not shown");
  const replay=await read();
  if(replay?.maxC03?.replay?.length!==3||JSON.stringify(replay.maxC03.steps)!==JSON.stringify(done.maxC03?.steps)||replay.visitedNodeIds.filter(id=>id==="N2").length!==1||await db.evidenceRecords.count())throw Error("Replay changed or duplicated story or competency credit");
  click(doc(),/^Volver a Retos$/);await waitFor(()=>doc().querySelector('[data-ux3-screen="retos"]'),"Return to Retos lost");
 }));
 // INST-SYL-P0-02 / AC-01 to AC-03: real game routes; fixtures only prepare a prior save.
 async function prepareCanvas(doc:()=>Document){
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not opened");
  const {loadMaxStoryContent,openMaxStory,advanceMaxIntro,actMaxC03}=await import('../src/storage/max-story');
  const c=await loadMaxStoryContent(),at="2026-12-24T07:00:00Z",slot="slot_1";
  await openMaxStory(c,slot,at);await advanceMaxIntro(c,slot,at);
  for(const answer of [{step:"A",choice:0},{step:"B",point:{x:3,y:0}},{step:"C",point:{x:4,y:0}}] as const){
   if(!(await actMaxC03(c,{slotId:slot,timestampIso:at,replay:false,replayRound:0,action:{kind:"answer",answer,eventId:crypto.randomUUID()}})).accepted)throw Error("N3 fixture setup failed");
  }
  await openWorldAdventure(doc,"max");await waitNode(doc,"N3");
 }
 async function captureViewport(frame:HTMLIFrameElement,doc:()=>Document,name:string,width:number,height:number){
  frame.width=String(width);frame.height=String(height);await delay(120);
  doc().defaultView!.scrollTo(0,0);await captureScene(doc(),"html",name+"-"+width+"x"+height);
 }
 await test("P0-02 AC-01: direct piece placement, native click rotation and R, drag, removal and Undo",()=>withPlay(async(frame,doc)=>{
  await prepareCanvas(doc);
  const cell=()=>doc().querySelector<HTMLButtonElement>('[data-direct-cell="6,1"]');
  exactButton(doc(),"Pieza Cristal");
  if(!cell()){
   await place(doc,"Cristal","derecha",6,1);
   for(const [w,h] of [[1280,800],[1024,768],[768,1024],[390,844]])await captureViewport(frame,doc,"rotate",w!,h!);
   throw Error("No direct placement/rotation control");
  }
  await gestureClick(doc(),/^Colocar o retirar pieza 6,1$/);await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("arriba"),"Direct placement failed");
  await gestureClick(doc(),/^Colocar o retirar pieza 6,1$/);await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("derecha"),"Native click did not rotate 90 degrees");
  for(const [w,h] of [[1280,800],[1024,768],[768,1024],[390,844]])await captureViewport(frame,doc,"rotate",w!,h!);
  const key=async(k:string)=>{const b=cell()!;b.setAttribute("data-test-user-key",k);await waitFor(()=>!b.hasAttribute("data-test-user-key"),"Native key not delivered: "+k);};
  await key("r");await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("abajo"),"R did not rotate 90 degrees");
  cell()!.setAttribute("data-test-user-gesture","touch");
  await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("izquierda"),"Native touch did not rotate 90 degrees");
  await key("Delete");await waitFor(()=>cell()?.getAttribute("aria-description")==="Casilla libre","Delete did not remove");
  click(doc(),/Deshacer pieza/);await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("izquierda"),"Undo lost orientation");
  const win=doc().defaultView as Window & typeof globalThis,dt=new win.DataTransfer();
  const palette=doc().querySelector('[aria-label="Pieza Filamento"]')!;
  palette.dispatchEvent(new win.DragEvent("dragstart",{bubbles:true,cancelable:true,dataTransfer:dt}));
  const free=doc().querySelector('[data-direct-cell="5,2"]')!;
  free.dispatchEvent(new win.DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:dt}));
  await waitFor(()=>free.getAttribute("aria-description")?.startsWith("Filamento"),"Palette drag did not place");
  free.dispatchEvent(new win.MouseEvent("contextmenu",{bubbles:true,cancelable:true}));
  await waitFor(()=>free.getAttribute("aria-description")==="Casilla libre","Right click did not remove");
  if(await db.evidenceRecords.count()||await db.variantLedger.count())throw Error("Direct edits wrote learning records");
 }));
 await test("P0-02 AC-02: completed adventures reopen and replay with one durable merit and three isolated slots",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  const {activateSlot}=await import('../src/storage/db');
  const {loadMaxStoryContent,openMaxStory,advanceMaxIntro,actMaxC03}=await import('../src/storage/max-story');
  const {openNovaStory}=await import('../src/storage/nova-story');
  const c=await loadMaxStoryContent(),at="2026-12-24T07:00:00Z",slot="slot_1";
  await activateSlot("slot_2","COMET",at);await activateSlot("slot_3","LEAF",at);
  await openMaxStory(c,slot,at);await advanceMaxIntro(c,slot,at);
  for(const answer of [{step:"A",choice:0},{step:"B",point:{x:3,y:0}},{step:"C",point:{x:4,y:0}}] as const){
   const r=await actMaxC03(c,{slotId:slot,timestampIso:at,replay:false,replayRound:0,action:{kind:"answer",answer,eventId:crypto.randomUUID()}});
   if(!r.accepted)throw Error("Fixture did not earn C03 credit");
  }
  const saved=(await openMaxStory(c,slot,at)).narrative;
  await db.narrativeProgress.put({...saved,status:"COMPLETED",currentNodeId:"N5",visitedNodeIds:[...new Set([...(saved.visitedNodeIds??[]),"N3","N4"]) ]});
  const nova=(await openNovaStory(slot)).narrative;
  await db.narrativeProgress.put({...nova,status:"COMPLETED",currentNodeId:"N4",visitedNodeIds:["N1","N2","N3","N4"]});
  for(const other of ["slot_2","slot_3"] as const)await openNovaStory(other);
  const snapshot=async()=>JSON.stringify(await Promise.all([db.saveSlots.toArray(),db.narrativeProgress.toArray(),db.evidenceRecords.toArray(),db.variantLedger.toArray(),db.characterProgress.toArray(),db.competencyProgress.toArray(),db.pendingPresentations.toArray()]));
  const before=await snapshot();
  async function catalog(){await ensureMap(doc);click(doc(),/Mis aventuras/);await waitFor(()=>doc().querySelector('[data-adventure-card="max"]')?.textContent?.includes('Completada'),"Completed seal absent");}
  await catalog();
  for(const [w,h] of [[1280,800],[1024,768],[768,1024],[390,844]])await captureViewport(frame,doc,"completed",w!,h!);
  const replay=async(hero:string,ready:RegExp)=>{const b=doc().querySelector<HTMLButtonElement>('[data-adventure-replay="'+hero+'"]');if(!b||b.disabled)throw Error("Completed replay absent: "+hero);b.click();await waitFor(()=>{const panel=doc().querySelector('[data-adventure-practice="'+hero+'"]');return panel&&[...panel.querySelectorAll<HTMLButtonElement>("button")].some(button=>!button.disabled&&ready.test(button.textContent??""));},"Replay did not reopen "+hero);};
  await replay("max",/^Activar Visión de Patrones$/);click(doc(),/Activar Visión de Patrones/);
  const press=async(q:string)=>{const b=await waitFor(()=>doc().querySelector<HTMLButtonElement>(q),"Missing replay control "+q);b.click();};
  await press('[data-c03-choice="1"]');await waitFor(()=>button(doc(),/^Siguiente$/),"A replay failed");click(doc(),/^Siguiente$/);
  await press('[data-c03-piece="3:0"]');await waitFor(()=>button(doc(),/^Siguiente$/),"B replay failed");click(doc(),/^Siguiente$/);
  await press('[data-c03-movable]');await press('[data-c03-cell="4:0"]');
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)') as typeof db;
  const failReplay=()=>{throw Error("Synthetic practice checkpoint failure");};
  frameDb.replayCheckpoints.hook("updating",failReplay);
  try{
   click(doc(),/^Comprobar reflejo$/);await waitFor(()=>doc().querySelector('[role="alert"]')?.textContent?.includes("No se ha podido guardar la práctica"),"Failed replay write not reported");
   if(doc().querySelector('[data-practice-saved]')||(await db.replayCheckpoints.get([slot,c.bundle.adventure.id]))?.step!=="N2-B")throw Error("Replay celebrated before commit");
  }finally{frameDb.replayCheckpoints.hook("updating").unsubscribe(failReplay);}
  click(doc(),/^Comprobar reflejo$/);await waitFor(()=>doc().querySelector('[data-practice-saved]'),"C replay result not saved");
  if((await db.replayCheckpoints.get([slot,c.bundle.adventure.id]))?.step!=="N2-C"||await db.replayCheckpoints.count()!==1)throw Error("Replay checkpoint not atomic or unbounded");
  if(before!==await snapshot())throw Error("Max replay changed canonical narrative, credit, ledger, memory or other slot");
  await catalog();await replay("nova",/^Investigar la conexión$/);click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-module="stabilize_core"]'),"Nova replay did not reopen the network");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  if(before!==await snapshot()||await db.replayCheckpoints.count()!==2)throw Error("Nova replay changed canonical state or another slot");
  if((await db.narrativeProgress.get([slot,c.bundle.adventure.id]))?.visitedNodeIds?.filter(x=>x==="N2").length!==1)throw Error("C03 credit is not unique");
 }));
 await test("P0-02 AC-03: full game board, Max, palette and actions in desktop/iPad viewports; mobile unobscured",()=>withPlay(async(frame,doc)=>{
  await prepareCanvas(doc);
  const sizes=[[1280,800],[1280,720],[1024,768],[768,1024],[390,844],[320,844]];
  let failure:string|undefined;
  for(const [w,h] of sizes){
   await captureViewport(frame,doc,"canvas",w!,h!);
   const d=doc(),root=d.documentElement,box=(q:string)=>d.querySelector(q)?.getBoundingClientRect();
   const boundary=box('[data-ux3-nav]')?.top??root.clientHeight;
   const grid=box('.story-grid'),max=box('[data-direct-companion]');
   if(root.scrollWidth>root.clientWidth+1||!grid)failure??="Page overflows horizontally at "+w;
   if(w!>=768&&(root.scrollHeight>root.clientHeight+1||!grid||grid.bottom>boundary+1||!max||max.bottom>boundary+1))failure??="Board or Max cut / page scroll at "+w+"x"+h+" ("+[root.scrollHeight,root.clientHeight,grid?.bottom,max?.bottom,boundary].join(",")+")";
   for(const q of ['[aria-label="Pieza Cristal"]','.seal-confirm','[aria-label="Ayuda"]','.direct-undo']){
    const r=box(q);if(!r||r.width<43.5||r.height<43.5||r.bottom>boundary+1)failure??="Missing, small or obscured "+q+" at "+w+"x"+h;
   }
  }
  if(failure)throw Error(failure);
  frame.width="390";await delay(120);
  await gestureClick(doc(),/^Colocar o retirar pieza 6,1$/);
  await gestureClick(doc(),/^Colocar o retirar pieza 6,1$/);
  const navTop=doc().querySelector('[data-ux3-nav]')!.getBoundingClientRect().top;
  for(const control of doc().querySelectorAll('.core-context-tools>button,.core-context-tools>details>summary,.direct-utilities>details>summary')){
   const r=control.getBoundingClientRect();
   if(r.bottom>navTop||r.width<43.5||r.height<43.5)throw Error("Footer obscures contextual Max actions after rotation: "+r.bottom+" > "+navTop);
  }
  click(doc(),/Deshacer pieza/);await delay(60);click(doc(),/Deshacer pieza/);
  await waitFor(()=>doc().querySelector('[data-max-draft="false"]'),"Unwound draft should not block navigation");
  const on=await waitFor(()=>button(doc(),/^Silenciar sonido$/),"Visible sound control missing");on.click();
  await waitFor(()=>button(doc(),/^Activar sonido$/),"Mute did not change");
  if(!(await db.saveSlots.get("slot_1"))?.audioMuted)throw Error("Mute did not persist");
  frame.setAttribute("data-test-motion-pref","reduce");await waitFor(()=>!frame.hasAttribute("data-test-motion-pref"),"Reduced motion not delivered");
  const art=doc().querySelector('.direct-palette .core-piece-art g');
  if(!art||!/^0s(?:, 0s)*$/.test(doc().defaultView!.getComputedStyle(art).transitionDuration))throw Error("Piece animation ignores reduced motion");
  frame.setAttribute("data-test-motion-pref","no-preference");await waitFor(()=>!frame.hasAttribute("data-test-motion-pref"),"Motion reset not delivered");
  frame.width="1280";frame.height="720";
  const max=await db.narrativeProgress.get(["slot_1","adv.max.symmetry_core"]);
  await db.narrativeProgress.put({...max!,currentNodeId:"N4",visitedNodeIds:["N1","N2","N3"]});
  await openWorldAdventure(doc,"max");await waitNode(doc,"N4");
  await captureViewport(frame,doc,"repair",1280,720);
  if(doc().documentElement.scrollHeight>721)throw Error("Max repair scrolls at 720: "+doc().documentElement.scrollHeight);
  await openWorldAdventure(doc,"nova");await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova N1 missing");click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-module="stabilize_core"]'),"Nova board not opened");
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  for(const [w,h] of sizes){
   await captureViewport(frame,doc,"nova",w!,h!);
   const d=doc(),root=d.documentElement,nav=d.querySelector('[data-ux3-nav]')!.getBoundingClientRect(),board=d.querySelector('.nova-network')!.getBoundingClientRect();
   const check=d.querySelector('.nova-check')!.getBoundingClientRect(),undo=d.querySelector('.nova-actions .button')!.getBoundingClientRect();
   if(root.scrollWidth>root.clientWidth+1||board.bottom>nav.top+1||check.bottom>nav.top+1||undo.bottom>nav.top+1||w!>=768&&root.scrollHeight>h!+1)
    throw Error("Nova board or controls outside canvas at "+w+"x"+h+" ("+[root.scrollHeight,nav.top,board.bottom,check.bottom,undo.bottom].join(",")+")");
  }
 }));
 await test("MAX-UX-C01: three real seal permutations, explicit two-step draft and single R1 response",async()=>{
  const React=await import("react"),{createRoot}=await import("react-dom/client");
  const {MaxStoryBoard}=await import("../src/mechanics/MaxStoryBoard");
  const {loadMaxStoryContent}=await import("../src/storage/max-story");
  const {evaluateAxialSymmetryR1}=await import("@sylzei/core");
  const c=await loadMaxStoryContent();
  const validIds=new Set<string>();
  for(const id of ["var.max.diagnosis_1","var.max.diagnosis_2","var.max.diagnosis_3"]){
   const variant=c.bundle.variants.find(v=>v.id===id)!;
   if(variant.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("Not R1");
   const m=variant.mechanic,valid=m.diagnosticSeals.find(o=>o.isSymmetricValid)!,bad=m.requiredDiscordantPiece!;
   const badOption=m.diagnosticSeals.find(o=>o.sealId===bad.sealId)!;
   const responses:import("@sylzei/core").PlayerMechanicResponse[]=[];
   const host=document.createElement("div");document.body.append(host);const root=createRoot(host);
   const get=(q:string)=>host.querySelector<HTMLButtonElement>(q);
   const press=async(q:string)=>{const b=await waitFor(()=>get(q),"Missing control "+q);if(b.disabled)throw Error("Disabled "+q);b.click();await delay(60);};
   const choose=async(id:string)=>{await press('[data-examine-seal="'+id+'"]');await waitFor(()=>get('[data-seal-detail="'+id+'"]'),"Arrival "+id);};
   const check=()=>get(".seal-confirm")!;
   try{
    root.render(React.createElement(MaxStoryBoard,{params:m,boards:c.bundle.diagnosticBoards[id]!,solution:[],guided:false,busy:false,companionArt:"/assets/companions/max-explorer.png",companionBody:"/assets/companions/max-explorer.png",contextualTravel:true,onSubmit:r=>responses.push(r),onDraftChange:()=>{}}));
    await waitFor(()=>get('[data-max-discovery="1"]'),"Step one missing");
    const example=host.querySelector<HTMLDetailsElement>("[data-max-example]")!;
    example.open=true;await delay(60);example.open=false;
    await choose(valid.sealId);
    if(get("button.story-cell")||get(".seal-confirm")||responses.length)throw Error("First step permits premature response");
    await press('[aria-label="Elegir este sello: '+valid.label+'"]');
    await waitFor(()=>get('[data-max-discovery="2"]'),"Step two missing");
    check().click();await delay(60);
    if(!host.textContent?.includes("Señala también la pieza desplazada")||responses.length)throw Error("Incomplete choice sent to domain");
    await press(".seal-detail button.story-cell");
    if(!host.textContent?.includes("mismo sello"))throw Error("Incompatible choice not explained");
    check().click();await delay(60);
    if(responses.length)throw Error("Incompatible choice sent");
    await press(".seal-back-step");
    if(!get('[data-max-discovery="1"]')||!get('[data-max-chosen-seal="'+valid.sealId+'"]'))throw Error("Rectification discarded draft");
    await press('[aria-label="Elegir este sello: '+valid.label+'"]');
    await choose(bad.sealId);
    await press('[aria-label="'+badOption.label+', pieza '+bad.x+','+bad.y+'"]');
    if(responses.length||!get('[data-max-chosen-piece="'+bad.sealId+'"]'))throw Error("Choice prematurely submitted or missing");
    check().click();await delay(60);
    if(responses.length!==1)throw Error("Expected one deliberate response");
    const r=responses[0]!;
    if(r.mechanicType!=="R1_AXIAL_SYMMETRY"||evaluateAxialSymmetryR1(m,r).outcomeBand!=="SATISFIED")throw Error("Incorrect response for "+id);
    validIds.add(valid.sealId);
   }finally{root.unmount();host.remove();}
  }
  if(validIds.size!==3)throw Error("Permutations not covered");
 });
 await test("MAX-UX-C01: failed final write, A1/A2, reentry and one confirmed story event",()=>withPlay(async(frame,doc)=>{
  await startLegacyMax(doc);await waitNode(doc,"N1");click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await inspectMaxSeal(doc,"A");
  click(doc(),/Pista de Max/);await waitFor(()=>doc().querySelector(".feedback--primary")?.textContent?.includes("Observa el eje:"),"A1 feedback was not committed");
  await waitFor(()=>button(doc(),/Mostrar guía de Max/),"A1 did not finish saving");
  if(doc().querySelector('[data-guided="true"]')||(await db.variantLedger.get(["slot_1","var.max.diagnosis_1"]))?.everRevealedA2)throw Error("A1 revealed answer");
  await help(doc,"var.max.diagnosis_1");
  if(!doc().body.textContent?.includes("Modo guiado"))throw Error("Guide not labelled");
  await waitFor(()=>button(doc(),/^Mapa$/),"Guide write did not finish");
  click(doc(),/^Mapa$/);await worldStatus(doc,"max","EN_CURSO");
  await openWorldAdventure(doc,"max");await waitNode(doc,"N2");
  if(!doc().querySelector('[data-guided="true"]')||!doc().body.textContent?.includes("Modo guiado"))throw Error("Saved A2 not labelled after resume");
  await inspectMaxSeal(doc,"A");exactButton(doc(),"Elegir este sello: Sello A");
  await inspectMaxSeal(doc,"B");exactButton(doc(),"Sello B, pieza 6,1");await delay(60);
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)');
  const failure=()=>{throw Error("Synthetic final evidence failure")};
  frameDb.evidenceRecords.hook("creating",failure);
  try{
   click(doc(),/Comprobar los dos descubrimientos/);
   await waitFor(()=>doc().querySelector('[role="alert"]'),"Failed write not shown");
   if(!doc().querySelector('[data-story-node="N2"]')||await db.evidenceRecords.count()||!doc().querySelector('[data-max-chosen-piece="seal_b"]'))throw Error("Failed save advanced story or lost draft");
  }finally{frameDb.evidenceRecords.hook("creating").unsubscribe(failure);}
  await waitFor(()=>button(doc(),/Comprobar los dos descubrimientos/),"Failed turn not released");
  click(doc(),/Comprobar los dos descubrimientos/);await waitNode(doc,"N3");
  const evidence=await db.evidenceRecords.toArray();
  if(evidence.length!==1||evidence[0]?.evidenceRole!=="PRACTICE")throw Error("Guided response credited or duplicated");
 }));
 await test("DP05 Nova arrival gate: no premature activation, retarget, cancel and reentry",()=>withPlay(async(_,doc)=>{
  await startNova(doc);
  const scene=()=>doc().querySelector<HTMLElement>(".nova-relay")!;
  const check=()=>doc().querySelector<HTMLButtonElement>(".nova-check")!;
  const snapshot=async()=>JSON.stringify(await db.narrativeProgress.toArray());
  const before=await snapshot();
  await inspectNova(doc,"Abrir canal B","channel_b",false);
  if(scene().dataset.novaTravel!=="TRAVELLING"||!check().disabled||!scene().querySelector('[data-nova-position="spawn"][data-nova-target="channel_b"]'))throw Error("Arrival gate missing");
  check().click();
  check().dispatchEvent(new (doc().defaultView as Window & typeof globalThis).MouseEvent("click",{bubbles:true}));
  if(await snapshot()!==before||scene().querySelector("[data-nova-selected],[data-relay-outcome]"))throw Error("Premature activation changed state");
  await inspectNova(doc,"Calibrar emisor","calibrate_emitter",false);
  await waitFor(()=>scene().querySelector('[data-nova-travel="ARRIVED"] [data-nova-position="calibrate_emitter"]')||scene().dataset.novaTravel==="ARRIVED"&&scene().querySelector('[data-nova-position="calibrate_emitter"]'),"Retarget did not arrive");
  if(check().disabled||await snapshot()!==before)throw Error("Arrival wrote learning or stale timer");
  await inspectNova(doc,"Abrir canal A","channel_a",false);
  click(doc(),/^Mapa$/);
  await worldStatus(doc,"nova","EN_CURSO");
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>doc().querySelector('[data-nova-travel="ARRIVED"] [data-nova-position="spawn"]'),"Reentry retained unconfirmed movement");
  if(await snapshot()!==before)throw Error("Departure during travel changed saved story");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
 }));
 await test("DP06 B Nova: physical route retarget and cancel, no jump or save, actual light and retoma",()=>withPlay(async(frame,doc)=>{
  await startNova(doc);
  const scene=()=>doc().querySelector<HTMLElement>(".nova-relay")!;
  const actor=()=>doc().querySelector<HTMLElement>(".n2-art-actor")!;
  const point=()=>[Number(actor().dataset.groundX),Number(actor().dataset.groundY)];
  const distance=(a:number[],b:number[])=>Math.hypot(a[0]!-b[0]!,a[1]!-b[1]!);
  const before=JSON.stringify(await db.narrativeProgress.toArray());
  const spawn=point();if(distance(spawn,[470,544])>.02)throw Error("Wrong approved spawn");
  await inspectNova(doc,"Calibrar emisor","calibrate_emitter",false);
  await waitFor(()=>distance(point(),spawn)>25,"No continuous traversal");
  const p=point();
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core",false);
  if(distance(p,point())>100)throw Error("Retarget teleported");
  await waitFor(()=>distance(point(),spawn)>10,"Movement not visible");
  await waitFor(()=>button(doc(),/Cancelar desplazamiento/),"Cancel action missing");
  click(doc(),/Cancelar desplazamiento/);
  await waitFor(()=>scene().dataset.novaTravel==="ARRIVED"&&actor().dataset.novaPosition==="spawn","Cancel did not return to spawn");
  if(distance(point(),spawn)>.02||JSON.stringify(await db.narrativeProgress.toArray())!==before)throw Error("Cancel changed confirmed state");
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  await assertNovaClear(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  const check=()=>doc().querySelector<HTMLButtonElement>(".nova-check")!;
  if(!check().hidden||!scene().querySelector(".nova-inspect")?.textContent?.includes("Elige otro dispositivo"))throw Error("Connected device still prompts activation");
  await activateNova(doc,"Abrir canal B","channel_b");
  await waitFor(()=>scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length===1,"Light not confirmed");
  const partial=JSON.stringify(await db.narrativeProgress.toArray());
  await returnNova(doc);
  await waitFor(()=>scene()?.querySelector('[data-nova-selected="channel_b"]'),"Actual persisted channel missing");
  if(scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1||JSON.stringify(await db.narrativeProgress.toArray())!==partial)throw Error("Reentry altered learning or lights");
  for(const width of [1280,1024,390,320]){
   frame.width=String(width);frame.height="850";await delay(140);
   await inspectNova(doc,"Abrir canal A","channel_a");
   await assertNovaClear(doc);
   const view=scene().querySelector(".nova-network")!.getBoundingClientRect();
   const targets=[...scene().querySelectorAll<HTMLButtonElement>("[data-nova-module]")];
   for(const b of targets){const r=b.getBoundingClientRect();if(r.width<43.5||r.height<43.5||r.left<view.left-1||r.right>view.right+1||r.top<view.top-1||r.bottom>view.bottom+1)throw Error("N2 target clipped at "+width);}
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+1)throw Error("N2 overflow "+width);
   if(width===1280||width===390)await captureScene(doc(),".n2-art-shell","dp06-nova-"+width);
  }
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.competencyProgress.count())throw Error("Unapproved Nova evidence");
 }));
 await test("DP06 B N3: distinct supports, safe travel, hidden dependencies, A2 and failed commits",()=>withPlay(async(frame,doc)=>{
  // Use the actual journey and persistence, not a synthetic screen.
  try{
   await mediaPreference(frame,true);
   await startNova(doc);
   await activateNova(doc,"Estabilizar núcleo","stabilize_core");
   await activateNova(doc,"Abrir canal A","channel_a");
   await activateNova(doc,"Abrir canal B","channel_b");
   await activateNova(doc,"Calibrar emisor","calibrate_emitter");
   await waitFor(()=>button(doc(),/Explorar otra red/),"Transfer unavailable");
   click(doc(),/Explorar otra red/);
   await waitFor(()=>doc().querySelector('[data-nova-node="N3"] [data-n3-art="true"] [data-nova-position="spawn"]'),"N3 dedicated scene not entered");
   await mediaPreference(frame,false);
   const scene=()=>doc().querySelector<HTMLElement>(".nova-relay")!;
   const actor=()=>scene().querySelector<HTMLElement>(".n2-art-actor")!;
   const check=()=>scene().querySelector<HTMLButtonElement>(".nova-check")!;
   const point=()=>[Number(actor().dataset.groundX),Number(actor().dataset.groundY)];
   const dist=(a:number[],b:number[])=>Math.hypot(a[0]!-b[0]!,a[1]!-b[1]!);
   const snapshot=async()=>JSON.stringify([await db.narrativeProgress.toArray(),await db.variantLedger.toArray(),await db.evidenceRecords.toArray(),await db.competencyProgress.toArray(),await db.characterProgress.toArray(),await db.pendingPresentations.toArray()]);
   const initial=await snapshot(),spawn=point();
   if(dist(spawn,[590,548])>.02||scene().querySelector("[data-relay-wire]")||!check().hidden||!check().disabled)throw Error("N3 exposes graph or permits activation at spawn");
   let travelActionLeak="",travelStart="";
   const settleTravelCheck=()=>{
    if(scene().dataset.novaTravel!=="TRAVELLING"||actor().dataset.novaTarget!=="source"||travelStart)return;
    travelStart=point().join(",");
    if(!check().disabled){travelActionLeak="N3 action available during travel";return;}
    check().dispatchEvent(new (doc().defaultView as Window & typeof globalThis).MouseEvent("click",{bubbles:true}));
   };
   const travelObserver=new (doc().defaultView as Window & typeof globalThis).MutationObserver(settleTravelCheck);
   travelObserver.observe(scene(),{attributes:true,subtree:true,attributeFilter:["data-nova-travel","disabled"]});
   try{
    exactButton(doc(),"Preparar fuente");
    await waitFor(()=>travelStart&&scene().dataset.novaTravel==="ARRIVED"&&actor().dataset.novaPosition==="source","N3 source travel did not settle");
    if(travelActionLeak)throw Error(travelActionLeak);
   }finally{travelObserver.disconnect();}
   if(dist(travelStart.split(",").map(Number),spawn)>.02)throw Error("N3 source travel teleported at start");
   const sourcePoint=point();
   let retargetStart="",retargetCancelled=false;
   const cancelOnRetarget=()=>{
    if(scene().dataset.novaTravel!=="TRAVELLING"||actor().dataset.novaTarget!=="filter"||retargetStart)return;
    retargetStart=point().join(",");
    const cancel=button(doc(),/^Cancelar desplazamiento$/);
    if(cancel){retargetCancelled=true;cancel.click();}
   };
   const retargetObserver=new (doc().defaultView as Window & typeof globalThis).MutationObserver(cancelOnRetarget);
   retargetObserver.observe(scene(),{attributes:true,subtree:true,attributeFilter:["data-nova-travel","data-nova-target"]});
   try{
    exactButton(doc(),"Ajustar filtro");
    await waitFor(()=>retargetCancelled&&scene().dataset.novaTravel==="ARRIVED"&&actor().dataset.novaPosition==="source","N3 cancel failed");
   }finally{retargetObserver.disconnect();}
   if(!retargetStart||dist(retargetStart.split(",").map(Number),sourcePoint)>.02)throw Error("N3 retarget teleported");
   if(dist(point(),sourcePoint)>.02||await snapshot()!==initial)throw Error("N3 movement mutated persistent state");
   const supports=new Set<string>();
   for(const width of [1280,390,320]){
    frame.width=String(width);frame.height="850";await delay(140);
    for(const [label,id] of [["Preparar fuente","source"],["Ajustar filtro","filter"],["Verificar sensor","sensor"],["Activar terminal","terminal"]]){
     await inspectNova(doc,label!,id!);await assertNovaClear(doc);if(width===1280)supports.add(point().join(","));
     const view=scene().querySelector(".nova-network")!.getBoundingClientRect();
     for(const b of scene().querySelectorAll<HTMLButtonElement>("[data-nova-module]")){
      const r=b.getBoundingClientRect();if(r.width<43.5||r.height<43.5||r.left<view.left-1||r.right>view.right+1||r.top<view.top-1||r.bottom>view.bottom+1)throw Error("N3 target clipped at "+width);
     }
    }
    if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+1)throw Error("N3 overflow "+width);
    if(width===390)await captureScene(doc(),".n2-art-shell","dp06-nova-n3-mobile");
   }
   if(supports.size!==4||await snapshot()!==initial||scene().querySelector("[data-relay-wire]"))throw Error("N3 supports not distinct or hidden graph leaked");
   click(doc(),/Activar dispositivo/);
   await waitFor(()=>scene().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Premature terminal not blocked");
   if(scene().querySelector("[data-nova-selected],[data-relay-wire]"))throw Error("N3 blocked terminal exposed graph");
   await mediaPreference(frame,true);
   await activateNova(doc,"Preparar fuente","source");
   if(scene().querySelector("[data-relay-wire]"))throw Error("Unconfirmed edge leaked after source");
   await activateNova(doc,"Ajustar filtro","filter");
   await waitFor(()=>scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length===1,"N3 confirmed source-filter edge missing");
   const before=await snapshot();
   const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)');
   const hook=()=>{throw Error("synthetic transfer write failure")};
   await inspectNova(doc,"Verificar sensor","sensor");
   frameDb.narrativeProgress.hook("updating",hook);
   try{
    click(doc(),/Activar dispositivo/);
    await waitFor(()=>doc().querySelector('[data-nova-save-error]'),"N3 failed activation not reported");
    if(await snapshot()!==before||scene().querySelector('[data-nova-selected="sensor"]')||scene().querySelectorAll("[data-relay-wire]").length!==1)throw Error("N3 failed commit changed state");
    click(doc(),/Pista de Nova/);
    await waitFor(()=>scene().querySelector(".nova-inspect")?.textContent?.includes("No se ha guardado"),"N3 failed help not reported");
    if(await snapshot()!==before||scene().querySelectorAll("[data-relay-wire]").length!==1||scene().querySelector("[data-tech-scan]"))throw Error("N3 failed help leaked dependencies");
   }finally{frameDb.narrativeProgress.hook("updating").unsubscribe(hook);}
   click(doc(),/Pista de Nova/);
   await waitFor(()=>scene().querySelector("[data-tech-scan]"),"N3 successful help missing");
   if(!(await db.variantLedger.get(["slot_1","var.nova.relay_transfer"]))?.everRevealedA2||scene().querySelectorAll("[data-relay-wire]").length!==3||scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1)throw Error("N3 assistance not persisted or falsely powered");
   await returnNova(doc);
   await waitFor(()=>scene()?.querySelector('[data-nova-selected="filter"]'),"N3 prefix not resumed");
   if(scene().querySelectorAll("[data-relay-wire]").length!==3||scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1||actor().dataset.novaPosition!=="spawn")throw Error("N3 reentry lost A2 or confirmed prefix");
   await activateNova(doc,"Verificar sensor","sensor");
   await activateNova(doc,"Activar terminal","terminal");
   await waitFor(()=>scene().dataset.relayPowered==="true","N3 completion missing");
   await waitFor(()=>scene().querySelector(".nova-inspect")?.textContent?.includes("Puedes volver a la Ciudadela."),"N3 completion context contradicts confirmed state");
   if(scene().querySelector(".nova-inspect")?.textContent?.includes("Elige otro dispositivo"))throw Error("N3 final prompt asks for another device");
   if(scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==3||await db.evidenceRecords.count()||await db.characterProgress.count()||await db.competencyProgress.count())throw Error("N3 completion false merit or light");
   frame.width="1280";await delay(150);await captureScene(doc(),".n2-art-shell","dp06-nova-n3-confirmed");
  }finally{await mediaPreference(frame,false);}
 }));
 await test("DP05 Nova scene: contextual console, visible action, explicit activation and committed restoration",()=>withPlay(async(frame,doc)=>{
  await startNova(doc);
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  const scene=()=>doc().querySelector<HTMLElement>("[data-nova-composition]")!;
  const check=()=>doc().querySelector<HTMLButtonElement>(".nova-check")!;
  for(const [w,h] of [[1280,720],[390,844]]){
   frame.width=String(w);frame.height=String(h);await delay(100);
   frame.contentWindow!.scrollTo(0,0);
   const r=check().getBoundingClientRect();
   if(r.top<0||r.bottom>h||r.height<43.5||!scene().contains(check()))throw Error("Nova contextual action outside viewport "+w+": "+Math.round(r.bottom));
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("Nova composition overflow "+w);
   await captureScene(doc(),"[data-nova-composition]",w===1280?"relay-desktop":"relay-mobile");
  }
  const emitter=scene().querySelector<HTMLButtonElement>('[data-nova-module="calibrate_emitter"]')!;
  emitter.setAttribute("data-test-user-gesture","");
  await waitFor(()=>!emitter.hasAttribute("data-test-user-gesture"),"Native device pointer not delivered");
  await waitFor(()=>scene().querySelector('[data-device-context="calibrate_emitter"]'),"Context did not follow investigated device");
  if(scene().querySelector("[data-nova-selected]"))throw Error("Inspecting activated a device");
  await waitFor(()=>doc().querySelector('[data-nova-travel="ARRIVED"] [data-nova-position="calibrate_emitter"]'),"Emitter arrival not confirmed");
  click(doc(),/Activar dispositivo/);
  await waitFor(()=>scene().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Context did not report blocked action");
  if(scene().dataset.worldPowered==="true"||scene().querySelector("[data-nova-selected]"))throw Error("Blocked device powered the world");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await activateNova(doc,"Abrir canal B","channel_b");
  await activateNova(doc,"Abrir canal A","channel_a");
  await activateNova(doc,"Calibrar emisor","calibrate_emitter");
  await waitFor(()=>scene().dataset.worldPowered==="true","Verified restoration not shown");
  await waitFor(()=>scene().querySelector(".nova-inspect")?.textContent?.includes("Explora otra red cuando quieras."),"N2 final context contradicts confirmed state");
  if(scene().querySelector(".nova-inspect")?.textContent?.includes("Elige otro dispositivo"))throw Error("N2 final prompt asks for another device");
  if(scene().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==4||await db.evidenceRecords.count()||await db.characterProgress.count())throw Error("World restoration does not match verified state");
  for(const [w,h] of [[1280,720],[390,844],[320,844]]){
   frame.width=String(w);frame.height=String(h);await delay(100);
   const banner=scene().querySelector<HTMLElement>(".nova-world-restored")!;
   if(!banner||scene().querySelector(".nova-network")?.contains(banner))throw Error("Restored label remains inside device area");
   const br=banner.getBoundingClientRect();
   for(const node of scene().querySelectorAll(".nova-module")){
    const r=node.getBoundingClientRect();
    if(r.left<br.right&&r.right>br.left&&r.top<br.bottom&&r.bottom>br.top)throw Error("Restoration label overlaps device at "+w);
   }
  }
  frame.width="390";await delay(100);
  await captureScene(doc(),"[data-nova-composition]","relay-success");
  await waitFor(()=>button(doc(),/^Mapa$/),"World unavailable");
  click(doc(),/^Mapa$/);await worldStatus(doc,"nova","EN_CURSO");
  await openWorldAdventure(doc,"nova");
  await waitFor(()=>scene()?.dataset.worldPowered==="true","Restored scene did not resume");
  await waitFor(()=>scene().querySelector(".nova-inspect")?.textContent?.includes("Explora otra red cuando quieras."),"N2 final context missing after reentry");
 }));
 await test("UX N2: failed assistance write must never reveal the guide",()=>withPlay(async(frame,doc)=>{
  await startLegacyMax(doc);
  await waitNode(doc,"N1");click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)');
  frameDb.variantLedger.hook("creating",()=>{throw Error("Injected A2 write failure");});
  click(doc(),/Mostrar guía de Max/);
  await waitFor(()=>doc().querySelector('[role="alert"]'),"No write failure shown");
  if(doc().querySelector('[data-guided="true"]'))throw Error("Guide shown despite failed save");
  if(await db.variantLedger.count())throw Error("Unexpected ledger");
 }));
 async function openEngineDemo(doc:()=>Document){
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openExploration(doc);
  click(doc(),/Abrir demo 2.5D de Max/);
  return waitFor(()=>doc().querySelector<HTMLElement>('[data-exploration-engine="2.5d"]'),"2.5D demo missing");
 }
 await test("Motor 2.5D: polígono, roca, oclusión, objetos por proximidad, compuerta y portal a Max",()=>withPlay(async(frame,doc)=>{
  const viewport=()=>doc().querySelector<HTMLElement>('[data-exploration-engine="2.5d"]')!;
  const actor=()=>({x:Number(viewport().dataset.actorX),y:Number(viewport().dataset.actorY)});
  const key=(type:string,code:string,keyName:string)=>doc().defaultView!.dispatchEvent(new KeyboardEvent(type,{code,key:keyName,bubbles:true,cancelable:true}));
  const vp=await openEngineDemo(doc);
  if(!doc().querySelector(".engine-ground polygon")||doc().querySelectorAll(".engine-obstacle").length!==2)throw Error("Scene geometry not rendered");
  if(doc().querySelector('[data-obstacle-kind="STATIC"]')?.getAttribute("data-exploration-obstacle")!=="roca_sendero")throw Error("Rock obstacle missing");
  if(doc().querySelector('[data-barrier-id="gate.pasarela"]')?.getAttribute("data-barrier-state")!=="locked")throw Error("Gate not locked at start");
  if(doc().querySelector('[data-exploration-interact][data-interact-ready="true"]'))throw Error("Interaction ready at spawn");
  const spawn=actor();
  if(Math.abs(spawn.x-153.6)>.2||Math.abs(spawn.y-590.4)>.2)throw Error("Wrong spawn: "+JSON.stringify(spawn));
  frame.width="1280";frame.height="900";await delay(180);
  await captureScene(doc(),".engine-demo","engine-demo-spawn");
  vp.focus();
  key("keydown","KeyD","d");
  try{
   await waitFor(()=>doc().querySelector('[data-exploration-interact="crystal"][data-interact-ready="true"]'),"Crystal never became reachable");
  }finally{key("keyup","KeyD","d");}
  key("keydown","KeyE","e");key("keyup","KeyE","e");
  await waitFor(()=>viewport().dataset.explorationFlags?.includes("cristal_equilibrio"),"Keyboard E did not collect crystal");
  if(doc().querySelector('[data-exploration-object="crystal"]'))throw Error("Collected crystal still shown");
  if(doc().querySelector('[data-objective="crystal"]')?.getAttribute("data-complete")!=="true")throw Error("Crystal objective not marked");
  if(doc().querySelector('[data-exploration-object="lever"]')?.getAttribute("data-object-state")!=="available")throw Error("Lever not unlocked after crystal");
  key("keydown","KeyD","d");
  try{
   await waitFor(()=>actor().x>=370,"Could not approach the foreground arch");
  }finally{key("keyup","KeyD","d");}
  key("keydown","KeyW","w");
  try{
   await waitFor(()=>{const p=actor();return p.y<=458&&viewport().dataset.actorOccluded==="true";},"Occlusion layer never covered Max behind the arch");
  }finally{key("keyup","KeyW","w");}
  if(!viewport().dataset.actorOccluders?.includes("arco_esporas"))throw Error("Occlusion id not exposed");
  if(doc().querySelector('[data-occluder-id="arco_esporas"]')?.getAttribute("data-occluding-actor")!=="true")throw Error("Foreground occluder not active");
  await captureScene(doc(),".engine-demo","engine-demo-occlusion");
  key("keydown","KeyD","d");
  try{
   await waitFor(()=>doc().querySelector('[data-exploration-interact="lever"][data-interact-ready="true"]'),"Lever never became reachable");
  }finally{key("keyup","KeyD","d");}
  if(viewport().dataset.actorOccluded!=="false")throw Error("Actor still occluded after leaving arch polygon");
  click(doc(),/Accionar Palanca de luz/);
  await waitFor(()=>viewport().dataset.explorationFlags?.includes("pasarela_abierta"),"Lever did not open barrier");
  if(doc().querySelector('[data-barrier-id="gate.pasarela"]')?.getAttribute("data-barrier-state")!=="unlocked")throw Error("Barrier not visually unlocked");
  if(doc().querySelector('[data-exploration-object="lever"]')?.getAttribute("data-object-state")!=="used")throw Error("Lever not marked used");
  if(doc().querySelector('[data-objective="gate"]')?.getAttribute("data-complete")!=="true")throw Error("Gate objective not marked");
  key("keydown","KeyD","d");
  try{
   await waitFor(()=>actor().x>=1010,"Could not cross the unlocked gate");
  }finally{key("keyup","KeyD","d");}
  key("keydown","KeyS","s");
  try{
   await waitFor(()=>doc().querySelector('[data-exploration-interact="portal"][data-interact-ready="true"]'),"Portal never became reachable");
  }finally{key("keyup","KeyS","s");}
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.competencyProgress.count()||await db.narrativeProgress.count())throw Error("Exploration demo granted learning or narrative progress");
  await captureScene(doc(),".engine-demo","engine-demo-portal");
  click(doc(),/Entrar en aventura de Max/);
  await waitNode(doc,"N1");
  if(doc().querySelector('[data-exploration-engine="2.5d"]'))throw Error("Portal did not leave the demo into Max adventure");
 }));
 await test("P1 motor 2.5D: pausa efectiva, D-pad táctil, cámara móvil y controles sin desbordamiento",()=>withPlay(async(frame,doc)=>{
  const viewport=()=>doc().querySelector<HTMLElement>('[data-exploration-engine="2.5d"]')!;
  const vp=await openEngineDemo(doc);
  const key=(type:string,code:string,keyName:string)=>doc().defaultView!.dispatchEvent(new KeyboardEvent(type,{code,key:keyName,bubbles:true,cancelable:true}));
  const right=doc().querySelector<HTMLButtonElement>('[data-exploration-direction="right"]')!;
  const touch=(type:string)=>right.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerId:7,pointerType:"touch"}));
  touch("pointerdown");
  try{
   await waitFor(()=>Number(viewport().dataset.actorX)>170,"Touch D-pad did not move Max");
  }finally{touch("pointerup");}
  await delay(140);
  const releasedX=Number(viewport().dataset.actorX);
  await delay(140);
  if(Math.abs(Number(viewport().dataset.actorX)-releasedX)>0.3||viewport().dataset.actorMotion!=="idle")throw Error("Actor drifted after touch release: x="+viewport().dataset.actorX+" was="+releasedX+" motion="+viewport().dataset.actorMotion);
  click(doc(),/^Pausar$/);
  await waitFor(()=>viewport().dataset.explorationPaused==="true","Pause not shown");
  if(!viewport().querySelector(".engine-pause-overlay"))throw Error("Pause overlay missing");
  const pausedX=Number(viewport().dataset.actorX);
  const pausedY=Number(viewport().dataset.actorY);
  key("keydown","KeyD","d");
  await delay(220);
  key("keyup","KeyD","d");
  if(Math.abs(Number(viewport().dataset.actorX)-pausedX)>0.01||Math.abs(Number(viewport().dataset.actorY)-pausedY)>0.01)throw Error("Actor moved while paused");
  if(viewport().dataset.actorMotion!=="idle")throw Error("Paused actor still reports motion");
  click(doc(),/^Reanudar$/);
  await waitFor(()=>viewport().dataset.explorationPaused==="false","Resume not shown");
  if(viewport().querySelector(".engine-pause-overlay"))throw Error("Pause overlay stayed after resume");
  key("keydown","ArrowRight","ArrowRight");
  try{
   await waitFor(()=>Number(viewport().dataset.actorX)>pausedX+5,"Arrow key did not resume movement");
  }finally{key("keyup","ArrowRight","ArrowRight");}
  for(const width of [390,320]){
   frame.width=String(width);await delay(240);
   const stage=doc().querySelector<HTMLElement>(".engine-viewport")!;
   const stageRect=stage.getBoundingClientRect();
   if(stageRect.width>width+1||stageRect.left<-1||stageRect.right>width+1)throw Error("Viewport clipped at "+width);
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("2.5D demo overflows at "+width);
   if(viewport().dataset.cameraZoom!=="1.650")throw Error("Mobile follow camera not active at "+width+": "+viewport().dataset.cameraZoom);
   for(const control of doc().querySelectorAll<HTMLButtonElement>(".engine-dpad button,.engine-actions .button,.engine-demo__header .button")){
    const r=control.getBoundingClientRect();
    if(r.width<43.5||r.height<43.5)throw Error("Touch target too small at "+width+": "+control.textContent);
    if(r.left<-1||r.right>doc().documentElement.clientWidth+2)throw Error("Control clipped at "+width+": "+control.textContent);
   }
   if(width===390)await captureScene(doc(),".engine-demo","engine-demo-mobile");
  }
 }));
}
