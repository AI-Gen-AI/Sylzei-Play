import React from "react";
import {createRoot} from "react-dom/client";
import {DialoguePanel} from "../src/adventure/dialogue/DialoguePanel.js";
import {dialogueLines} from "../src/adventure/dialogue/dialogue.js";
import {db} from "../src/storage/db.js";
import {LAST_SLOT_KEY} from "../src/storage/active-slot.js";

/** These cases play a partida-less walk: the route stores nothing without a partida in play. */
async function freshWalk() {
  try { localStorage.removeItem(LAST_SLOT_KEY); } catch { /* the walk plays without saving anyway */ }
  await db.zoneRuns.clear(); await db.journeyEvents.clear(); await db.saveSlots.clear();
}

export async function dialoguePanelCases(test:(name:string,run:()=>Promise<void>)=>Promise<void>) {
  await test("TC-087: one speaker, child-controlled tempo, and comfortable targets",async()=>{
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
        ));
      await wait(()=>text()==="Primera línea"&&delivered===1);
      const panel=mount.querySelector('[data-dialogue-panel]')!;
      for(const button of panel.querySelectorAll('button'))if(button.getBoundingClientRect().height<44)throw Error("Dialogue target smaller than 44px");
      if(document.activeElement!==mount.querySelector('[data-dialogue-next]'))throw Error("Keyboard focus didn't start in the dialogue");
      await new Promise(r=>setTimeout(r,100));
      if(text()!=="Primera línea"||completed!==0)throw Error("Dialogue advanced on a timer");
      mount.querySelector<HTMLElement>("[data-dialogue-repeat]")!.click(); await wait(()=>delivered===2);
      if(text()!=="Primera línea")throw Error("Repeat advanced to another line");
      click("Sigue"); await wait(()=>text()==="Última línea");
      if(mount.querySelectorAll('[data-dialogue-speaker]').length!==1||mount.querySelector('[data-dialogue-speaker]')?.textContent!=="…")throw Error("Unexpected concurrent speaker or Static label");
      click("Sigue"); await wait(()=>completed===1);
      if(text()||delivered!==3)throw Error("Last line repeated or stayed visible");
    } finally {root.unmount();mount.remove();}
  });
  /** A companion may still be walking to its place when it starts to talk. */
  async function bubbleSettles(frame:HTMLIFrameElement,who:string){
    for(const end=performance.now()+3000;;){
      try{bubbleFits(frame,who);return;}catch(e){if(performance.now()>end)throw e;}
      await new Promise(r=>setTimeout(r,50));
    }
  }
  /** The bubble hangs over its speaker, inside the screen and clear of the face. */
  function bubbleFits(frame:HTMLIFrameElement,who:string){
    const doc=frame.contentDocument!,b=doc.querySelector('[data-dialogue-panel]')!.getBoundingClientRect(),a=doc.querySelector(`[data-cast="${who}"]`)!.getBoundingClientRect();
    if(b.left<0||b.top<0||b.right>frame.clientWidth+1||b.bottom>frame.clientHeight+1)throw Error("The bubble leaves the screen");
    if(b.bottom>a.top+a.height*.15)throw Error(`The bubble covers ${who}`);
    if(b.right<a.left||b.left>a.right)throw Error(`The bubble is far from ${who}`);
  }
  function verifyHeldEnter(target: HTMLElement) {
    const KeyboardEventClass=target.ownerDocument.defaultView!.KeyboardEvent;
    const repeat=new KeyboardEventClass("keydown",{key:"Enter",repeat:true,bubbles:true,cancelable:true});
    if(target.dispatchEvent(repeat))throw Error("Held Enter can activate the newly focused walk destination");
    const fresh=new KeyboardEventClass("keydown",{key:"Enter",bubbles:true,cancelable:true});
    if(!target.dispatchEvent(fresh))throw Error("A new Enter press was wrongly suppressed");
  }

  for (const hero of ["max","nova"] as const) await test(`TC-087 live route: ${hero} can speak, walk, and hear the message`,async()=>{
    await freshWalk();
    const frame=document.createElement("iframe");frame.width=hero==="nova"?"320":"390";frame.height="844";
    frame.src=`/jugar/torre?modo=dialogo&hero=${hero}`;document.body.append(frame);
    const wait=async<T>(p:()=>T|null|undefined)=>{for(let i=0;i<300;i++){const v=p();if(v)return v;await new Promise(r=>setTimeout(r,20));}throw Error(`Dialogue route did not reach its next step: ${p.toString()} · ${frame.contentDocument?.querySelector("[data-dialogue-text]")?.textContent} · ${frame.contentDocument?.querySelectorAll("[data-stone-light]").length} luces`);};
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
      if(get('[data-target]'))throw Error("Dialogue left a target clickable");
      await bubbleSettles(frame,hero);
      const buddy=hero==="max"?"nova":"max";
      if(!get(`[data-cast="${buddy}"]`))throw Error("The buddy is missing from the scene");
      if(get('[data-voice]')?.dataset.voice!==(hero==="nova"?"nova_n004":"max_m005"))throw Error("The bubble does not carry its approved recording");
      await click('[data-dialogue-repeat]');await cue("la conexión está cortada");
      const shown=(await wait(()=>get(next)));shown.click();shown.click();await cue("Hay que volver");
      // On the last sentence, Next already ends it.
      if(get('[data-dialogue-skip]'))throw Error("Two buttons do the same");
      await click(next);
      const tiles=await wait(()=>get('[data-target][data-spot-id="baldosas"]'));tiles.click();
      await cue("Ahora vienen cuatro");
      if(get('[data-dialogue-speaker]')?.textContent!=="Max")throw Error("A canonical named speaker was replaced by the selected hero");
      await bubbleSettles(frame,"max");
      await wait(()=>frame.contentDocument?.querySelectorAll('[data-stone-light]').length===6||null);
      await click(next);await cue("vuelve a empezar");await click('[data-dialogue-skip]');await wait(()=>get('[data-choice]'));
    } finally {frame.remove();}
  });

  for (const [hero,width,height] of [["max",1180,820],["nova",390,844],["max",320,568],["nova",844,390],["max",667,375]] as const) await test(`AC-180: the whole adventure is played to its end with ${hero} at ${width}x${height}`,async()=>{
    const frame=document.createElement("iframe");frame.width=String(width);frame.height=String(height);frame.style.border="0";
    frame.src=`/jugar/torre?modo=dialogo&hero=${hero}`;document.body.append(frame);
    const get=(selector:string)=>frame.contentDocument?.querySelector<HTMLElement>(selector);
    const all=(selector:string)=>[...frame.contentDocument!.querySelectorAll<HTMLButtonElement>(selector)];
    const wait=async<T>(p:()=>T|null|undefined|false,what:string)=>{for(let i=0;i<450;i++){const v=p();if(v)return v;await new Promise(r=>setTimeout(r,20));}throw Error(`${beat()}: ${what}`);};
    const beat=()=>get('[data-beat]')?.dataset.beat??"";
    const stone=(i:number)=>all(beat()==="mesa-luces"?'[data-ours]':'[data-stone]')[i]!;
    const fits=(b:Element,what:string)=>{const r=b.getBoundingClientRect();if(r.left<-1||r.right>width+1||r.top<0||r.bottom>height+1)throw Error(`${beat()}: ${what} leaves the screen ${[r.left,r.top,r.right,r.bottom].map(Math.round)}`);};
    /** The bubble is measured when the browser paints it. */
    const settled=async(check:()=>void)=>{for(let i=0;;i++)try{check();return;}catch(e){if(i>25)throw e;await new Promise(r=>setTimeout(r,20));}};
    const clear=(b:Element)=>{const p=b.getBoundingClientRect();for(const s of all('[data-stone],[data-ours]')){const r=s.getBoundingClientRect();const x=(r.left+r.right)/2,y=(r.top+r.bottom)/2;for(const [dx,dy] of [[-21.5,0],[21.5,0],[0,-21.5],[0,21.5]] as const)if(frame.contentDocument!.elementFromPoint(x+dx,y+dy)?.closest("button")!==s)throw Error("A stone is smaller than a finger");if(p.top<r.bottom-2&&p.bottom>r.top&&p.left<r.right&&p.right>r.left)throw Error(`${beat()}: the controls cover a stone`);}};
    /** Listens to every sentence until the child has something to do. */
    const listen=async()=>{for(;;){
      await wait(()=>get('[data-dialogue-next]')||get('[data-choice]')||get('[data-target]')||get('[data-piece]')||get('[data-stone][data-ask]')||get('[data-world-destination]')||get('[data-chapter-end]'),"nothing to do");
      const next=get('[data-dialogue-next]');if(!next)return;
      await settled(()=>fits(get('[data-dialogue-panel]')!,"the bubble"));if(get('[data-stone]'))clear(get('[data-dialogue-panel]')!);
      const was=get('[data-dialogue-text]')?.textContent;next.click();await wait(()=>get('[data-dialogue-text]')?.textContent!==was||!get('[data-dialogue-next]'),"the sentence did not advance");}};
    const choose=async(text:string)=>{const b=await wait(()=>all('[data-choice]').find(b=>b.textContent?.includes(text)),`no option «${text}»`);fits(b,text);if(get('[data-stone]'))clear(b);
      // The walk applies the choice before painting it, so wait until the moment really moved on.
      const mark=`${beat()}|${get('[data-dialogue-text]')?.textContent??""}|${all('[data-choice]').map(b=>b.textContent).join("/")}`;
      b.click();
      await wait(()=>!b.isConnected||`${beat()}|${get('[data-dialogue-text]')?.textContent??""}|${all('[data-choice]').map(b=>b.textContent).join("/")}`!==mark,"the choice was not applied");};
    const go=async(id:string)=>{await listen();(await wait(()=>get(`[data-target][data-spot-id="${id}"]`),`no way to ${id}`)).click();await wait(()=>get('[data-dialogue-next]')||get('[data-choice]')||get('[data-stone]')||get('.world-map'),`no arrival at ${id}`);};
    const place=async(i:number,note:number)=>{stone(i).click();(await wait(()=>get(`[data-piece="${note}"]`),"no lights to place")).click();await wait(()=>stone(i).dataset.note===String(note),"the light was not placed");};
    try{
      await wait(()=>get('[data-dialogue-next]'),"the adventure did not open");
      await go("carta");await go("baldosas");
      await listen();await choose("enséñame");await listen();stone(4).click();await listen();
      (await wait(()=>get('[data-piece="1"]'),"no lights in the example")).click();await wait(()=>get('[data-dialogue-text]')?.textContent?.includes("Casi")||null,"a mistake was not explained");
      await listen();(await wait(()=>get('[data-piece="2"]'),"cannot try again")).click();
      await wait(()=>beat()==="baldosas-ideas"||(get('[data-dialogue-next]')?.click(),null),"the example does not lead to the challenge");
      await listen();stone(0).click();await wait(()=>get('[data-dialogue-text]')?.textContent?.includes("lo mismo")||null,"an unhelpful stone was not explained");
      await listen();stone(3).click();await choose("Max");await wait(()=>beat()==="baldosas-luces","the stone did not settle it");
      await listen();
      // A light can be changed or taken away before trying the row.
      await place(4,3);stone(4).click();await wait(()=>stone(4).dataset.mark==="ask","the light cannot be chosen");stone(4).click();await wait(()=>!stone(4).dataset.note,"a placed light cannot be taken away");
      await place(4,3);await place(5,3);
      // The way to change a light is also said with words.
      await choose("Cambiar");stone(5).click();await wait(()=>!stone(5).dataset.note,"the light was not taken away");await place(5,3);
      await choose("Encender");
      await wait(()=>get('[data-dialogue-text]')?.textContent?.includes("Casi")||null,"a wrong row was not explained");
      if(stone(4).dataset.note!=="3")throw Error("The light that failed is gone before it is explained");
      await listen();if(stone(5).dataset.note!=="3")throw Error("A right light was lost with the wrong one");
      await choose("Pista");await listen();await place(4,2);await choose("Encender");
      await wait(()=>beat()==="piedra-despierta","the first song did not finish");
      await go("losa");await listen();
      await wait(()=>{const r=get(`[data-cast="${hero}"]`)!.getBoundingClientRect();return r.left>-r.width*.2&&r.right<width+r.width*.2;},"the hero leaves the screen while the slab talks");
      // Leaving asks first, and staying loses nothing.
      get('.torre-bar .torre-paper')!.click();(await wait(()=>all('[data-stay]')[0],"leaving does not ask")).click();await wait(()=>!get('[data-stay]'),"cannot stay");
      await choose("respuesta lista");await listen();
      if(beat()!=="mesa-ideas"||all('[data-copied]').length!==3)throw Error("The ready answer is not laid on the table");
      stone(4).click();await wait(()=>get('[data-dialogue-text]')?.textContent?.includes("sin saberlo")||null,"a stone where both agree was not explained");await listen();
      stone(3).click();await choose("Max");await wait(()=>beat()==="mesa-luces","the mirror was not found");
      if(all('[data-copied]').length)throw Error("The disproved answer stays on the table");
      await listen();for(const [i,n] of [[4,2],[5,1]] as const)if(!stone(i).dataset.note)await place(i,n);
      await choose("Encender");await listen();
      const order=()=>all('[data-choice]').map(b=>b.textContent).join("|"),asked=await wait(()=>all('[data-choice]').length===3&&order(),"no question to teach");
      await choose("la que más brillaba");await listen();if(order()!==asked)throw Error("The reasons move while the child thinks");await choose("cosas distintas");
      await wait(()=>get('[data-gain="syn"]')?.textContent==="+10 Syn"||null,"the energy just won is not seen");
      await wait(()=>get('[data-bond]'),"the thread of Syn is missing");
      await go("camino");await listen();fits(get('.torre-goal')!,"the goal");
      fits(await wait(()=>get('[data-world-place="jardines"] button'),"the gardens are not on the map"),"the way to the gardens");
      (await wait(()=>get('[data-world-place="jardines"] button')??all('[data-world-destination]')[0],"no way to the gardens")).click();
      await wait(()=>beat()==="jardines-llegada","the map did not lead to the gardens");
      await go("plantas");await go("dibujos");await listen();await choose("Ponernos");await listen();
      const end=await wait(()=>get('[data-chapter-end]'),"no ending");fits(end.firstElementChild!,"the ending");
      const points=all('.torre-points dd').map(d=>Number(d.textContent));if(points.some(p=>!(p>0)))throw Error(`Energy was not earned: ${points}`);
    }finally{frame.remove();}
  });

  await test("AC-180: on a phone each hero stays inside its card and one touch starts",async()=>{
    await freshWalk();
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";frame.src="/jugar/torre?modo=dialogo";document.body.append(frame);
    const wait=async(selector:string)=>{for(let i=0;i<300;i++){const el=frame.contentDocument?.querySelector<HTMLElement>(selector);if(el)return el;await new Promise(r=>setTimeout(r,20));}throw Error("No "+selector);};
    try{
      for(const hero of ["nova","max"]){
        const card=(await wait(`button[data-hero="${hero}"]`)).getBoundingClientRect(),img=await wait(`button[data-hero="${hero}"] .portrait img`) as HTMLImageElement;
        for(let i=0;i<150&&!img.complete;i++)await new Promise(r=>setTimeout(r,20));
        await new Promise(r=>setTimeout(r,60));const r=img.getBoundingClientRect();
        if(r.left<card.left-1||r.right>card.right+1||r.top<card.top-1)throw Error(`${hero} does not fit: ${[r.left-card.left,card.right-r.right,r.top-card.top].map(Math.round)}`);
      }
      (await wait('button[data-hero="nova"]')).click();await wait('[data-dialogue-next]');await wait('[data-cast="nova"]');
    }finally{frame.remove();}
  });

  await test("TC-087 live route: Jardines lets Nova listen to Max after the plants",async()=>{
    await freshWalk();
    const frame=document.createElement("iframe");frame.width="390";frame.height="844";frame.src="/jugar/torre?modo=dialogo&scene=jardines&hero=nova";document.body.append(frame);
    const wait=async(selector:string,text?:string)=>{for(let i=0;i<300;i++){const el=frame.contentDocument?.querySelector<HTMLElement>(selector);if(el&&(!text||el.textContent?.includes(text)))return el;await new Promise(r=>setTimeout(r,20));}throw Error("Jardines did not reach "+selector);};
    try{
      await wait('[data-dialogue-text]','seis plantas iguales');(await wait('[data-dialogue-next]')).click();
      const plants=await wait('[data-target][data-spot-id="plantas"]');
      verifyHeldEnter(plants);plants.click();await wait('[data-dialogue-text]','Una mira hacia otro lado');
      (await wait('[data-dialogue-next]')).click();await wait('[data-dialogue-text]','Si cambiamos todo');await wait('[data-dialogue-speaker]','Max');
      (await wait('[data-dialogue-next]')).click();(await wait('[data-target][data-spot-id="dibujos"]')).click();
      for(const text of ["Son originales","Unas sombras","está disponible"]){await wait('[data-dialogue-text]',text);(await wait('[data-dialogue-next]')).click();}
      await wait('[data-dialogue-text]','¿Qué hacemos?');
      if(frame.contentDocument!.querySelector('[data-dialogue-next]'))throw Error("A decision can be skipped with Next");
      const choices=[...frame.contentDocument!.querySelectorAll<HTMLButtonElement>('[data-choice]')];
      if(choices.length!==2||choices.some(b=>b.getBoundingClientRect().height<44))throw Error("The decision is not two comfortable buttons");
      choices[1]!.click();
      for(const text of ["cuál era la pregunta","Uno se ha parado","apagado","Continuará"]){await wait('[data-dialogue-text]',text);(await wait('[data-dialogue-next]')).click();}
      await wait('[data-chapter-end]');
    }finally{frame.remove();}
  });

}
