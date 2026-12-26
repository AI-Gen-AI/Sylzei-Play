import React from "react";
import {createRoot} from "react-dom/client";
import {DialoguePanel} from "../src/adventure/dialogue/DialoguePanel.js";
import {dialogueLines} from "../src/adventure/dialogue/dialogue.js";

export async function dialoguePanelCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  await test("TC-087: one speaker, child-controlled tempo, and no covering the stage",async()=>{
    const mount=document.createElement("div");mount.style.width="320px";document.body.append(mount);
    const root=createRoot(mount);
    const lines=dialogueLines([
      {who:"max",text:"Primera línea",voice:"test_first"},
      {who:"static",text:"Última línea",voice:"test_last"},
    ],"max");
    let completed=0, delivered=0;
    const wait=async(p:()=>unknown)=>{for(let i=0;i<120;i++){if(p())return; await new Promise(r=>setTimeout(r,16));}throw Error("Dialogue state did not update");};
    const text=()=>mount.querySelector('[data-dialogue-text]')?.textContent;
    const click=(name:string)=>{const wanted=[...mount.querySelectorAll('button')].find(b=>b.textContent===name);if(!wanted)throw Error(name+" not visible");wanted.click();};
    try{
      root.render(React.createElement(React.Fragment,null,
        React.createElement(DialoguePanel,{beatId:"test",lines,onComplete:()=>{completed++;},onDelivery:()=>{delivered++;}}),
        React.createElement("div",{"data-test-stage":true,style:{height:160}},"Escena")));
      await wait(()=>text()==="Primera línea"&&delivered===1);
      const panel=mount.querySelector('[data-dialogue-panel]')!;
      const stage=mount.querySelector('[data-test-stage]')!;
      if(panel.getBoundingClientRect().bottom>stage.getBoundingClientRect().top)throw Error("Dialogue overlaps the scene");
      for(const button of panel.querySelectorAll('button'))if(button.getBoundingClientRect().height<44)throw Error("Dialogue target smaller than 44px");
      if(document.activeElement!==mount.querySelector('[data-dialogue-next]'))throw Error("Keyboard focus didn't start in the dialogue");
      await new Promise(r=>setTimeout(r,100));
      if(text()!=="Primera línea"||completed!==0)throw Error("Dialogue advanced on a timer");
      click("Otra vez"); await wait(()=>delivered===2);
      if(text()!=="Primera línea")throw Error("Repeat advanced to another line");
      click("Siguiente"); await wait(()=>text()==="Última línea");
      if(mount.querySelectorAll('[data-dialogue-speaker]').length!==1||mount.querySelector('[data-dialogue-speaker]')?.textContent!=="…")throw Error("Unexpected concurrent speaker or Static label");
      click("Siguiente"); await wait(()=>completed===1);
      if(text()||delivered!==3)throw Error("Last line repeated or stayed visible");
    } finally {root.unmount();mount.remove();}
  });
  function verifyHeldEnter(target: HTMLElement) {
    const KeyboardEventClass=target.ownerDocument.defaultView!.KeyboardEvent;
    const repeat=new KeyboardEventClass("keydown",{key:"Enter",repeat:true,bubbles:true,cancelable:true});
    if(target.dispatchEvent(repeat))throw Error("Held Enter can activate the newly focused walk destination");
    const fresh=new KeyboardEventClass("keydown",{key:"Enter",bubbles:true,cancelable:true});
    if(!target.dispatchEvent(fresh))throw Error("A new Enter press was wrongly suppressed");
  }

  for (const hero of ["max","nova"] as const) await test(`TC-087 live route: ${hero} can speak, walk, and hear the message`,async()=>{
    const frame=document.createElement("iframe");frame.width=hero==="nova"?"320":"390";frame.height="844";
    frame.src=`/jugar/torre?modo=dialogo&hero=${hero}`;document.body.append(frame);
    const wait=async<T>(p:()=>T|null|undefined)=>{for(let i=0;i<300;i++){const v=p();if(v)return v;await new Promise(r=>setTimeout(r,20));}throw Error("Dialogue route did not reach its next step");};
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    const click=async(selector:string)=>(await wait(()=>get(selector))).click();
    const phrase=()=>get('[data-dialogue-text]')?.textContent;
    const cue=async(marker:string)=>wait(()=>phrase()?.includes(marker)||null);
    const next='[data-dialogue-next]';
    try {
      await cue(hero==="nova"?"brillan":"solo tres encendidas");
      if(get('[data-target]'))throw Error("The next destination is actionable before the welcome");
      await click(next);
      const first=await wait(()=>get('[data-target][data-spot-id="carta"]'));
      if(frame.contentDocument?.activeElement!==first)throw Error("Focus did not move to the letter after the welcome");
      verifyHeldEnter(first);
      first.click();await cue("la conexión está cortada");
      const panel=await wait(()=>get('[data-dialogue-panel]'));
      const stage=await wait(()=>get('.torre-walk-viewport'));
      if(panel.getBoundingClientRect().bottom>stage.getBoundingClientRect().top||get('[data-target]'))throw Error("Dialogue covered the scene or left a target clickable");
      await click('[data-dialogue-repeat]');await cue("la conexión está cortada");
      const shown=(await wait(()=>get(next)));shown.click();shown.click();await cue("Hay que volver");
      await click('[data-dialogue-skip]');
      const tiles=await wait(()=>get('[data-target][data-spot-id="baldosas"]'));tiles.click();
      await cue("Ahora vienen cuatro");
      if(get('[data-dialogue-speaker]')?.textContent!=="Max")throw Error("A canonical named speaker was replaced by the selected hero");
    } finally {frame.remove();}
  });

  await test("TC-087 live route: Jardines lets Nova listen to Max after the plants",async()=>{
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";frame.src="/jugar/torre?modo=dialogo&scene=jardines&hero=nova";document.body.append(frame);
    const wait=async(selector:string,text?:string)=>{for(let i=0;i<300;i++){const el=frame.contentDocument?.querySelector<HTMLElement>(selector);if(el&&(!text||el.textContent?.includes(text)))return el;await new Promise(r=>setTimeout(r,20));}throw Error("Jardines did not reach "+selector);};
    try{
      await wait('[data-dialogue-text]','seis plantas iguales');(await wait('[data-dialogue-next]')).click();
      const plants=await wait('[data-target][data-spot-id="plantas"]');
      verifyHeldEnter(plants);plants.click();await wait('[data-dialogue-text]','Una mira hacia otro lado');
      (await wait('[data-dialogue-next]')).click();await wait('[data-dialogue-text]','Si cambiamos todo');await wait('[data-dialogue-speaker]','Max');
      (await wait('[data-dialogue-next]')).click();await wait('[data-target][data-spot-id="dibujos"]');
    }finally{frame.remove();}
  });

}
