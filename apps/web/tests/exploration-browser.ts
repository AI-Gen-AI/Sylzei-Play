import {db} from "../src/storage/db";
type Test = (name:string,run:()=>Promise<void>)=>Promise<void>;
async function waitFor<T>(read:()=>T|null|undefined|false,msg:string):Promise<T>{
 const end=Date.now()+3500;
 while(Date.now()<end){const v=read();if(v)return v;await new Promise(r=>setTimeout(r,40));}
 throw Error(msg);
}
async function withScene(run:(d:Document)=>Promise<void>){
 const frame=document.createElement("iframe");
 frame.src="/jugar/explorar";frame.width="1024";frame.height="768";document.body.append(frame);
 try{
  const d=()=>frame.contentDocument!;
  await waitFor(()=>d().querySelector('[aria-label="Campo de los Ensayos"]'),"Exploration scene missing");
  await run(d());
 }finally{frame.remove();}
}
function btn(d:Document,name:string){
 const b=[...d.querySelectorAll("button")].find(el=>el.getAttribute("aria-label")===name||el.textContent?.trim()===name);
 if(!b)throw Error("Missing control: "+name);
 return b;
}
function click(d:Document,name:string){const b=btn(d,name);if(b.disabled)throw Error("Disabled control: "+name);b.click();}
function position(d:Document,name:string,place:string){
 return waitFor(()=>d.querySelector('[aria-label="'+name+' en '+place+'"]'),"Character not at "+place);
}
export async function explorationCases(test:Test){
 await test("Exploration: character moves with arrows and stays inside the scene",()=>withScene(async d=>{
  await position(d,"Max","Entrada");
  const scene=d.querySelector('[aria-label="Campo de los Ensayos"]') as HTMLElement;
  scene.focus();
  const key=(value:string)=>scene.dispatchEvent(new (d.defaultView as Window & typeof globalThis).KeyboardEvent("keydown",{key:value,bubbles:true,cancelable:true}));
  key("ArrowLeft");await position(d,"Max","Entrada");
  key("ArrowRight");await position(d,"Max","Sendero");
  key("ArrowUp");await position(d,"Max","Raíces");
  key("ArrowUp");await position(d,"Max","Raíces");
 }));
 await test("Exploration: touch controls reach the nucleus and interact only when close",()=>withScene(async d=>{
  if(!btn(d,"Investigar núcleo").disabled)throw Error("Interaction enabled from distance");
  click(d,"Sendero");await position(d,"Max","Sendero");
  click(d,"Raíces");await position(d,"Max","Raíces");
  click(d,"Núcleo");await position(d,"Max","Núcleo");
  click(d,"Investigar núcleo");
  await waitFor(()=>d.querySelector('[role="status"]')?.textContent?.includes("Max investiga el núcleo"),"No action response");
 }));
 await test("Exploration: select Nova and use on-screen directional controls",()=>withScene(async d=>{
  click(d,"Nova");await position(d,"Nova","Entrada");
  click(d,"Derecha");await position(d,"Nova","Sendero");
  click(d,"Arriba");await position(d,"Nova","Raíces");
  click(d,"Derecha");await position(d,"Nova","Núcleo");
  click(d,"Investigar núcleo");
  await waitFor(()=>d.querySelector('[role="status"]')?.textContent?.includes("Nova investiga el núcleo"),"Nova response missing");
  if((await db.saveSlots.count())!==0||(await db.evidenceRecords.count())!==0||(await db.characterProgress.count())!==0)throw Error("Prototype awarded or wrote progress");
 }));
}
