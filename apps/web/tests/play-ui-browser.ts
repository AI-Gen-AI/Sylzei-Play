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
  click(doc(),/^Cerrar ayuda$/);
  click(doc(),/^Configuración$/);await waitFor(()=>doc().querySelector("[data-settings-panel]"),"Settings unavailable");
  if(doc().querySelector("[data-game-help]"))throw Error("Overlapping help and settings");
  click(doc(),/^Cerrar configuración$/);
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
  // Tap Settings in the very commit that shows it: arriving at a screen must not close what was just opened.
  let tapped=false;
  const eager=new (doc().defaultView as any).MutationObserver(()=>{const b=button(doc(),/^Configuración$/);if(b&&!tapped){tapped=true;b.click();}});
  eager.observe(doc().body,{childList:true,subtree:true,attributes:true});
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>tapped,"Settings never appeared");eager.disconnect();
  await waitFor(()=>doc().querySelector("[data-settings-panel]"),"Arriving at the screen closed the settings just opened");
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
 const maxScene=(doc:()=>Document)=>doc().querySelector<HTMLElement>('[aria-label="Campo de los Ensayos"][data-exploration-position]')!;
 const pos=(doc:()=>Document)=>maxScene(doc).dataset.explorationPosition;
 async function openMaxGuide(doc:()=>Document){
  const toggle=maxScene(doc).querySelector<HTMLButtonElement>('.p1-a11y-toggle')!;
  if(toggle.getAttribute('aria-expanded')!=='true')toggle.click();
  await waitFor(()=>!maxScene(doc).querySelector('.p1-help-panel')?.hasAttribute('hidden'),"Adventure accessibility controls did not open");
  maxScene(doc).querySelector('details')!.open=true;
 }
 async function reachMax(doc:()=>Document,label:string,xy:string){
  await openMaxGuide(doc);
  exactButton(doc(),label);
  await waitFor(()=>pos(doc)===xy&&maxScene(doc).dataset.explorationTravel==="idle","Max did not reach "+label);
 }
 async function goToMaxCore(doc:()=>Document){
  await reachMax(doc,"Sendero","150.000,155.000");
  await reachMax(doc,"Claro","228.000,144.000");
  await reachMax(doc,"Núcleo","250.000,83.000");
 }
 async function goToTarget(doc:()=>Document){
  await reach(doc,"Nova","Sendero");
  await reach(doc,"Nova","Conductos");
  await reach(doc,"Nova","Relé");
 }
 async function newExploration(doc:()=>Document){
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector(".play-stage--hub"),"Hub missing");
  await openExploration(doc);
  await openMaxGuide(doc);
 }
 await test("UX exploration: Max blocked by geometry; detour opens and resumes the actual Max adventure",()=>withPlay(async(_,doc)=>{
  await newExploration(doc);
  if(button(doc(),/Entrar en aventura de Max/)||button(doc(),/Usar Amuleto del Equilibrio/))throw Error("Portal or amulet enabled before discovery");
  click(doc(),/^Activar núcleo$/);
  await waitFor(()=>maxScene(doc).textContent?.includes("Acércate al pedestal"),"Out of range not announced");
  exactButton(doc(),"Núcleo");
  await waitFor(()=>maxScene(doc).dataset.explorationTravel==="blocked","Direct diagonal passed through rock");
  if(pos(doc)!=="50.000,151.000")throw Error("Blocked route moved Max");
  await reachMax(doc,"Sendero","150.000,155.000");
  click(doc(),/^Examinar raíz$/);
  await waitFor(()=>maxScene(doc).querySelector('[data-examined="true"]')&&maxScene(doc).textContent?.includes("marcas señalan"),"Root did not react visibly or announce discovery");
  await reachMax(doc,"Claro","228.000,144.000");
  await reachMax(doc,"Núcleo","250.000,83.000");
  click(doc(),/^Activar núcleo$/);
  await waitFor(()=>button(doc(),/Entrar en aventura de Max/),"No actual Max portal");
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.narrativeProgress.count())throw Error("Exploration granted learning");
  click(doc(),/Entrar en aventura de Max/);await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  await openExploration(doc);
  await goToMaxCore(doc);click(doc(),/^Activar núcleo$/);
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
  await goToTarget(doc);click(doc(),/Investigar relé/);
  await waitFor(()=>button(doc(),/Abrir relé de Nova/),"Relay portal missing");
  click(doc(),/Abrir relé de Nova/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N1"]'),"Nova story entrance missing");
  if(await db.evidenceRecords.count()||await db.characterProgress.count()||await db.competencyProgress.count())throw Error("Nova exploration granted learning");
  if((await db.narrativeProgress.get(["slot_1","adv.nova.ciudadela_relay"]))?.currentNodeId!=="N1")throw Error("Nova entrance not saved");
 }));
 await test("P1 caminos vivos: confirmed travel, cancellation, companion switch and Nova reduced motion",()=>withPlay(async(frame,doc)=>{
  await newExploration(doc);
  exactButton(doc(),"Sendero");
  const stride=await waitFor(()=>doc().querySelector<HTMLImageElement>('[data-animation="walk"] .p1-max-still'),"No movement animation");
  const pose=doc().defaultView!.getComputedStyle(stride).transform;
  await waitFor(()=>doc().defaultView!.getComputedStyle(stride).transform!==pose,"Provisional travel pose never changed");
  maxScene(doc).querySelector<HTMLButtonElement>('[data-core-active="false"]')!.click();
  if(button(doc(),/Entrar en aventura de Max/))throw Error("Movement granted arrival or interaction early");
  click(doc(),/Cancelar desplazamiento/);
  await waitFor(()=>maxScene(doc).dataset.explorationTravel==="idle","Cancel unavailable");
  const stop=pos(doc);await delay(650);
  if(pos(doc)!==stop||stop==="150.000,155.000")throw Error("Stale frame granted cancelled arrival");
  exactButton(doc(),"Elegir a Nova");
  await waitFor(()=>doc().querySelector('[data-nova-animation="idle"][data-nova-ready="true"]'),"Nova idle atlas not loaded");
  exactButton(doc(),"Sendero");
  await waitFor(()=>doc().querySelector('[data-nova-animation="walk"]'),"Nova did not walk");
  await waitFor(()=>doc().querySelector('[data-exploration-travel="ARRIVED"] [aria-label="Nova en Sendero"]'),"Nova did not arrive");
  await waitFor(()=>doc().querySelector('[data-nova-animation="idle"]'),"Nova did not return to idle");
  exactButton(doc(),"Conductos");
  await waitFor(()=>doc().querySelector('[data-exploration-travel="TRAVELLING"]'),"No second movement");
  exactButton(doc(),"Elegir a Max");
  await delay(650);
  if(pos(doc)!=="50.000,151.000"||maxScene(doc).dataset.explorationTravel!=="idle")throw Error("Switch retained previous arrival");
  exactButton(doc(),"Elegir a Nova");
  await mediaPreference(frame,true);
  try{
   await reach(doc,"Nova","Sendero");
   const sprite=doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
   const avatar=doc().querySelector<HTMLElement>(".exploration-avatar")!;
   if(sprite?.dataset.novaReady!=="false"||doc().defaultView!.getComputedStyle(avatar).transitionDuration!=="0s")throw Error("Reduced movement not static");
   await captureScene(doc(),".exploration-scene","p1-nova-reduced");
  }finally{await mediaPreference(frame,false);}
 }));
 await test("P1 AC-01: keyboard and tablet touch, swept collision, focus and suspension",()=>withPlay(async(frame,doc)=>{
  await newExploration(doc);
  const scene=()=>maxScene(doc);
  const win=()=>doc().defaultView as Window & typeof globalThis;
  const key=(type:string,key:string)=>scene().dispatchEvent(new (win().KeyboardEvent)(type,{key,bubbles:true,cancelable:true}));
  const x=()=>Number(pos(doc)?.split(",")[0]);
  scene().focus();key("keydown","d");
  await waitFor(()=>x()>65,"WASD did not move continuously");
  key("keyup","d");await waitFor(()=>scene().dataset.explorationTravel==="idle","Keyup did not release movement");
  const afterKey=x();await delay(140);if(x()!==afterKey)throw Error("Key remains active after keyup");
  key("keydown","ArrowLeft");await waitFor(()=>x()<afterKey-9,"Arrow did not move");
  doc().querySelector<HTMLButtonElement>('[aria-label="Elegir a Max"]')!.focus();
  await waitFor(()=>scene().dataset.explorationTravel==="idle","Blur did not release input");
  const afterBlur=x();await delay(140);if(x()!==afterBlur)throw Error("Key remains active after blur");
  await reachMax(doc,"Sendero","150.000,155.000");
  scene().focus();key("keydown","ArrowUp");
  await waitFor(()=>scene().dataset.explorationTravel==="blocked","Keyboard passed through the rock");
  if(Number(pos(doc)?.split(",")[1])<=128)throw Error("Actor footprint penetrated the obstacle");
  key("keyup","ArrowUp");
  frame.width="768";frame.height="1024";await delay(120);
  const terrain=doc().querySelector<HTMLElement>(".exploration-map--p1")!;
  const touch=async(fraction:string)=>{
   let received=0;
   const observe=(e:PointerEvent)=>{if(e.isTrusted&&e.pointerType==="touch")received++;};
   terrain.addEventListener("pointerdown",observe,true);
   try{
    terrain.setAttribute("data-test-user-gesture","touch:"+fraction);
    await waitFor(()=>!terrain.hasAttribute("data-test-user-gesture")&&received===1,"No single trusted tap delivered to terrain");
   }finally{terrain.removeEventListener("pointerdown",observe,true);}
  };
  // The blocked check must come from a newly received gesture, not from the keyboard above.
  await waitFor(()=>scene().dataset.explorationTravel==="idle","Keyboard block was still reported before the tap");
  const preTap=pos(doc);
  await touch(".59,.47");
  await waitFor(()=>scene().dataset.explorationTravel==="blocked","Tap behind obstacle was not blocked");
  if(pos(doc)!==preTap)throw Error("Tap teleported through collision geometry");
  await touch(".70,.74");
  await waitFor(()=>x()>200&&scene().dataset.explorationTravel==="idle","Clear terrain tap did not move Max");
  await reachMax(doc,"Sendero","150.000,155.000");
  await openMaxGuide(doc);
  const right=doc().querySelector<HTMLButtonElement>('[aria-label="Derecha"]')!;
  right.setAttribute("data-test-user-gesture","touch");
  await waitFor(()=>!right.hasAttribute("data-test-user-gesture"),"No trusted tablet touch received");
  await waitFor(()=>x()>170,"Touch direction did not move Max");
  // A resize while moving preserves the same foot coordinates and never resolves arrival.
  await openMaxGuide(doc);
  exactButton(doc(),"Claro");await waitFor(()=>scene().dataset.explorationTravel==="moving","No movement for interruption");
  frame.width="1024";frame.height="768";
  win().dispatchEvent(new (win().Event)("pagehide"));
  await waitFor(()=>scene().dataset.explorationTravel==="idle","Pagehide did not stop movement");
  const stopped=pos(doc);await delay(550);if(pos(doc)!==stopped||stopped==="228.000,144.000")throw Error("Suspension granted stale arrival");
  for(const [width,height] of [[1280,800],[1024,768],[768,1024],[390,844],[320,844]] as const){
   frame.width=String(width);frame.height=String(height);await delay(120);
   const area=doc().querySelector("[data-campo-viewport]")!.getBoundingClientRect();
   if(area.width<width-3||area.height<height-3)throw Error("World did not fill the viewport at "+width);
   const actor=doc().querySelector(".p1-actor")!.getBoundingClientRect();
   if(actor.left<area.left||actor.right>area.right||actor.top<area.top||actor.bottom>area.bottom)throw Error("Body clipped at "+width);
   for(const b of doc().querySelectorAll(".exploration-waypoint,.exploration-direction button,.p1-map-target")){
    const r=b.getBoundingClientRect();if(r.width&&r.height&&(r.height<43.5||r.width<43.5))throw Error("Control too small at "+width);
   }
   if(doc().documentElement.scrollWidth>doc().documentElement.clientWidth+2)throw Error("Exploration overflow "+width);
  }
 }));
 await test("P1 AC-02: reversible core, vector and static fallback, reload and all slots unchanged",()=>withPlay(async(frame,doc)=>{
  await newExploration(doc);
  await db.saveSlots.add({...(await db.saveSlots.get("slot_1"))!,slotId:"slot_2",emblemId:"STAR"});
  if(db.tables.length!==13)throw Error("Verify every persisted table, including zone runs, level progress and replay checkpoints");
  const snapshot=async()=>JSON.stringify(await Promise.all(db.tables.map(t=>t.toArray().then(rows=>rows.map(row=>{
   if(t.name!=="saveSlots")return row;
   const {lastActiveAtIso:_,...saved}=row;return saved;
  })))));
  const before=await snapshot();
  await goToMaxCore(doc);
  click(doc(),/^Activar núcleo$/);
  await waitFor(()=>doc().querySelector('[data-animation="activate"] .p1-activation-ring')&&doc().querySelector('[data-core-active="true"]'),"No action pose or visible illuminated core");
  await captureScene(doc(),".exploration-scene","p1-max-core-1024");
  click(doc(),/^Apagar núcleo$/);
  await waitFor(()=>doc().querySelector('[data-core-active="false"]'),"Core not reversible");
  if(button(doc(),/Entrar en aventura de Max/))throw Error("Disabled core retaining portal");
  frame.width="768";frame.height="1024";
  await mediaPreference(frame,true);
  try{
   await waitFor(()=>{const img=doc().querySelector<HTMLImageElement>(".p1-max-still");return img?.complete&&img.naturalWidth>0&&doc().defaultView!.getComputedStyle(img).display!=="none";},"Reduced motion still pose not visible");
   await reachMax(doc,"Claro","228.000,144.000");
   await captureScene(doc(),".exploration-scene","p1-max-reduced-768");
   const w=doc().defaultView as Window & typeof globalThis;
   doc().querySelector<HTMLImageElement>(".p1-max-still")!.dispatchEvent(new (w.Event)("error"));
   await waitFor(()=>{const fallback=doc().querySelector<SVGElement>("[data-still-unavailable=true] .p1-max-vector");return fallback&&w.getComputedStyle(fallback).display!=="none";},"Missing still asset hid the static vector");
  }finally{await mediaPreference(frame,false);}
  await goToMaxCore(doc);click(doc(),/^Activar núcleo$/);
  await waitFor(()=>doc().querySelector('[data-core-active="true"]'),"Core did not relight");
  if(await snapshot()!==before)throw Error("Exploration mutated persisted data before reload");
  frame.contentWindow!.location.reload();await resumeWorld(doc);
  await openExploration(doc);
  if(pos(doc)!=="50.000,151.000"||doc().querySelector('[data-core-active="true"]'))throw Error("Exploration position or core survived reload");
  if(await snapshot()!==before)throw Error("Exploration mutated persisted data in either slot");
 }));
 await test("P1 Campo aventura: real discovery, recoverable reflection, keyboard, unchanged ledger and C03 continuity",()=>withPlay(async(frame,doc)=>{
  frame.width="768";frame.height="1024";
  await waitFor(()=>doc().documentElement.clientWidth===768,"Tablet viewport setup failed");
  await newExploration(doc);
  const scene=()=>maxScene(doc);
  const ledger=async()=>JSON.stringify(await Promise.all([db.evidenceRecords.toArray(),db.competencyProgress.toArray(),db.characterProgress.toArray(),db.narrativeProgress.toArray(),db.pendingPresentations.toArray()]));
  const before=await ledger();
  click(doc(),/^Examinar mesa de los reflejos$/);
  await waitFor(()=>scene().textContent?.includes("Acércate al claro"),"Far interaction had no explanation");
  if(scene().querySelector('[data-reflection-seen]'))throw Error("Far interaction revealed sockets");
  await reachMax(doc,"Sendero","150.000,155.000");
  await reachMax(doc,"Claro","228.000,144.000");
  const discovery=await waitFor(()=>{
   if(doc().documentElement.clientWidth!==768)return null;
   const target=scene().querySelector<HTMLButtonElement>('[aria-label="Examinar la mesa de los reflejos en el mapa"]');
   if(!target)return null;
   const {left,top,width,height}=target.getBoundingClientRect();
   return target.contains(doc().elementFromPoint(left+width/2,top+height/2))?target:null;
  },"Tablet camera did not place the reflection within reach of touch");
  discovery.setAttribute("data-test-user-gesture","touch");
  await waitFor(()=>!discovery.hasAttribute("data-test-user-gesture")&&scene().querySelector('[data-reflection-seen="true"]'),"Trusted touch did not reveal the reflection");
  const choice=(id:string)=>scene().querySelector<HTMLButtonElement>('[data-socket="'+id+'"]')!;
  choice("hacia-el-sendero").click();
  await waitFor(()=>scene().textContent?.includes("no está a la misma altura"),"Height feedback missing");
  choice("al-borde").click();
  await waitFor(()=>scene().textContent?.includes("a otra distancia"),"Distance feedback missing");
  const correct=choice("junto-al-surco");
  correct.setAttribute("data-test-user-key","Enter");
  await waitFor(()=>!correct.hasAttribute("data-test-user-key")&&scene().querySelector('[data-reflection-aligned="true"]'),"Keyboard did not light the vein");
  if(scene().querySelector('[data-core-active="true"]')||await ledger()!==before)throw Error("Local observation granted activation, progress or credit");
  await captureScene(doc(),".p1-reflection","p1-aventura-mesa-ipad");
  click(doc(),/Volver al sendero/);
  await reachMax(doc,"Núcleo","250.000,83.000");
  click(doc(),/^Activar núcleo$/);
  await waitFor(()=>scene().querySelector('[data-campo-restoration="lit"]'),"Workshop and core did not manifest local energy together");
  await waitFor(()=>button(doc(),/Entrar en aventura de Max/),"Lit core did not open the existing portal");
  click(doc(),/Entrar en aventura de Max/);
  await waitNode(doc,"N1");
  if(!doc().querySelector('[data-campo-journey="N1"]')?.textContent?.includes("encendió la veta"))throw Error("No continuity from discovered relief to N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  if(!doc().querySelector('.c03-scene--campo[data-max-c03-step="A"]'))throw Error("Existing C03 not contextualized");
  if(await db.evidenceRecords.count())throw Error("Arrival in C03 granted evidence before response");
  await captureScene(doc(),".c03-scene","p1-aventura-c03-768");
  await captureScene(doc(),'html','p1-gx03-tablet-c03');
  const stage=doc().querySelector<HTMLElement>('[data-gx3-campo]')!;
  if(!stage.querySelector('[data-gx3-station="N2"]')||stage.querySelector('[data-campo-restoration]')?.getAttribute('data-campo-restoration')!=='dormant')throw Error("Recognition does not share the unlit station");
  const learning=stage.querySelector<HTMLDetailsElement>('[data-gx3-learning]')!;
  learning.open=true;
  if(learning.querySelector('[data-accredited="true"]')||!learning.textContent?.includes('No interviene en la evolución'))throw Error("Exploration or mere exposure changed certified progression");
  frame.width='390';frame.height='844';
  await waitFor(()=>doc().documentElement.clientWidth===390,"Phone viewport did not apply");
  await captureScene(doc(),'html','p1-gx03-mobile-c03');
  const back=button(doc(),/^Volver al Campo$/)!;
  back.setAttribute('data-test-user-key','Enter');
  await waitFor(()=>maxScene(doc)?.dataset.explorationPosition==='250.000,83.000'&&maxScene(doc).dataset.explorationTravel==='idle',"Returned to a different position after the in-world challenge");
  if(await db.evidenceRecords.count())throw Error("Opening the learning panel or returning awarded evidence");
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
   for(const tag of board.querySelectorAll(".n2-art-label:not([hidden])")){
    const tr=tag.getBoundingClientRect();
    if(tr.left<b.left-.5||tr.right>b.right+.5||tr.top<b.top-.5||tr.bottom>b.bottom+.5)throw Error("Nova label clipped: "+tag.textContent);
   }
   for(let i=0;i<modules.length;i++)for(let j=i+1;j<modules.length;j++)if(overlaps(modules[i]!.getBoundingClientRect(),modules[j]!.getBoundingClientRect()))throw Error("Nova hit areas overlap");
  }else for(const module of board.querySelectorAll("button[data-nova-module]")){
   if(overlaps(r,module.getBoundingClientRect()))throw Error("Nova overlaps "+module.getAttribute("data-nova-module"));
  }
  if(d.defaultView!.getComputedStyle(body).pointerEvents!=="none")throw Error("Nova can intercept device input");
 }
 async function inspectNova(doc:()=>Document,label:string,id:string,waitForArrival=true){
  exactButton(doc(),label);
  await waitFor(()=>doc().querySelector('[data-nova-target="'+id+'"] img,[data-nova-position="'+id+'"] img'),"Nova did not approach "+label);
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
  doc().querySelector<HTMLElement>(".v3-route-list summary")!.click();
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
  await waitFor(()=>frame.contentWindow!.matchMedia("(prefers-reduced-motion: reduce)").matches===reduce,"Reduced-motion media did not change");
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
  if(!doc().querySelector(".nova-inspect")?.textContent?.includes("entrada necesaria")||result.textContent?.includes("Abrir canal A")||result.textContent?.includes("Abrir canal B"))throw Error("Hidden dependency feedback inaccurate or reveals answer");
  if(doc().querySelector("[data-relay-wire]"))throw Error("Invalid attempt disclosed unconfirmed connections");
  if(doc().querySelector('[data-nova-selected]')||doc().querySelector('[data-relay-wire][data-powered="true"]'))throw Error("Invalid emitter activated");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await activateNova(doc,"Abrir canal A","channel_a");
  await inspectNova(doc,"Calibrar emisor","calibrate_emitter");click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Emitter incorrectly accepted one channel");
  if(doc().querySelectorAll('[data-nova-selected]').length!==2||doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1)throw Error("Error discarded verified work or energized emitter");
  click(doc(),/^Ver conexiones$/);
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
  click(doc(),/^Ver conexiones$/);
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
  click(doc(),/^Cancelar movimiento$/);await delay(60);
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
  const projection=doc().querySelector('[data-gx4-learning-v2="true"]')!;
  const count=projection.querySelectorAll('li[data-accredited="true"]').length;
  if(guided?count!==0:count!==3)throw Error("V2 displayed a false accreditation or lost a confirmed one");
  if(!projection.querySelector('[data-learning-dimension="syn"]')?.textContent?.includes("No interviene en la evolución")||!projection.querySelector('[data-learning-next="'+(guided?'understand':'secured')+'"]'))throw Error("V2 conflates next objective, stored form or Syn");
  if(!guided)await captureScene(doc(),'[data-gx4-learning-v2="true"]','gx04-p1d-confirmed');
  await openExploration(doc);
  const explorer=doc().querySelector('[data-exploration-companion="Max"]');
  const expectedArt=guided?"/assets/companions/max-explorer.png":"/assets/companions/max-apprentice.png";
  const idleForm=explorer?.querySelector<HTMLImageElement>('.p1-max[data-animation="idle"] img[src="'+expectedArt+'"]');
  if(!idleForm||doc().defaultView!.getComputedStyle(idleForm).display==="none")throw Error("Exploration ignored saved form");
  const before=JSON.stringify(await db.characterProgress.toArray());
  await reachMax(doc,"Mirador","66.000,119.000");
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
  await reachMax(doc,"Mirador","66.000,119.000");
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
  await waitFor(()=>button(doc(),/^Volver a Mis Sylzei$/),"Practice return unavailable");
  click(doc(),/^Volver a Mis Sylzei$/);await waitFor(()=>doc().querySelector('[data-ux3-screen-id="UX_04_MIS_SYLZEI"]'),"Practice did not return to collection");await worldStatus(doc,"max","COMPLETADA");
  // A tap in the very instant the button is enabled must not be lost while the shell still believes it is saving.
  await openCollection(doc);await waitFor(()=>button(doc(),/^Seguir practicando con Max$/),"Collection practice entry missing");
  const tapped=new Promise<void>(resolve=>{
   const watch=new (doc().defaultView as unknown as typeof globalThis).MutationObserver(()=>{const b=button(doc(),/^Volver a Mis Sylzei$/);if(b){watch.disconnect();b.click();resolve();}});
   watch.observe(doc().body,{subtree:true,childList:true,attributes:true});
  });
  click(doc(),/^Seguir practicando con Max$/);await tapped;
  await waitFor(()=>doc().querySelector('[data-ux3-screen-id="UX_04_MIS_SYLZEI"]'),"Tap on a freshly enabled return button was lost");await worldStatus(doc,"max","COMPLETADA");
  await reload();await openWorldAdventure(doc,"max");await waitNode(doc,"N5");
  await waitFor(()=>button(doc(),/^Probar otro reto$/),"Closure practice entry missing");
  click(doc(),/^Probar otro reto$/);
  await waitFor(()=>doc().querySelector("[data-max-practice]"),"Closure practice scene missing");
  await solve("var.max.construction_4");await solve("var.max.repair_1");
  await waitFor(()=>doc().querySelector("[data-practice-evolution]"),"Practice evolution presentation missing");
  if((await db.characterProgress.get([slotId,"char.max"]))?.currentFormTier!==2)throw Error("Practice did not evolve Max");
  if(!doc().querySelector('[data-practice-evolution] [data-new-form]')?.textContent?.includes("Max ha cambiado de forma: Aprendiz"))throw Error("Actual saved transformation was not announced in its practice flow");
  await captureScene(doc(),"[data-max-practice]","max-practice-evolution");
  await waitFor(()=>button(doc(),/^Volver a la aventura$/),"Pending return unavailable");
  click(doc(),/^Volver a la aventura$/);await waitNode(doc,"N5");await worldStatus(doc,"max","COMPLETADA");
  await reload();await openWorldAdventure(doc,"max");await waitNode(doc,"N5");
  await waitFor(()=>button(doc(),/Continuar con Max Aprendiz/),"Pending evolution not resumed");
  // Read before tapping: the closing screen must already be subscribed to changes, not only have taken its first look.
  await delay(1500);
  if(doc().querySelector('[data-new-form]'))throw Error("Historic closure invented the origin of a pending transformation");
  click(doc(),/Continuar con Max Aprendiz/);
  try {
   await waitFor(()=>button(doc(),/^Probar otro reto$/),"Practice unavailable after presentation");
  } catch (error) {
   // Keep the original assertion. On failure report whether the user action reached IndexedDB and the view.
   const presentationStates=await db.pendingPresentations.where("[slotId+status]")
    .anyOf([[slotId,"PENDING"],[slotId,"PRESENTED"]]).toArray().then(rows=>rows.map(p=>p.status));
   const closure=doc().querySelector("[data-closure-summary]");
   const buttons=Array.from(closure?.querySelectorAll("button")??[]).map(b=>({label:b.textContent?.trim(),disabled:b.disabled}));
   throw Error(`${String(error)}; presentation states=${JSON.stringify(presentationStates)}; closure buttons=${JSON.stringify(buttons)}; alert=${doc().querySelector('[role="alert"]')?.textContent??"none"}`);
  }
  if(doc().querySelector('[data-closure-summary] [data-current-form]')?.textContent!=="Forma actual: Aprendiz"||doc().querySelector('[data-new-form]'))throw Error("Closure did not switch to the current form after presentation");
  const verifyReadOnly=await storedTables();
  await reload();await ensureMap(doc);
  if(await storedTables()!==verifyReadOnly)throw Error("Reload changed state beyond last active time");
  const exactBeforeClosure=await storedTables(true);
  click(doc(),/Mis aventuras/);
  const historical=await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-adventure-card="max"] button.secondary'),"Historic closure entry missing");
  historical.click();await waitNode(doc,"N5");
  if(doc().querySelector('[data-closure-summary] [data-current-form]')?.textContent!=="Forma actual: Aprendiz"||doc().querySelector('[data-new-form]'))throw Error("Historic reload reannounced a transformation");
  if(await storedTables(true)!==exactBeforeClosure)throw Error("Consulting the historic closure wrote to a saved table");
  await openWorldAdventure(doc,"max");await waitNode(doc,"N5");
  if(doc().querySelector('[data-closure-summary] [data-current-form]')?.textContent!=="Forma actual: Aprendiz"||doc().querySelector('[data-new-form]'))throw Error("Territory entrance reannounced a transformation");
  if(await storedTables(true)!==exactBeforeClosure)throw Error("Territory closure wrote to a saved table");
  await waitFor(()=>button(doc(),/^Probar otro reto$/),"Another challenge did not become eligible after revisiting territory");
  click(doc(),/^Probar otro reto$/);
  await waitFor(()=>doc().querySelector("[data-max-practice]"),"Practice not restored after presentation");
  if(doc().querySelector('[data-practice-choice="var.max.diagnosis_2"]')?.getAttribute("data-practice-fresh")!=="false")throw Error("Reopen recycled credited group");
  const old=await db.competencyProgress.get([slotId,c.bundle.competency.id]);
  await solve("var.max.diagnosis_2");
  if((await db.competencyProgress.get([slotId,c.bundle.competency.id]))?.comprehensionChecksPassed!==old?.comprehensionChecksPassed)throw Error("New replay event repeated merit");
  await waitFor(()=>button(doc(),/^Volver a la aventura$/),"Return unavailable");
  click(doc(),/^Volver a la aventura$/);await waitNode(doc,"N5");await worldStatus(doc,"max","COMPLETADA");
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
  if(comparison.querySelectorAll("[data-compare-seal]").length!==3||comparison.querySelectorAll("button").length!==1||!comparison.querySelector("button")?.textContent?.includes("Volver al sello")||comparison.textContent?.includes("Guía: correcto"))throw Error("Comparison changes answers or reveals solution");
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
  await gestureClick(doc(),/^Volver al sello$/);
  await waitFor(()=>!scene().querySelector("[data-seal-comparison]")&&doc().activeElement===button(doc(),/^Comparar sellos$/),"Comparison close failed or lost focus");
  frame.contentWindow!.scrollTo(0,0);
  await delay(140);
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
  const from=get('[data-c03-movable]')!;
  await trustedKey(from,"Shift+F10");
  const c03Tools=await waitFor(()=>doc().querySelector('[aria-label="Acciones del cristal"][data-shown="true"]'),"C03 contextual actions missing");
  {const menu=c03Tools.getBoundingClientRect();
   for(const cell of doc().querySelectorAll<HTMLElement>('[data-c03-cell]')){
    const r=cell.getBoundingClientRect();
    if(r.right>menu.left+0.5&&r.left<menu.right-0.5&&r.bottom>menu.top+0.5&&r.top<menu.bottom-0.5)throw Error("El menú del cristal tapa una casilla del tablero");
   }}
  await waitFor(()=>c03Tools.contains(doc().activeElement),"C03 keyboard did not enter actions");
  await trustedKey(doc().activeElement as HTMLElement,"Escape");
  await waitFor(()=>!c03Tools.isConnected&&doc().activeElement===from,"C03 keyboard did not return to the crystal");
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
 async function resizePlayFrame(frame:HTMLIFrameElement,doc:()=>Document,width:number,height:number){
  frame.width=String(width);frame.height=String(height);
  await waitFor(()=>doc().defaultView?.innerWidth===width&&doc().defaultView?.innerHeight===height,"Test viewport did not resize to "+width+"x"+height);
  await new Promise<void>(resolve=>doc().defaultView!.requestAnimationFrame(()=>doc().defaultView!.requestAnimationFrame(()=>resolve())));
 }
 async function captureViewport(frame:HTMLIFrameElement,doc:()=>Document,name:string,width:number,height:number){
  await resizePlayFrame(frame,doc,width,height);
  doc().defaultView!.scrollTo(0,0);await captureScene(doc(),"html",name+"-"+width+"x"+height);
 }
 async function trustedTouch(target:HTMLElement){
  if(!target.getClientRects().length)throw Error("Touch target is not rendered");
  target.setAttribute("data-test-user-gesture","touch");
  await waitFor(()=>!target.isConnected||!target.hasAttribute("data-test-user-gesture"),"Touch did not reach the browser");
 }
 async function trustedKey(target:HTMLElement,key:string){
  target.setAttribute("data-test-user-key",key);
  await waitFor(()=>!target.isConnected||!target.hasAttribute("data-test-user-key"),"Keyboard input did not reach the browser");
 }
 let stableTapSequence=0;
 async function trustedStableTap(target:HTMLElement){
  let clicked=false;
  const request="touch-stable:"+(++stableTapSequence);
  const label=target.getAttribute("aria-label")||target.textContent?.trim()||target.tagName;
  const onClick=(event:Event)=>{if(event.isTrusted)clicked=true;};
  target.addEventListener("click",onClick);
  target.setAttribute("data-test-user-gesture",request);
  try{await waitFor(()=>clicked,"Control did not receive a trusted tap: "+label+" at "+target.ownerDocument.defaultView?.innerWidth+"x"+target.ownerDocument.defaultView?.innerHeight);}
  finally{
   target.removeEventListener("click",onClick);
   if(target.getAttribute("data-test-user-gesture")===request)target.removeAttribute("data-test-user-gesture");
  }
 }
 function visibleHit(doc:Document,el:HTMLElement){
  const r=el.getBoundingClientRect(),win=doc.defaultView!;
  return r.width>=43.5&&r.height>=43.5&&r.top>=0&&r.left>=0&&r.bottom<=win.innerHeight&&r.right<=win.innerWidth&&!!doc.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest("button")?.isSameNode(el);
 }
 await test("GX04 P0: sticky safe-area sheets, trusted touch and Escape keep the draft and restore focus",()=>withPlay(async(frame,doc)=>{
  await prepareCanvas(doc);
  const entry=()=>doc().querySelector<HTMLElement>('[data-direct-cell="6,1"]')!;
  click(doc(),/^Pieza Cristal$/);await gestureClick(doc(),/^Colocar o retirar pieza 6,1$/);
  const draft=entry().getAttribute("aria-description");
  if(!draft?.endsWith("arriba"))throw Error("Fixture draft was not placed");
  for(const [width,height] of [[320,568],[390,844],[667,375],[768,1024],[1024,768],[1280,800]] as const){
   await resizePlayFrame(frame,doc,width,height);
   for(const kind of ["help","settings"]){
    const opener=await waitFor(()=>button(doc(),kind==="help"?/^Ayuda$/:/^Configuración$/),"Sheet opener unavailable at "+width+"x"+height+": "+kind);
    await trustedStableTap(opener);
    const sheet=await waitFor(()=>doc().querySelector<HTMLDialogElement>('[data-gx4-sheet="'+kind+'"]:modal'),"Sheet never entered the top layer at "+width+"x"+height+": "+kind);
    const close=sheet.querySelector<HTMLButtonElement>("header button")!;
    await waitFor(()=>doc().activeElement===close&&visibleHit(doc(),close),"Close not visible/focused at "+width+"x"+height);
    sheet.scrollTop=sheet.scrollHeight;
    await new Promise<void>(resolve=>doc().defaultView!.requestAnimationFrame(()=>resolve()));
    if(!visibleHit(doc(),close))throw Error("Sticky close scrolled away at "+width+"x"+height);
    if(width===667&&kind==="settings")await captureScene(doc(),'[data-gx4-sheet="settings"]','p1-gx04-settings-landscape');
    if(width===1280)await trustedKey(close,"Escape");else await trustedStableTap(close);
    await waitFor(()=>!sheet.isConnected&&doc().activeElement===opener,"Closing sheet failed or lost focus");
    if(entry().getAttribute("aria-description")!==draft||!doc().querySelector('[data-max-draft="true"]'))throw Error("Opening/closing sheet reset the draft");
   }
  }
  await resizePlayFrame(frame,doc,390,844);
  const disclosure=[...doc().querySelectorAll<HTMLElement>(".direct-utilities summary")].find(e=>e.textContent==="Ayuda de Max")!;
  await trustedTouch(disclosure);
  const close=await waitFor(()=>button(doc(),/^Cerrar ayuda de Max$/),"Max help close missing");
  await trustedTouch(close);await waitFor(()=>!disclosure.closest("details")?.open&&doc().activeElement===disclosure,"Max help trapped the touch or lost focus");
  if(entry().getAttribute("aria-description")!==draft)throw Error("Max help reset the board");
  await trustedTouch(button(doc(),/^Volver al territorio$/)!);
  const warning=await waitFor(()=>doc().querySelector("dialog[open]"),"Dirty exit did not request confirmation");
  await trustedTouch(button(doc(),/^Seguir con Max$/)!);await waitFor(()=>!warning.isConnected||!warning.hasAttribute("open"),"Could not cancel exit");
  if(entry().getAttribute("aria-description")!==draft)throw Error("Cancelling exit reset the draft");
 }));
 await test("GX04 P0: native C03 and Nova aid return through their real entry without undoing held state",()=>withPlay(async(frame,doc)=>{
  frame.width="390";frame.height="844";await delay(180);
  click(doc(),/Nueva travesía.*Espiral/i);
  await openWorldAdventure(doc,"max");
  await waitNode(doc,"N1");click(doc(),/^Activar Visión de Patrones$/);
  await waitFor(()=>doc().querySelector('[data-max-c03-step="A"]'),"C03 missing");
  const read=()=>db.narrativeProgress.where("slotId").equals("slot_1").filter(r=>r.adventureId.includes("max")).first();
  const guide=button(doc(),/^Mostrar guía de Max$/)!;
  await trustedTouch(guide);
  const open=await waitFor(()=>doc().querySelector("[data-c03-guided]"),"The guide was not shown after A2");
  const before=JSON.stringify(await read());
  if(!(await read())?.maxC03?.guided.includes("A"))throw Error("No committed C03 A2");
  await trustedTouch(button(doc(),/^Cerrar guía de Max$/)!);await waitFor(()=>!open.isConnected&&doc().activeElement===guide,"C03 close did not restore focus");
  if(JSON.stringify(await read())!==before)throw Error("C03 close changed persistence");
  await trustedTouch(guide);await waitFor(()=>doc().querySelector("[data-c03-guided]"),"C03 could not reopen");
  if(JSON.stringify(await read())!==before)throw Error("Reopening known C03 help changed persistence");
  click(doc(),/^Volver al territorio$/);await waitFor(()=>doc().querySelector('[data-ux3-screen="territory"][data-territory="max"]'),"Wrong Max return");
  click(doc(),/^Volver al mapa del Nexo$/);await ensureMap(doc);
  click(doc(),/^Explorar con Max o Nova$/);await waitFor(()=>button(doc(),/^Elegir a Nova$/),"Nova selection did not load");
  click(doc(),/^Elegir a Nova$/);
  await waitFor(()=>doc().querySelector('[data-exploration-companion="Nova"]'),"Nova was not selected");
  await goToTarget(doc);
  click(doc(),/^Investigar relé$/);await waitFor(()=>button(doc(),/^Abrir relé de Nova$/),"Relay portal did not become available");click(doc(),/^Abrir relé de Nova$/);
  await waitFor(()=>button(doc(),/^Investigar la conexión$/),"Nova story did not open");click(doc(),/^Investigar la conexión$/);
  await waitFor(()=>doc().querySelector('[data-nova-node="N2"]'),"Nova N2 unavailable");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  const scan=button(doc(),/^Ver conexiones$/)!;await trustedTouch(scan);
  await waitFor(()=>doc().querySelector("[data-tech-scan]"),"Nova aid missing");
  const ledger=JSON.stringify(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]));
  await trustedTouch(button(doc(),/^Cerrar pista de Nova$/)!);
  await waitFor(()=>!doc().querySelector("[data-tech-scan]")&&doc().activeElement===scan,"Nova aid closure lost focus");
  if(!doc().querySelector('[data-nova-selected="stabilize_core"]')||JSON.stringify(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))!==ledger)throw Error("Nova closing changed saved action or A2");
  click(doc(),/^Volver a la Ciudadela$/);
  await waitFor(()=>doc().querySelector('[data-exploration-companion="Nova"] [data-exploration-origin="2,0"]')&&button(doc(),/^Abrir relé de Nova$/),"Nova return changed companion, point or investigation");
 }));
 await test("GX04 P1b Nova: direct touch, distinct faults, confirmed signal, undo/reset and contextual A2",()=>withPlay(async(frame,doc)=>{
  frame.width="390";frame.height="844";await delay(130);
  try{
   await mediaPreference(frame,true);
   await startNova(doc);
   const device=(id:string)=>doc().querySelector<HTMLButtonElement>('[data-nova-module="'+id+'"]')!;
   const context=()=>doc().querySelector(".nova-inspect")?.textContent??"";
   const activeEdges=()=>doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length;
   const station=async(id:string)=>{
    await trustedTouch(device(id));
    await waitFor(()=>doc().querySelector('[data-nova-travel="ARRIVED"] [data-device-context="'+id+'"]'),"Touch did not inspect "+id);
   };
   const check=async()=>await trustedTouch(button(doc(),/^Activar dispositivo$/)!);
   const waitFault=async(text:string)=>await waitFor(()=>context().includes(text)&&doc().querySelector('[data-relay-outcome="INSUFFICIENT"]'),"Specific fault missing: "+text);
   if(!doc().querySelector(".nova-intro")?.textContent?.includes("iluminar la Ciudadela")||!doc().querySelector(".nova-signal-key"))throw Error("Nova goal or signal key missing");
   const first=JSON.stringify(await novaSaved());
   await station("calibrate_emitter");await check();await waitFault("entrada necesaria");
   await captureScene(doc(),".nova-relay","gx04-p1b-nova-390-blocked");
   await station("channel_b");await check();await waitFault("no recibe señal en su entrada");
   if(await db.variantLedger.count()||activeEdges()||doc().querySelector("[data-relay-wire]")||JSON.stringify(await novaSaved())!==first)throw Error("Independent attempts revealed the guide or wrote a connection");
   await station("stabilize_core");await check();await waitFor(()=>device("stabilize_core").dataset.connectionState==="connected","Core touch not committed");
   await station("channel_b");await check();await waitFor(()=>activeEdges()===1,"Confirmed channel was not lit");
   const flow=doc().querySelector('[data-relay-wire][data-powered="true"]')!;
   if(doc().defaultView!.getComputedStyle(flow).animationName!=="none")throw Error("Signal animated with reduced motion");
   const viewport=doc().querySelector<HTMLElement>(".n2-art-view")!;
   if(viewport.scrollLeft||viewport.scrollTop)throw Error("Focus scrolled the clipped circuit camera");
   await assertNovaClear(doc);
   await captureScene(doc(),".nova-relay","gx04-p1b-nova-390-flow");
   await trustedTouch(button(doc(),/^Deshacer$/)!);
   await waitFor(()=>!activeEdges()&&doc().querySelector(".nova-circuit-change")?.textContent?.includes("desconectado"),"Undo did not show which confirmed connection changed");
   if(device("stabilize_core").dataset.connectionState!=="connected")throw Error("Undo disconnected more than the last confirmed device");
   await station("calibrate_emitter");await check();await waitFault("entrada necesaria");
   const scan=button(doc(),/^Ver conexiones$/)!;
   await trustedTouch(scan);await waitFor(()=>doc().querySelector("[data-tech-scan]"),"A2 did not open");
   const ledger=JSON.stringify(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]));
   if(!JSON.parse(ledger)?.everRevealedA2||doc().querySelectorAll("[data-relay-wire]").length!==4)throw Error("A2 topology not backed by saved assistance");
   await trustedTouch(button(doc(),/^Cerrar pista de Nova$/)!);
   await waitFor(()=>!doc().querySelector("[data-tech-scan],[data-relay-wire]")&&doc().activeElement===scan,"Closing scan did not hide guided-only traces or return focus");
   await trustedTouch(button(doc(),/^Reiniciar relé$/)!);
   await waitFor(()=>!doc().querySelector("[data-nova-selected]")&&doc().querySelector(".nova-circuit-change")?.textContent?.includes("Todos los dispositivos están apagados"),"Reset did not turn signals off or explain the change");
   if(JSON.stringify(await db.variantLedger.get(["slot_1","var.nova.relay_initial"]))!==ledger||await db.evidenceRecords.count()||await db.characterProgress.count())throw Error("Presentation modified assistance history or gave unapproved merit");
  }finally{await mediaPreference(frame,false);}
 }));
 await test("GX04 P1c exploration: mobile orientation, optional signs, valid entry and unchanged save",()=>withPlay(async(frame,doc)=>{
  await newExploration(doc);
  await trustedTouch(button(doc(),/^Cerrar controles$/)!);
  const terrain=()=>maxScene(doc);
  const objective=()=>terrain().querySelector<HTMLElement>("[data-campo-next]")!;
  const progress=async()=>JSON.stringify([await db.narrativeProgress.toArray(),await db.evidenceRecords.toArray(),await db.characterProgress.toArray(),await db.variantLedger.toArray()]);
  const before=await progress();
  for(const [width,height] of [[320,568],[390,844],[667,375],[768,1024],[1280,800]]){
   frame.width=String(width);frame.height=String(height);await delay(130);
   const d=doc(),r=objective().getBoundingClientRect();
   if(!r.width||r.left<0||r.top<0||r.right>width||r.bottom>height||d.defaultView!.getComputedStyle(objective()).pointerEvents!=="none")throw Error("Max objective is off-screen or obstructs touch at "+width+"x"+height);
   if(objective().dataset.campoNext!=="Sendero"||!objective().textContent?.includes("abrir la aventura de Max")||button(d,/Entrar en aventura de Max/))throw Error("Max entry has no goal or an early portal");
   if(width===390&&!objective().querySelector('[data-campo-direction="derecha"]'))throw Error("Max narrowed viewport lacks off-screen direction");
   for(const label of terrain().querySelectorAll(".gx4-trail-marker b")){
    const marker=label.getBoundingClientRect();if(marker.left<0||marker.right>width||marker.top<0||marker.bottom>height)throw Error("Campo waypoint label is clipped");
   }
   if(width===390||width===667)await captureViewport(frame,doc,"gx04-p1c-campo-orientation",width!,height!);
  }
  await reachMax(doc,"Sendero","150.000,155.000");
  await waitFor(()=>objective().dataset.campoNext==="Claro","Terrain guide did not follow confirmed progress");
  await reachMax(doc,"Claro","228.000,144.000");
  await waitFor(()=>objective().dataset.campoNext==="Núcleo","Terrain guide missed the nucleus");
  await reachMax(doc,"Núcleo","250.000,83.000");
  await waitFor(()=>objective().dataset.campoNext==="Activar el núcleo","Terrain guide offered no local action");
  const core=button(doc(),/^Activar núcleo$/)!;
  let received=0;
  const observeCore=(e:MouseEvent)=>{if(e.isTrusted)received++;};
  core.addEventListener("click",observeCore,true);
  try{await trustedTouch(core);await waitFor(()=>received===1,"The core did not receive one trusted activation");}
  finally{core.removeEventListener("click",observeCore,true);}
  await waitFor(()=>objective().dataset.campoNext==="Entrar en la aventura"&&button(doc(),/Entrar en aventura de Max/),"Existing portal did not open at the nucleus");
  if(await progress()!==before)throw Error("World guidance gave durable progress");
  frame.width="390";frame.height="844";await delay(150);
  await trustedTouch(button(doc(),/^Elegir a Nova$/)!);
  const nova=()=>doc().querySelector<HTMLElement>('[data-exploration-companion="Nova"]')!;
  await waitFor(()=>nova()?.querySelector(".gx4-nova-exploration-objective")?.textContent?.includes("Encuentra el relé"),"Nova entered without a goal");
  const suggested=Array.from(nova().querySelectorAll('[data-gx4-route-suggestion="true"] button'));
  if(suggested.length!==2||button(doc(),/^Investigar relé$/)||suggested.some(e=>!e.getAttribute('aria-description')?.includes('te acerca al relé')))throw Error("Suggested routes must be optional and understandable to assistive technology");
  if(nova().querySelector('[data-gx4-route-suggestion="true"] button:not([aria-label])'))throw Error("Route cue replaced the accessible place name");
  await captureViewport(frame,doc,"gx04-p1f-nova-orientation",390,844);
  await goToTarget(doc);
  await trustedKey(button(doc(),/^Investigar relé$/)!,"Enter");
  const open=await waitFor(()=>button(doc(),/^Abrir relé de Nova$/),"Existing relay portal did not become available");
  await waitFor(()=>doc().activeElement===open,"Keyboard focus lost when the Investigate button was replaced");
  if(button(doc(),/^Investigar relé$/)||await progress()!==before)throw Error("Nova left duplicate action or granted progress");
  await trustedTouch(open);
  await waitFor(()=>doc().querySelector('[data-nova-node="N1"]'),"Relay story entrance missing");
  await trustedTouch(button(doc(),/^Volver a la Ciudadela$/)!);
  await waitFor(()=>nova()?.querySelector('[data-exploration-origin="2,0"]')&&button(doc(),/^Abrir relé de Nova$/),"Returned to the wrong site or lost interaction context");
 }));
 await test("GX04 P1d V2: a fresh collection and direct adventure show the same qualitative learning, no Syn mechanic",()=>withPlay(async(frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"Fresh slot missing");
  click(doc(),/Nueva travesía.*Espiral/i);
  await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"World unavailable");
  const snapshot=async()=>JSON.stringify([await db.evidenceRecords.toArray(),await db.characterProgress.toArray(),await db.competencyProgress.toArray(),await db.variantLedger.toArray(),await db.pendingPresentations.toArray()]);
  const read=()=>doc().querySelector<HTMLDetailsElement>('[data-gx4-learning-v2="true"]')!;
  const check=(allow?:number)=>{
   const p=read(),seq=p.querySelector(".gx3-milestones")!,syn=p.querySelector('[data-learning-dimension="syn"]')!;
   if(!syn?.textContent?.includes("No interviene en la evolución")||seq.contains(syn)||syn.querySelector("button,meter,progress,[role=progressbar],[data-accredited]")||p.querySelectorAll(".gx4-learning-pair [data-learning-dimension]").length!==2)throw Error("Syn not separate or appears to grant progress");
   if(!p.querySelector('[data-learning-next]')||p.querySelectorAll('li[data-accredited]').length!==3||p.querySelectorAll('li[data-accredited="true"]').length!==(allow??0))throw Error("Qualitative milestones do not reflect the saved record");
  };
  await openCollection(doc);assertCollection(doc(),1,false);
  const baseline=await snapshot();check();
  if(!read().querySelector('[data-learning-next="understand"]'))throw Error("Fresh player lacks a next objective");
  for(const [w,h] of [[320,568],[390,844],[768,1024],[1280,800]]){
   frame.width=String(w);frame.height=String(h);await delay(130);
   const panel=read(),r=panel.getBoundingClientRect();
   if(r.left<0||r.right>doc().documentElement.clientWidth+1||panel.scrollWidth>panel.clientWidth+1)throw Error("Learning panel overflows at "+w);
   const close=button(doc(),/^Cerrar aprendizaje$/)!;
   if(close.getBoundingClientRect().height<43.5)throw Error("Learning close below touch target size");
   if(w===390||w===1280)await captureScene(doc(),'[data-gx4-learning-v2="true"]','gx04-p1d-fresh-'+w);
  }
  const summary=read().querySelector("summary")!;
  await trustedKey(button(doc(),/^Cerrar aprendizaje$/)!,"Escape");
  await waitFor(()=>!read().open&&doc().activeElement===summary,"Learning panel closed without restoring focus");
  await trustedKey(summary,"Enter");await waitFor(()=>read().open,"Learning did not reopen from keyboard");
  if(await snapshot()!==baseline)throw Error("Opening the collection granted credit");
  await openWorldAdventure(doc,"max");await waitNode(doc,"N1");
  click(doc(),/Activar Visión de Patrones/);await waitNode(doc,"N2");
  const v=await waitFor(()=>read(),"Direct adventure missing the existing learning view");
  if(v.open||doc().querySelectorAll('[data-gx4-learning-v2="true"]').length!==1)throw Error("Learning blocks play or is duplicated");
  const beforePanel=await snapshot();
  await trustedKey(v.querySelector("summary")!,"Enter");await waitFor(()=>v.open,"Direct learning view did not open");check();
  if(await snapshot()!==beforePanel)throw Error("The direct learning view changed progress");
  await trustedKey(button(doc(),/^Cerrar aprendizaje$/)!,"Escape");
  await waitFor(()=>!v.open&&doc().activeElement===v.querySelector("summary"),"Direct view traps focus");
 }));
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
  await trustedTouch(cell()!);
  const tools=await waitFor(()=>doc().querySelector<HTMLElement>('.gx4-piece-tools[data-shown="true"]'),"Native touch did not open piece actions");
  if(!cell()?.getAttribute("aria-description")?.endsWith("abajo"))throw Error("Touch selection changed piece orientation");
  await trustedTouch(tools.querySelector<HTMLButtonElement>('[aria-label="Girar pieza 90 grados"]')!);
  await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("izquierda"),"Context rotate did not turn the selected piece");
  await key("Delete");await waitFor(()=>cell()?.getAttribute("aria-description")==="Casilla libre","Delete did not remove");
  click(doc(),/Deshacer pieza/);await waitFor(()=>cell()?.getAttribute("aria-description")?.endsWith("izquierda"),"Undo lost orientation");
  const win=doc().defaultView as Window & typeof globalThis,dt=new win.DataTransfer();
  const palette=doc().querySelector('[aria-label="Pieza Filamento"]')!;
  palette.dispatchEvent(new win.DragEvent("dragstart",{bubbles:true,cancelable:true,dataTransfer:dt}));
  const free=doc().querySelector('[data-direct-cell="5,2"]')!;
  free.dispatchEvent(new win.DragEvent("drop",{bubbles:true,cancelable:true,dataTransfer:dt}));
  await waitFor(()=>free.getAttribute("aria-description")?.startsWith("Filamento"),"Palette drag did not place");
  free.dispatchEvent(new win.MouseEvent("contextmenu",{bubbles:true,cancelable:true}));
  await waitFor(()=>doc().querySelector('.gx4-piece-tools')&&free.getAttribute("aria-pressed")==="true","Right click did not open non-destructive actions");
  click(doc(),/^Retirar pieza$/);await waitFor(()=>free.getAttribute("aria-description")==="Casilla libre","Explicit removal did not remove");
  if(await db.evidenceRecords.count()||await db.variantLedger.count())throw Error("Direct edits wrote learning records");
 }));
 await test("GX04 P1 Max: native hold and drag keep course state, with explicit movement and Undo",()=>withPlay(async(frame,doc)=>{
  await resizePlayFrame(frame,doc,768,1024);
  await prepareCanvas(doc);
  const cell=(id:string)=>doc().querySelector<HTMLButtonElement>('[data-direct-cell="'+id+'"]')!;
  async function gesture(target:HTMLElement,value:string){target.setAttribute("data-test-user-gesture",value);await waitFor(()=>!target.hasAttribute("data-test-user-gesture"),"No touch: "+value);}
  click(doc(),/^Pieza Cristal$/);await trustedTouch(cell("6,1"));
  await waitFor(()=>cell("6,1").getAttribute("aria-description")?.endsWith("arriba"),"Initial touch did not place piece");
  await gesture(cell("6,1"),"touch-hold");
  await waitFor(()=>doc().querySelector('.gx4-piece-tools[data-shown="true"]'),"Hold did not open actions");
  const box=doc().querySelector('.gx4-piece-tools')!.getBoundingClientRect(),item=cell("6,1").getBoundingClientRect();
  if(box.bottom>item.top&&box.top<item.bottom)throw Error("Context actions cover their own piece");
  await gesture(cell("6,1"),"touch-move:6,2");
  await waitFor(()=>cell("6,2").getAttribute("aria-description")?.endsWith("arriba")&&cell("6,1").getAttribute("aria-description")==="Casilla libre","Drag lost orientation or failed to move");
  const undo=await waitFor(()=>{
   const menu=doc().querySelector<HTMLElement>('.gx4-piece-tools[data-shown="true"]');
   if(!menu||cell("6,2").getAttribute("aria-controls")!==menu.id)return null;
   return menu.querySelector<HTMLButtonElement>('[aria-label="Deshacer desde la pieza"]:not(:disabled)');
  },"Undo was not ready on the moved piece");
  await trustedStableTap(undo);
  await waitFor(()=>cell("6,1").getAttribute("aria-description")?.endsWith("arriba")&&cell("6,2").getAttribute("aria-description")==="Casilla libre","Context Undo did not restore the piece and free the destination");
  await trustedTouch(cell("6,1"));await trustedTouch(button(doc(),/^Mover pieza$/)!);
  await trustedTouch(cell("6,2"));
  await waitFor(()=>cell("6,2").getAttribute("aria-description")?.endsWith("arriba"),"Alternative tap-to-move failed");
  await trustedTouch(cell("5,2"));await waitFor(()=>cell("5,2").hasAttribute("aria-pressed"),"Occupied fixture missing");
  const snapshot=()=>[cell("6,2").getAttribute("aria-description"),cell("5,2").getAttribute("aria-description")].join("|");
  const before=snapshot();await gesture(cell("6,2"),"touch-move:5,2");
  await waitFor(()=>doc().querySelector('.gx4-piece-status')&&snapshot()===before,"Invalid drop changed an occupied cell or its source");
  for(const [width,height] of [[390,844],[667,375],[768,1024],[1024,768],[1280,800]]){
   frame.width=String(width);frame.height=String(height);await delay(155);
   await trustedKey(cell("6,2"),"Shift+F10");
   const selected=await waitFor(()=>doc().querySelector<HTMLElement>('.gx4-piece-tools[data-shown="true"]'),"Keyboard menu was hidden at "+width);
   await waitFor(()=>selected.contains(doc().activeElement),"Keyboard did not enter piece actions at "+width);
   const active=doc().activeElement as HTMLElement;
   if(!visibleHit(doc(),active))throw Error("Piece action is clipped or blocked at "+width);
   const a=selected.getBoundingClientRect(),b=cell("6,2").getBoundingClientRect();
   if(a.top<b.bottom&&a.bottom>b.top&&a.left<b.right&&a.right>b.left)throw Error("Menu intersects its own piece at "+width);
   if(width===390){
    const copy=doc().querySelector<HTMLElement>('.gx4-instruction-touch')!;
    if(!copy.textContent?.includes("toca Mover")||!copy.textContent.includes("casilla libre")||doc().defaultView!.getComputedStyle(copy).display==="none")throw Error("The visible touch instruction fails to explain the full movement");
   }
   if(width===667||width===768)await captureScene(doc(),'.gx4-piece-tools','p1-gx04-context-'+width+'x'+height);
   await trustedKey(active,"Escape");
   await waitFor(()=>!selected.isConnected&&doc().activeElement===cell("6,2"),"Escape did not restore the piece focus");
  }
  if(await db.evidenceRecords.count()||await db.variantLedger.count())throw Error("A0 manipulation wrote learning state");
  frame.width="768";frame.height="1024";await delay(160);
  await trustedKey(cell("6,2"),"Shift+F10");
  await waitFor(()=>doc().querySelector('.gx4-piece-tools[data-shown="true"]'),"Menu missing for tablet evidence");
  await captureViewport(frame,doc,"gx04-p1-max-context",768,1024);
 }));
 await test("GX04 P1 Max: context hints use saved R1 diagnostics without revealing A2",()=>withPlay(async(frame,doc)=>{
  frame.width="390";frame.height="844";await delay(140);
  await prepareCanvas(doc);
  click(doc(),/^Comprobar equilibrio$/);
  await waitFor(()=>doc().querySelector('.feedback--primary')?.textContent?.includes('aún no tenga pareja'),"A0 missed-piece feedback unavailable");
  const entry=()=>db.variantLedger.get(["slot_1","var.max.construction_1"]);
  const ledger=await entry();if(ledger?.activeRunMaxAssistance!=="A0"||ledger.everRevealedA2)throw Error("A0 feedback wrote an aid or revealed the answer");
  const summary=Array.from(doc().querySelectorAll<HTMLElement>('.direct-utilities summary')).find(e=>e.textContent==='Ayuda de Max')!;
  await trustedTouch(summary);
  const guide=button(doc(),/^Pista de Max$/)!;
  await trustedTouch(guide);
  await waitFor(()=>doc().querySelector('.direct-help [role="status"]')?.textContent?.includes('aún no tenga pareja'),"A1 did not reuse the committed diagnostic");
  if((await entry())?.activeRunMaxAssistance!=="A1"||(await entry())?.everRevealedA2||doc().querySelector('.story-guide-ghost'))throw Error("A1 had wrong assistance or showed answers");
  await trustedTouch(button(doc(),/^Mostrar guía de Max$/)!);
  await waitFor(()=>doc().querySelector('.story-guide-ghost'),"A2 did not reveal the existing render guide");
  if(!(await entry())?.everRevealedA2)throw Error("A2 solution appeared before the write");
  await trustedTouch(button(doc(),/^Ocultar marcas de la guía$/)!);
  await waitFor(()=>!doc().querySelector('.story-guide-ghost'),"Hiding A2 left marks visible");
  if(!(await entry())?.everRevealedA2)throw Error("Hiding A2 cleared its learning consequences");
 }));
 await test("P0-02 AC-02 / GX04 P1e: replay resumes validated Max and Nova without changing merit or other slots",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  const {activateSlot,exportSlotBackup,importSlotBackupSafely}=await import('../src/storage/db');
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
  const replay=async(hero:"max"|"nova")=>enterReplay(doc,hero);
  await replay("max");
  (await waitFor(()=>button(doc(),/^Activar Visión de Patrones$/),"Max replay entry is not ready")).click();
  const press=async(q:string)=>{const b=await waitFor(()=>doc().querySelector<HTMLButtonElement>(q),"Missing replay control "+q);b.click();};
  await press('[data-c03-choice="1"]');await waitFor(()=>button(doc(),/^Siguiente$/),"A replay failed");click(doc(),/^Siguiente$/);
  await press('[data-c03-piece="3:0"]');await waitFor(()=>button(doc(),/^Siguiente$/),"B replay failed");click(doc(),/^Siguiente$/);
  await waitFor(()=>doc().querySelector('[data-max-c03-step="C"]'),"C phase not committed");
  const cp=async(adventureId:string)=>{const row=await db.replayCheckpoints.get([slot,adventureId]);return row&&"cursor" in row?row.cursor:null;};
  const beforeC=await cp(c.bundle.adventure.id);
  if(beforeC?.kind!=="c03"||beforeC.step!=="C"||beforeC.confirmed)throw Error("C starting cursor not persisted");
  await press('[data-c03-movable]');await press('[data-c03-cell="4:0"]');
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)') as typeof db;
  const failReplay=()=>{throw Error("Synthetic practice checkpoint failure");};
  frameDb.replayCheckpoints.hook("updating",failReplay);
  try{
   click(doc(),/^Comprobar reflejo$/);await waitFor(()=>doc().querySelector('[role="alert"]')?.textContent?.includes("No se ha podido guardar la práctica"),"Failed replay write not reported");
   if(doc().querySelector('[data-practice-saved]')||JSON.stringify(await cp(c.bundle.adventure.id))!==JSON.stringify(beforeC))throw Error("Replay celebrated before commit");
  }finally{frameDb.replayCheckpoints.hook("updating").unsubscribe(failReplay);}
  click(doc(),/^Comprobar reflejo$/);await waitFor(()=>doc().querySelector('[data-practice-saved]'),"C replay result not saved");
  const confirmedC=await cp(c.bundle.adventure.id);
  if(confirmedC?.kind!=="c03"||confirmedC.step!=="C"||!confirmedC.confirmed||await db.replayCheckpoints.count()!==1)throw Error("Replay checkpoint not atomic or unbounded");
  if(before!==await snapshot())throw Error("Max replay changed canonical narrative, credit, ledger, memory or other slot");
  click(doc(),/^Volver a Mis aventuras$/);await waitFor(()=>doc().querySelector('[data-ux3-screen="adventures"]'),"Replay did not return to the active adventure list");
  await replay("max");
  await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelector('[data-practice-saved="C"]'),"Max did not resume its confirmed C result");
  await captureViewport(frame,doc,"gx04-p1e-max-reanudado",1280,800);
  click(doc(),/^Volver a Mis aventuras$/);await waitFor(()=>doc().querySelector('[data-ux3-screen="adventures"]'),"Max replay exit lost the route");
  await replay("nova");
  (await waitFor(()=>button(doc(),/^Investigar la conexión$/),"Nova replay entry is not ready")).click();
  await waitFor(()=>doc().querySelector('[data-nova-module="stabilize_core"]'),"Nova replay did not reopen the network");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await activateNova(doc,"Abrir canal B","channel_b");
  await waitFor(()=>button(doc(),/^Ver conexiones$/),"Nova replay controls did not settle");
  click(doc(),/^Ver conexiones$/);await waitFor(()=>doc().querySelector('[data-tech-scan]'),"Nova replay did not save help");
  const point=await cp(nova.adventureId);
  if(point?.kind!=="nova"||point.sequence.join()!=="stabilize_core,channel_b"||!point.guided)throw Error("Nova sequence or assistance was not committed");
  if(before!==await snapshot()||await db.replayCheckpoints.count()!==2)throw Error("Nova replay changed canonical state or another slot");
  click(doc(),/^Volver a Mis aventuras$/);await waitFor(()=>doc().querySelector('[data-ux3-screen="adventures"]'),"Nova replay exit lost catalog");
  const priorPage=doc();frame.contentWindow!.location.reload();
  await waitFor(()=>doc()!==priorPage,"Replay reload did not replace the page");
  await resumeWorld(doc);await catalog();
  await replay("nova");await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelectorAll('[data-relay-wire]').length===4,"Nova did not rehydrate the circuit and hint after reload");
  if(doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1||JSON.stringify(await cp(nova.adventureId))!==JSON.stringify(point))throw Error("Restored Nova signal is wrong or resume wrote a changed checkpoint");
  await captureViewport(frame,doc,"gx04-p1e-nova-reanudada",390,844);
  click(doc(),/^Volver a Mis aventuras$/);await waitFor(()=>doc().querySelector('[data-ux3-screen="adventures"]'),"Nova resume could not exit");
  const backup=await exportSlotBackup(slot,at);
  await db.replayCheckpoints.delete([slot,nova.adventureId]);
  await importSlotBackupSafely(backup,slot);
  await replay("nova");await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelectorAll('[data-relay-wire]').length===4,"Nova could not resume from restored backup");
  if(doc().querySelectorAll('[data-relay-wire][data-powered="true"]').length!==1||JSON.stringify(await cp(nova.adventureId))!==JSON.stringify(point))throw Error("Backup restored a different practice state");
  if((await db.narrativeProgress.get([slot,c.bundle.adventure.id]))?.visitedNodeIds?.filter(x=>x==="N2").length!==1)throw Error("C03 credit is not unique");
 }));
 async function enterReplay(doc:()=>Document,hero:"max"|"nova"){
  if(!doc().querySelector('[data-ux3-screen="adventures"]')){await ensureMap(doc);click(doc(),/Mis aventuras/);}
  await waitFor(()=>doc().querySelector('[data-adventure-card="'+hero+'"]')?.textContent?.includes("Completada"),"Completed seal absent for "+hero);
  const entry=await waitFor(()=>{const b=doc().querySelector<HTMLButtonElement>('[data-adventure-replay="'+hero+'"]');return b&&!b.disabled?b:null;},"Completed replay absent: "+hero);
  entry.click();
  await waitFor(()=>doc().querySelector('[data-adventure-practice="'+hero+'"]'),"Replay did not reopen "+hero);
 }
 async function exitReplay(doc:()=>Document){
  click(doc(),/^Volver a Mis aventuras$/);
  await waitFor(()=>doc().querySelector('[data-ux3-screen="adventures"]'),"Replay exit lost the catalog");
 }
 async function completeBothAdventures(guided=false){
  const {loadMaxStoryContent,openMaxStory,advanceMaxIntro,actMaxC03}=await import("../src/storage/max-story");
  const {openNovaStory}=await import("../src/storage/nova-story");
  const c=await loadMaxStoryContent(),at="2026-12-24T07:00:00Z",slot="slot_1";
  await openMaxStory(c,slot,at);await advanceMaxIntro(c,slot,at);
  if(guided){
   const hint=await actMaxC03(c,{slotId:slot,timestampIso:at,replay:false,replayRound:0,action:{kind:"hint",step:"A"}});
   if(!hint.accepted)throw Error("Fixture guide did not save");
  }
  for(const answer of [{step:"A",choice:0},{step:"B",point:{x:3,y:0}},{step:"C",point:{x:4,y:0}}] as const){
   const earned=await actMaxC03(c,{slotId:slot,timestampIso:at,replay:false,replayRound:0,action:{kind:"answer",answer,eventId:crypto.randomUUID()}});
   if(!earned.accepted)throw Error("Fixture did not earn C03 credit");
  }
  const saved=(await openMaxStory(c,slot,at)).narrative;
  await db.narrativeProgress.put({...saved,status:"COMPLETED",currentNodeId:"N5",visitedNodeIds:[...new Set([...(saved.visitedNodeIds??[]),"N3","N4","N5"])]});
  const nova=(await openNovaStory(slot)).narrative;
  await db.narrativeProgress.put({...nova,status:"COMPLETED",currentNodeId:"N4",visitedNodeIds:["N1","N2","N3","N4"]});
  return c;
 }
 async function openMaxAtC(doc:()=>Document){
  await enterReplay(doc,"max");
  const press=async(q:string)=>{
   const b=await waitFor(()=>doc().querySelector<HTMLButtonElement>(q+":not(:disabled)"),"Missing replay control "+q);b.click();
  };
  // The shell can mount before IndexedDB reopens the point. Wait for either playable path.
  const entry=await waitFor(()=>doc().querySelector('[data-max-c03-step="C"]')?"resumed":button(doc(),/^Activar Visión de Patrones$/),"Neither the saved C phase nor the new replay entry opened",20000);
  if(entry==="resumed")return press;
  entry.click();
  await press('[data-c03-choice="1"]');await waitFor(()=>button(doc(),/^Siguiente$/),"A replay failed");click(doc(),/^Siguiente$/);
  await press('[data-c03-piece="3:0"]');await waitFor(()=>button(doc(),/^Siguiente$/),"B replay failed");click(doc(),/^Siguiente$/);
  await waitFor(()=>doc().querySelector('[data-max-c03-step="C"]'),"C phase not committed");
  return press;
 }
 async function novaCheckpoint(){const {REPLAY_STORIES}=await import("../src/storage/adventure-replay");const row=await db.replayCheckpoints.get(["slot_1",REPLAY_STORIES.Nova]);return row&&"cursor" in row?row:null;}
 async function openNovaPractice(doc:()=>Document){
  await enterReplay(doc,"nova");
  const entry=await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova replay entry missing: "+(doc().querySelector("[data-adventure-practice]")?.textContent??"no practice"),20000);
  entry.click();
  await waitFor(()=>doc().querySelector('[data-nova-module="stabilize_core"]'),"Nova practice did not open");
 }
 async function storedTables(exact=false){
  return JSON.stringify(await Promise.all(db.tables.map(table=>table.toArray().then(rows=>rows.map(row=>{
   if(exact||table.name!=="saveSlots")return row;
   const {lastActiveAtIso:_,...saved}=row as {lastActiveAtIso?:string};return saved;
  })))));
 }
 await test("TC-083: a stored trial changes the displayed form without rewriting the historic grant",()=>withPlay(async(_frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  const content=await completeBothAdventures();
  const {JourneyEventSchema}=await import("@sylzei/content-schemas");
  const {loadWorldProgress}=await import("../src/screens/ux3/progress");
  const {readMaxFormName,openMaxStory}=await import("../src/storage/max-story");
  const when="2026-12-26T12:00:00.000Z";
  const before=await db.characterProgress.get(["slot_1","char.max"]);
  if(before?.currentFormTier!==1)throw Error("Fixture had already earned a legacy form");
  const trial=JourneyEventSchema.parse({eventId:"form.trial",slotId:"slot_1",characterId:"char.max",kind:"GREAT_TRIAL",toFormTier:2,
   meritKey:"trial.max.apprentice",assistance:"A0",timestampIso:when,localDay:"2026-12-26"});
  await db.journeyEvents.put(trial);
  const world=await loadWorldProgress("slot_1"),current=await readMaxFormName(content,"slot_1");
  const story=await openMaxStory(content,"slot_1",when);
  if(world.maxTier!==2||current!=="Aprendiz"||story.journey?.formTier!==2)throw Error("Readers ignored the canonical completed trial");
  await enterReplay(doc,"max");
  await waitFor(()=>doc().querySelector('[data-current-form]')?.textContent==="Forma actual: Aprendiz","Replay ignored the canonical form");
  if(JSON.stringify(await db.characterProgress.get(["slot_1","char.max"]))!==JSON.stringify(before))throw Error("A form read changed the historic grant");
 }));
 await test("GX04 P1e2 UI: a stale practice tab and a page open across an import cannot overwrite the confirmed point",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  const c=await completeBothAdventures();
  const {exportSlotBackup,importSlotBackupSafely}=await import("../src/storage/db");
  const maxPoint=async()=>{const row=await db.replayCheckpoints.get(["slot_1",c.bundle.adventure.id]);return row&&"cursor" in row?row:null;};
  const pressFirst=await openMaxAtC(doc);
  const second=document.createElement("iframe");
  second.src="/jugar";second.width="1024";second.height="768";document.body.append(second);
  const secondDoc=()=>second.contentDocument!;
  try{
   await waitFor(()=>secondDoc().querySelector("[data-world-slot]")||secondDoc().querySelector(".choice-card"),"Second tab did not load",18000);
   const pressSecond=await openMaxAtC(secondDoc);
   if(!secondDoc().querySelector('[data-replay-resume="resumed"]'))throw Error("Second tab did not resume the shared prefix");
   await pressFirst('[data-c03-movable]');await pressFirst('[data-c03-cell="4:0"]');
   click(doc(),/^Comprobar reflejo$/);
   await waitFor(()=>doc().querySelector('[data-practice-saved="C"]'),"First tab did not confirm C");
   const confirmed=await maxPoint();
   if(confirmed?.cursor.kind!=="c03"||!confirmed.cursor.confirmed)throw Error("First confirmation was not stored");
   await pressSecond('[data-c03-movable]');await pressSecond('[data-c03-cell="4:0"]');
   click(secondDoc(),/^Comprobar reflejo$/);
   await waitFor(()=>secondDoc().querySelector("[data-replay-conflict]"),"A stale practice tab overwrote the confirmed point");
   if(JSON.stringify(await maxPoint())!==JSON.stringify(confirmed))throw Error("Stale tab changed the confirmed practice");
   if(secondDoc().querySelector("[data-practice-saved]"))throw Error("Stale tab reported a saved result");
   click(secondDoc(),/^Abrir el punto guardado$/);
   await waitFor(()=>secondDoc().querySelector('[data-practice-saved="C"]')&&secondDoc().querySelector('[data-replay-resume="resumed"]'),"Explicit recovery did not reopen the confirmed point");
   if(secondDoc().querySelector("[data-replay-conflict]"))throw Error("Recovery left the conflict blocking the practice");
  }finally{second.remove();}
  await exitReplay(doc);
  await openNovaPractice(doc);
  click(doc(),/^Ver conexiones$/);
  await waitFor(()=>doc().querySelector("[data-tech-scan]"),"Nova guidance was not saved");
  const guided=await novaCheckpoint();
  if(!guided||guided.cursor.kind!=="nova"||!guided.cursor.guided)throw Error("Guidance was not committed before the import");
  const backup=await exportSlotBackup("slot_1","2026-12-24T08:00:00Z");
  await importSlotBackupSafely(backup,"slot_1");
  await inspectNova(doc,"Estabilizar núcleo","stabilize_core");
  click(doc(),/Activar dispositivo/);
  await waitFor(()=>doc().querySelector("[data-replay-conflict]"),"A page open across an import overwrote the restored slot");
  const restored=await novaCheckpoint();
  if(!restored||JSON.stringify(restored.cursor)!==JSON.stringify(guided.cursor))throw Error("Import conflict changed the restored practice: "+JSON.stringify(restored));
  await captureScene(doc(),"[data-replay-conflict]","gx04-p1e2-conflicto-importacion");
  click(doc(),/^Abrir el punto guardado$/);
  await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelectorAll("[data-relay-wire]").length===4,"Recovery did not reopen the imported practice");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Recovered practice could not continue");
  const resumed=await novaCheckpoint();
  if(!resumed||resumed.cursor.kind!=="nova"||resumed.cursor.sequence.join()!=="stabilize_core")throw Error("Recovered practice did not save the new step");
  const prior=doc();frame.contentWindow!.location.reload();
  await waitFor(()=>doc()!==prior,"Reload did not replace the practice page");
  await resumeWorld(doc);await enterReplay(doc,"nova");
  await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelector('[data-nova-selected="stabilize_core"]'),"Reload lost the confirmed practice");
 }));
 await test("GX04 P1e2 UI: Max C survives real reloads before and after confirming without restoring the draft",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  const c=await completeBothAdventures();
  const point=async()=>{const row=await db.replayCheckpoints.get(["slot_1",c.bundle.adventure.id]);return row&&"cursor" in row?row:null;};
  const press=await openMaxAtC(doc);
  const startC=await point();
  if(!startC||startC.cursor.kind!=="c03"||startC.cursor.step!=="C"||startC.cursor.confirmed)throw Error("C starting cursor not persisted");
  await press('[data-c03-movable]');await press('[data-c03-cell="4:0"]');
  if(doc().querySelector("[data-practice-saved]"))throw Error("An unchecked C draft was presented as saved");
  const firstPage=doc();frame.contentWindow!.location.reload();
  await waitFor(()=>doc()!==firstPage,"Reload did not replace the page");
  await resumeWorld(doc);await enterReplay(doc,"max");
  await waitFor(()=>doc().querySelector('[data-max-c03-step="C"]')&&doc().querySelector('[data-replay-resume="resumed"]'),"Reload lost the durable C pointer");
  if(doc().querySelector("[data-practice-saved]"))throw Error("Reload restored an unconfirmed draft as a saved result");
  const movable=doc().querySelector("[data-c03-movable]");
  if(!movable||movable.getAttribute("data-c03-cell")==="4:0")throw Error("Reload restored the unconfirmed draft placement");
  if(JSON.stringify(await point())!==JSON.stringify(startC))throw Error("Reload rewrote the practice checkpoint");
  await press('[data-c03-movable]');await press('[data-c03-cell="4:0"]');
  click(doc(),/^Comprobar reflejo$/);
  await waitFor(()=>doc().querySelector('[data-practice-saved="C"]'),"C was not confirmed");
  const confirmed=await point();
  const secondPage=doc();frame.contentWindow!.location.reload();
  await waitFor(()=>doc()!==secondPage,"Second reload did not replace the page");
  await resumeWorld(doc);await enterReplay(doc,"max");
  await waitFor(()=>doc().querySelector('[data-practice-saved="C"]')&&doc().querySelector('[data-replay-resume="resumed"]'),"Reload lost the confirmed C result");
  if(JSON.stringify(await point())!==JSON.stringify(confirmed))throw Error("Reload changed the confirmed C checkpoint");
  await captureViewport(frame,doc,"gx04-p1e2-max-c-reanudada",390,844);
 }));
 await test("GX04 P1e2 UI: a failed A2 in a saved replay reveals no guide and changes none of the eleven tables",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  await completeBothAdventures();
  await openNovaPractice(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Saved prefix missing");
  const before=await novaCheckpoint();
  if(!before||before.cursor.kind!=="nova"||before.cursor.guided)throw Error("Fixture checkpoint missing or already guided: "+JSON.stringify(before));
  const frameDb=await (frame.contentWindow as Window & typeof globalThis).eval('import("/src/storage/db.ts").then(m=>m.db)') as typeof db;
  const fail=()=>{throw Error("Synthetic guidance failure");};
  frameDb.replayCheckpoints.hook("updating",fail);
  const tablesBefore=await storedTables();
  try{
   click(doc(),/^Ver conexiones$/);
   await waitFor(()=>doc().querySelector('[role="alert"]')?.textContent?.includes("No se ha podido guardar la práctica"),"Failed guidance write not reported");
   if(doc().querySelector("[data-tech-scan]"))throw Error("A failed A2 still revealed the guide");
  }finally{frameDb.replayCheckpoints.hook("updating").unsubscribe(fail);}
  if(JSON.stringify(await novaCheckpoint())!==JSON.stringify(before))throw Error("Failed guidance changed the stored cursor or revision");
  const prior=doc();frame.contentWindow!.location.reload();
  await waitFor(()=>doc()!==prior,"Reload did not replace the page");
  await resumeWorld(doc);await enterReplay(doc,"nova");
  await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]'),"Replay did not reopen after the failed guidance");
  if(doc().querySelector("[data-tech-scan]"))throw Error("A failed A2 guide appeared after reopen");
  if(!doc().querySelector('[data-nova-selected="stabilize_core"]')||doc().querySelectorAll("[data-relay-wire]").length)throw Error("Reopen restored a different circuit or revealed the guide");
  if(JSON.stringify(await novaCheckpoint())!==JSON.stringify(before))throw Error("Reopen changed the cursor or its local revision");
  if(await storedTables()!==tablesBefore)throw Error("Failed guidance or reopen changed one of the eleven tables");
 }));
 await test("AC-132: leaving the replacement choice without selecting preserves the practice",()=>withPlay(async(_frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  await completeBothAdventures();
  const {openReplay,saveReplayCheckpoint,replayCursorAt}=await import("../src/storage/adventure-replay");
  const challenge={hero:"Nova" as const,destination:1};
  const opened=await openReplay("slot_1",challenge,null);
  await saveReplayCheckpoint("slot_1",challenge,null,replayCursorAt("N2",challenge,null,false),opened.expected);
  const before=JSON.stringify(await novaCheckpoint());
  await enterReplay(doc,"nova");
  await waitFor(()=>doc().querySelector('[data-replay-other-journey="reto"]'),"Starting a different practice never offered a choice");
  if(button(doc(),/^Investigar la conexión$/))throw Error("New practice was playable while the choice was open");
  await exitReplay(doc);
  if(JSON.stringify(await novaCheckpoint())!==before)throw Error("Closing the choice replaced the previous save");
  await enterReplay(doc,"nova");
  await waitFor(()=>button(doc(),/^Empezar aquí$/),"Choice did not reappear");
  click(doc(),/^Empezar aquí$/);
  await waitFor(()=>button(doc(),/^Investigar la conexión$/),"Explicit choice did not open the new practice");
  if(JSON.stringify(await novaCheckpoint())!==before)throw Error("Opening the new practice wrote before a confirmed movement");
  click(doc(),/^Investigar la conexión$/);
  await waitFor(()=>doc().querySelector('[data-nova-module="stabilize_core"]'),"The first confirmed movement failed");
  const replaced=await novaCheckpoint();
  if(!replaced||replaced.destination!==null)throw Error("New practice did not replace after confirmation");
 }));
 await test("AC-132: a Nova challenge won't replace a full practice confirmed in another tab",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  await completeBothAdventures();
  await openNovaPractice(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Full practice point missing");
  await exitReplay(doc);
  const nav=await waitFor(()=>button(doc(),/^Retos$/),"Retos nav missing");nav.click();
  const card=await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-retos-card="nova"]'),"Nova card missing");card.click();
  const challenge=await waitFor(()=>{const b=doc().querySelector<HTMLButtonElement>('[data-reto="1"][data-reto-hero="nova"]');return b&&!b.disabled?b:null;},"Completed Nova challenge not selectable");challenge.click();
  const selection=()=>doc().querySelector('[data-replay-other-journey="completo"]');
  await waitFor(selection,"Individual challenge did not ask to keep the full practice");
  for(const [w,h] of [[1180,820],[820,1180],[390,844],[320,568]])await captureViewport(frame,doc,"ac132-confirmar-reemplazo",w,h);
  const {openReplay,saveReplayCheckpoint}=await import("../src/storage/adventure-replay");
  const full={hero:"Nova" as const};
  const opened=await openReplay("slot_1",full,null);
  if(opened.cursor.kind!=="nova"||opened.status!=="resumed")throw Error("Full practice fixture missing");
  await saveReplayCheckpoint("slot_1",full,null,{...opened.cursor,sequence:["stabilize_core","channel_b"]},opened.expected);
  const latest=JSON.stringify(await novaCheckpoint());
  const prior=selection();click(doc(),/^Empezar aquí$/);
  await waitFor(()=>selection()&&selection()!==prior,"A newer full practice reused the old confirmation");
  if(JSON.stringify(await novaCheckpoint())!==latest||doc().querySelector('[data-nova-module]'))throw Error("Old confirmation opened or changed a newer full practice");
  click(doc(),/^Abrir la aventura completa$/);
  await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelector('[data-nova-selected="channel_b"]'),"Choosing the full practice did not resume its latest saved step");
  if(JSON.stringify(await novaCheckpoint())!==latest)throw Error("Reopening the latest point wrote over it");
 }));
 await test("GX04 P1f UI: recovery opens the journey that is really saved and moves focus into it",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  await completeBothAdventures();
  const {openReplay,saveReplayCheckpoint,replayCursorAt}=await import("../src/storage/adventure-replay");
  const challenge={hero:"Nova" as const,destination:1};
  await openNovaPractice(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Full adventure point missing");
  const started=await openReplay("slot_1",challenge,null);
  await saveReplayCheckpoint("slot_1",challenge,null,replayCursorAt("N2",challenge,null,false),started.expected);
  click(doc(),/^Ver conexiones$/);
  await waitFor(()=>doc().querySelector("[data-replay-conflict]"),"Cross-journey change was not detected");
  if(!doc().querySelector('[data-replay-other-journey="reto"]'))throw Error("Recovery did not report the saved journey");
  if(button(doc(),/^Abrir el punto guardado$/))throw Error("Recovery offered a point that does not exist for this journey");
  click(doc(),/^Abrir el reto guardado$/);
  await waitFor(()=>doc().querySelector('[data-replay-resume="resumed"]')&&doc().querySelector('[data-nova-module="stabilize_core"]'),"Saved challenge was not reopened");
  if(doc().defaultView!.document.activeElement!==doc().querySelector("[data-adventure-practice]"))throw Error("Focus did not move to the reopened practice");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Recovered challenge could not continue");
  await activateNova(doc,"Abrir canal B","channel_b");
  await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Recovered challenge did not save its second step");
  const stored=await db.replayCheckpoints.get(["slot_1","adv.nova.ciudadela_relay"]);
  if(!stored||!("cursor" in stored)||(stored as {destination?:number|null}).destination!==1)throw Error("Recovered practice wrote to the wrong journey");
  await exitReplay(doc);
  await enterReplay(doc,"nova");
  await waitFor(()=>button(doc(),/^Empezar aquí$/),"Full adventure did not offer the saved challenge first");
  click(doc(),/^Empezar aquí$/);
  await waitFor(()=>button(doc(),/Investigar la conexión/),"Nova replay entry missing after choosing");
  click(doc(),/Investigar la conexión/);
  await waitFor(()=>doc().querySelector('[data-nova-module="stabilize_core"]'),"Nova practice did not open");
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  await waitFor(()=>doc().querySelector('[data-nova-selected="stabilize_core"]'),"Full journey point missing after recovery");
  await db.replayCheckpoints.clear();
  click(doc(),/^Ver conexiones$/);
  await waitFor(()=>doc().querySelector("[data-replay-conflict]"),"Missing point was not detected");
  if(!doc().querySelector('[data-replay-other-journey="ninguno"]'))throw Error("Recovery invented a saved journey");
  click(doc(),/^Empezar aquí$/);
  await waitFor(()=>doc().querySelector('[data-adventure-practice="nova"]')&&!doc().querySelector("[data-replay-conflict]"),"Start here did not reopen the practice");
  if(doc().defaultView!.document.activeElement!==doc().querySelector("[data-adventure-practice]"))throw Error("Focus did not move after starting here");
  if(doc().querySelector("[data-nova-selected]"))throw Error("Start here inherited a point that was not saved");
 }));
 await test("GX04 P1f UI: closure separates world, credit and next step, and the catalog offers three distinct actions",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  await completeBothAdventures();
  await ensureMap(doc);click(doc(),/Mis aventuras/);
  const closeMax=await waitFor(()=>{
   const card=doc().querySelector('[data-adventure-card="max"]');
   if(!card?.textContent?.includes("Completada")||!card.querySelector('[data-adventure-replay="max"]')||!card.querySelector('[data-adventure-other="max"]'))return null;
   return [...card.querySelectorAll("button")].find(b=>b.textContent?.trim()==="Ver el cierre"&&!b.disabled);
  },"Completed Max card did not separate replay, an eligible challenge and the closure view");
  await waitFor(()=>doc().querySelector('[data-adventure-replay="nova"]'),"Nova completion did not load");
  if(doc().querySelector('[data-adventure-other="nova"]'))throw Error("Nova offered a challenge without an eligible selector result");
  closeMax.click();
  const summary=await waitFor(()=>doc().querySelector("[data-closure-summary]"),"Closure summary missing");
  await captureViewport(frame,doc,"gx04-p1f-cierre-max",1280,800);
  const world=summary.querySelector("[data-closure-world]")?.textContent??"";
  const practiced=summary.querySelector("[data-closure-practiced]")?.textContent??"";
  const next=summary.querySelector("[data-closure-next]")?.textContent??"";
  if(!/el Campo quedó restaurado/.test(world)||/Explorador|Aprendiz|mérito/i.test(world))throw Error("Closure blends Campo with form or merit: "+world);
  if(!/Reto de los reflejos: Resuelto · 3 de 3 pasos comprobados/.test(practiced)||/C03/.test(practiced))throw Error("Closure result does not come from the saved state: "+practiced);
  if(summary.querySelector('[data-current-form]')?.textContent!=="Forma actual: Explorador"||summary.querySelector('[data-new-form]'))throw Error("Explorer was presented as a transformation");
  if(!/Siguiente paso/.test(next))throw Error("Closure lost the existing next step");
  const practiceAgain=summary.querySelector<HTMLButtonElement>('[data-closure-action="practicar"]');
  const other=await waitFor(()=>summary.querySelector<HTMLButtonElement>('[data-closure-action="otro-reto"]'),"Eligible challenge was not offered");
  if(practiceAgain?.textContent?.trim()!=="Practicar de nuevo"||other.textContent?.trim()!=="Probar otro reto")throw Error("Closure actions are not distinct");
  other.click();
  await waitFor(()=>doc().querySelector("[data-max-practice]"),"Another challenge did not open the existing selector");
  await waitFor(()=>doc().querySelector("[data-practice-choice]"),"Existing selector has no eligible challenge");
 }));
 await test("GX04 P1f UI: the saved guided reflections result preserves prior credit and never claims autonomy",()=>withPlay(async(_,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  const c=await completeBothAdventures(true);
  const key=["slot_1",c.bundle.competency.id] as const;
  const prior=await db.competencyProgress.get([...key]);
  if(!prior)throw Error("Missing competency fixture");
  await db.competencyProgress.put({...prior,accreditedStage:"COMPREHENDED",comprehensionChecksPassed:1});
  const before=await storedTables(true);
  await ensureMap(doc);click(doc(),/Mis aventuras/);await waitFor(()=>button(doc(),/^Ver el cierre$/),"Historic entry absent");
  click(doc(),/^Ver el cierre$/);
  const summary=await waitFor(()=>doc().querySelector("[data-closure-summary]"),"Guided closure did not open");
  if(!summary.querySelector('[data-reflections-result]')?.textContent?.includes("Resuelto con guía")||!summary.querySelector('[data-reflections-guide]'))throw Error("Saved solution guide not identified");
  if(!summary.querySelector('[data-closure-credit]')?.textContent?.includes("Comprender")||summary.querySelector('[data-new-form]'))throw Error("Guided closure hid prior credit or announced a new form");
  if(await storedTables(true)!==before)throw Error("Guided closure wrote to progress, form, ledger or another saved table");
 }));
 await test("GX04 P1f UI: free Ciudadela exploration preserves all eleven tables after navigation and reload",()=>withPlay(async(frame,doc)=>{
  click(doc(),/Nueva travesía.*Espiral/i);await waitFor(()=>doc().querySelector('[data-world-slot="slot_1"]'),"Slot not ready");
  await completeBothAdventures();
  const {activateSlot}=await import("../src/storage/db");
  await activateSlot("slot_2","STAR","2026-12-24T08:00:00Z");
  if(db.tables.length!==13)throw Error("Expected all thirteen stored tables");
  const exact=async()=>JSON.stringify(await Promise.all(db.tables.map(table=>table.toArray())));
  const beforeExact=await exact(),before=await storedTables();
  await openExploration(doc);
  exactButton(doc(),"Elegir a Nova");
  await waitFor(()=>doc().querySelector('[data-exploration-companion="Nova"]'),"Nova exploration did not open");
  await goToTarget(doc);
  click(doc(),/^Investigar relé$/);
  await waitFor(()=>button(doc(),/^Abrir relé de Nova$/),"Exploration did not confirm the investigation");
  await captureViewport(frame,doc,"gx04-p1f-ciudadela-libre",390,844);
  if(await exact()!==beforeExact)throw Error("Free exploration, travel or investigation wrote to one of the eleven tables");
  const prior=doc();frame.contentWindow!.location.reload();
  await waitFor(()=>doc()!==prior,"Reload did not replace the exploration document");
  await resumeWorld(doc);
  if(await storedTables()!==before)throw Error("Reload persisted free exploration changes");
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
   const warning=d.querySelector("[data-nova-help-warning]");
   const help=button(d,/^Ver conexiones$/);
   if(!warning?.textContent?.includes("se guarda como ayuda")||!warning.getBoundingClientRect().height||help?.getAttribute("aria-describedby")!==warning.id||d.querySelector("[data-tech-scan]"))throw Error("Nova did not show an accessible advance warning before revealing the connections");
   const actions=[...d.querySelectorAll(".nova-actions .button")].map(b=>b.getBoundingClientRect());
   if(root.scrollWidth>root.clientWidth+1||board.bottom>nav.top+1||check.bottom>nav.top+1||actions.some(r=>r.bottom>nav.top+1||r.height<43.5)||w!>=768&&root.scrollHeight>h!+1)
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
   const win=doc().defaultView as Window & typeof globalThis;
   await new Promise<void>(resolve=>win.requestAnimationFrame(()=>win.requestAnimationFrame(()=>resolve())));
   let movingDisabled:boolean|undefined;
   const observeMotion=()=>{
    if(scene().dataset.novaTravel==="TRAVELLING"&&dist(point(),spawn)>1&&movingDisabled===undefined){
     const control=check();
     movingDisabled=control.disabled;
     if(movingDisabled)control.dispatchEvent(new win.MouseEvent("click",{bubbles:true}));
    }
   };
   const motionObserver=new win.MutationObserver(observeMotion);
   motionObserver.observe(scene(),{attributes:true,subtree:true,attributeFilter:["data-nova-travel","data-ground-x","data-ground-y"]});
   try{
    await inspectNova(doc,"Preparar fuente","source",false);
    await waitFor(()=>movingDisabled!==undefined,"No observed intermediate N3 movement");
   }finally{motionObserver.disconnect();}
   if(!movingDisabled)throw Error("N3 action available during travel");
   const at=point();await inspectNova(doc,"Ajustar filtro","filter",false);
   if(dist(point(),at)>100)throw Error("N3 retarget teleported");
   await waitFor(()=>button(doc(),/Cancelar desplazamiento/),"N3 cancel missing");
   click(doc(),/Cancelar desplazamiento/);
   await waitFor(()=>scene().dataset.novaTravel==="ARRIVED"&&actor().dataset.novaPosition==="spawn","N3 cancel failed");
   if(dist(point(),spawn)>.02||await snapshot()!==initial)throw Error("N3 movement mutated persistent state");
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
    click(doc(),/^Ver conexiones$/);
    await waitFor(()=>scene().querySelector(".nova-inspect")?.textContent?.includes("No se ha guardado"),"N3 failed help not reported");
    if(await snapshot()!==before||scene().querySelectorAll("[data-relay-wire]").length!==1||scene().querySelector("[data-tech-scan]"))throw Error("N3 failed help leaked dependencies");
   }finally{frameDb.narrativeProgress.hook("updating").unsubscribe(hook);}
   click(doc(),/^Ver conexiones$/);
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
 await test("Biblioteca: se entra desde el mapa y la vuelta lleva al mapa",()=>withPlay(async(_frame,doc)=>{
  await waitFor(()=>button(doc(),/Nueva travesía.*Espiral/i),"New save unavailable");
  click(doc(),/Nueva travesía.*Espiral/i);
  await ensureMap(doc);
  const place=await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-world-place="biblioteca"]'),"La Biblioteca no tiene entrada en el mapa");
  place.click();
  await waitFor(()=>doc().querySelector('.biblioteca[data-biblioteca-phase]'),"La Biblioteca no se abrió desde el mapa");
  const back=await waitFor(()=>doc().querySelector<HTMLButtonElement>('[data-nav="map"]:not(:disabled)'),"No se puede volver al mapa");
  back.click();
  await waitFor(()=>doc().querySelector('[data-ux3-screen="map"]'),"La vuelta no lleva al mapa");
 }));
}
