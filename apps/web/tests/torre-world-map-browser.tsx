import React from "react";
import {createRoot} from "react-dom/client";
import {WORLD,type PlaceId} from "../src/content/torre/mapa.js";
import {WorldMapView} from "../src/adventure/map/WorldMapView.js";

type Register=(name:string,run:()=>Promise<void>)=>Promise<void>;
const sleep=(ms:number)=>new Promise(r=>setTimeout(r,ms));
const paint=()=>new Promise<void>(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())));
export async function torreWorldMapCases(test:Register){
  await test("TC-110 map starts near, shows all and keeps approved discovery hints without revealing names",async()=>{
    const mount=document.createElement("div");mount.style.cssText="width:390px;height:620px";document.body.append(mount);
    const root=createRoot(mount);let back=0;
    try{
      root.render(<WorldMapView hero="max" start="torre" open={["ciudadela","torre"]} travel={["jardines"]} onTravel={()=>{throw Error("A locked destination must not start travel");}} onBack={()=>back++}/>);await paint();
      const key=(name:string)=>[...mount.querySelectorAll('button')].find(el=>el.textContent===name);
      const port=mount.querySelector<HTMLElement>('[data-world-viewport]');
      if(!port||port.scrollWidth<=port.clientWidth||port.scrollHeight<=port.clientHeight)throw Error("Near view cannot be panned to the edges");
      const firstLeft=port.scrollLeft;port.scrollLeft=port.scrollWidth;port.scrollTop=port.scrollHeight;
      if(port.scrollLeft<=firstLeft||port.scrollTop<=0)throw Error("The far edge can't be reached");
      key('Ver todo')?.click();await paint();
      if(port.scrollWidth>port.clientWidth+2||port.scrollHeight>port.clientHeight+2)throw Error("The full map does not fit");
      if(WORLD.unknown.some(p=>mount.textContent?.includes(p.name)))throw Error("Undiscovered place name revealed");
      const unknown=mount.querySelector<HTMLButtonElement>('[data-world-unknown]');unknown?.click();await paint();
      if(mount.querySelector('[role="status"]')?.textContent!==WORLD.unknown[0]!.hint)throw Error("Approved clue did not appear");
      if(mount.querySelector('[src$="/mapa/jardines.webp"]'))throw Error("Locked building visible through its fog");
      key('Acercar')?.click();await paint();
      if(port.scrollWidth<=port.clientWidth)throw Error("Could not return to the near view");
      key('Volver a la aventura')?.click();if(back!==1)throw Error("Missing return to adventure");
    }finally{root.unmount();mount.remove();}
  });
  await test("TC-109 map uses the registered path and only an open destination can be entered",async()=>{
    const mount=document.createElement("div");mount.style.cssText="width:390px;height:620px";document.body.append(mount);
    const root=createRoot(mount);const traveled:PlaceId[]=[];
    try{
      root.render(<WorldMapView hero="nova" start="torre" open={["ciudadela","torre","jardines"]} travel={["jardines","techdomo"]} onTravel={to=>traveled.push(to)} onBack={()=>{}}/>);await paint();
      const open=mount.querySelector<HTMLButtonElement>('[data-world-place="jardines"] button');
      if(!open||!mount.querySelector('[src$="/mapa/jardines.webp"]')||mount.querySelector('[data-world-place="techdomo"] button'))throw Error("Open/closed state is not projected from the owner's route");
      open.focus();open.click();await paint();
      if(!mount.querySelector('[data-world-moving="true"]'))throw Error("Hero did not start the path");
      const xPath=mount.querySelector('[data-world-path]')?.getAttribute('d')??'';
      if(!xPath.includes('Q'))throw Error("Map path did not use registered curves");
      for(let i=0;i<100&&traveled.length===0;i++)await sleep(20);
      if(String(traveled)!=="jardines"||mount.querySelector('[aria-current="location"]')?.textContent!=="Jardines Naturzei")throw Error("Walk did not finish exactly once at the open place");
      await paint();
      if(document.activeElement!==mount.querySelector('[aria-current="location"]'))throw Error("Arriving dropped the keyboard focus");
    }finally{root.unmount();mount.remove();}
  });
}
