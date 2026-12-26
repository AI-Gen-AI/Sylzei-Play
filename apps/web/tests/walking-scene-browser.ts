import {SCENES} from "../src/content/torre/escenas.js";
const sizes = [[1180,820],[820,1180],[390,844],[320,568]] as const;
const delay = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms));
async function until<T>(pick: () => T | null | undefined, reason: string): Promise<T> {
  const end = performance.now() + 6500;
  while (performance.now() < end) {
    const value = pick(); if (value) return value;
    await delay(20);
  }
  throw Error(reason);
}
const overlap = (a: DOMRect, b: DOMRect) => a.right > b.left && a.left < b.right && a.bottom > b.top && a.top < b.bottom;

export async function walkingSceneCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {
  for (const [width,height] of sizes) await test(`AC-135: walking scene fills ${width}x${height}, soft camera and no overlapping label on arrival`, async () => {
    const frame = document.createElement("iframe");
    Object.assign(frame.style, { width:`${width}px`, height:`${height}px`, border:"0", display:"block" });
    frame.src = "/jugar/torre";
    document.body.append(frame);
    try {
      const doc = () => frame.contentDocument!;
      const stage = await until(() => doc()?.querySelector<HTMLElement>(".torre-walk-stage"), "Walking scene did not appear");
      const actor = await until(() => doc().querySelector<HTMLImageElement>(".torre-actor-image"), "Actor is missing");
      await actor.decode();
      await delay(100);
      const camera = doc().querySelector<HTMLElement>(".torre-walk-viewport")!;
      if (Math.abs(camera.getBoundingClientRect().bottom - height) > 1) throw Error("Scene does not fill the viewport under the header");
      const clickGuide = () => doc().querySelector<HTMLButtonElement>("[data-target]")!;
      const first = clickGuide(); first.focus(); first.click();
      const frames: number[] = [];
      let stop = false;
      const sample = () => { frames.push(stage.getBoundingClientRect().left); if (!stop) requestAnimationFrame(sample); };
      requestAnimationFrame(sample);
      try {
        await until(() => clickGuide() !== first && clickGuide()?.getAttribute("aria-label") === "Las baldosas" ? clickGuide() : null, "Arrival did not switch the guide");
        await delay(450);
      } finally { stop = true; }
      const jump = Math.max(0,...frames.slice(1).map((x,i) => Math.abs(x-frames[i]!)));
      if (jump > 50) throw Error(`Camera jumped ${jump}px in one frame`);
      const foot = actor.closest<HTMLElement>(".torre-walk-actor")!;
      if (foot.style.left !== "53%" || foot.style.top !== "83%") throw Error("Arrival fired away from stand");
      if (doc().querySelector('[data-spot-id="carta"]')) throw Error("Occupied spot is still labeled");
      if (doc().activeElement !== clickGuide()) throw Error("Focus did not follow the visible guide after arrival");
      const a = actor.getBoundingClientRect();
      for (const label of doc().querySelectorAll<HTMLButtonElement>(".torre-walk-spot")) {
        if (overlap(a,label.getBoundingClientRect())) throw Error(`Label covered actor: ${label.getAttribute("aria-label")}`);
      }
      const trace = doc().querySelector<SVGElement>(".torre-walk-trail")!;
      const ground = doc().querySelector<HTMLImageElement>('.torre-walk-layer[src$="/ground.webp"]')!;
      const near = doc().querySelector<HTMLImageElement>('.torre-walk-layer[src$="/near-1.webp"]')!;
      const draw = (node: Element) => Number(doc().defaultView!.getComputedStyle(node).zIndex);
      if (!(draw(ground)<draw(trace)&&draw(trace)<draw(foot)&&draw(trace)<draw(near))) throw Error("The light trail must stay on the ground, behind the actor and foreground");
      if (doc().defaultView!.getComputedStyle(trace).pointerEvents!=="none") throw Error("The trail intercepts input");
      const trail = [...doc().querySelectorAll(".torre-walk-trail line")];
      const last = trail.at(-1)!;
      if (last.getAttribute("x1")!=="51" || last.getAttribute("y1")!=="94" || last.getAttribute("x2")!=="36" || last.getAttribute("y2")!=="70") throw Error("Trail did not pass through stand and finish at the target artwork");
      const final = clickGuide(); final.focus(); final.click();
      const announcement = await until(() => doc().querySelector<HTMLElement>(".torre-walk-arrival"), "The last destination did not announce arrival");
      if (announcement.textContent!=="Las baldosas" || doc().activeElement!==announcement || announcement.getBoundingClientRect().height<14 ||
          doc().querySelector(".torre-walk-heading")?.textContent?.includes("Ahora, ve a las baldosas")) throw Error("Last arrival hid its name, kept the old instruction or lost focus");

    } finally { frame.remove(); }
  });
  for (const hero of ["max","nova"] as const) await test(`AC-151: registered scenes carry the selected ${hero} through Torre and Jardines`, async () => {
    const frame=document.createElement("iframe");Object.assign(frame.style,{width:"390px",height:"844px",border:"0"});
    document.body.append(frame);
    const {zones}=await import("../src/zones/registry.js");
    const pack=await zones.load("torre");
    try {
      for (const [scene,first,last] of [["torre","Un mensaje","Las baldosas"],["jardines","Las seis plantas","Los dibujos"]] as const) {
        frame.src=`/jugar/torre?hero=${hero}&scene=${scene}`;
        const stage=await until(()=>frame.contentDocument?.querySelector<HTMLElement>(`[data-scene-id="${scene}"]`),`${scene} didn't load through the registry`);
        const doc=stage.ownerDocument;
        const layer=stage.querySelector<HTMLImageElement>(`.torre-walk-layer[src$="/${scene}/ground.webp"]`);
        if(layer?.getAttribute("src")!==`${pack.sceneAssetRoot}/${scene}/ground.webp`)throw Error("The scene did not use its registered asset root");
        await layer.decode();
        const actor=stage.querySelector<HTMLImageElement>(".torre-actor-image")!;
        if(!actor.getAttribute("src")?.includes(`${hero}-explorer`))throw Error("Selected hero was lost");
        const target=(label:string)=>until(()=>doc.querySelector<HTMLButtonElement>(`[data-target][aria-label="${label}"]`),`Missing guide: ${label}`);
        (await target(first)).click();
        (await target(last)).click();
        const status=await until(()=>doc.querySelector<HTMLElement>(".torre-walk-arrival"),"Missing arrival from registered scene");
        const expected=scene==="torre"?[51,94]:[61,78];
        const foot=stage.querySelector<HTMLElement>(".torre-walk-actor")!;
        if(status.textContent!==last||doc.activeElement!==status||parseFloat(foot.style.left)!==expected[0]||parseFloat(foot.style.top)!==expected[1])throw Error("Arrival did not preserve the canonical destination");
      }
    } finally {frame.remove();}
  });
  await test("AC-135: two mid-walk redirects face along the new segment and only arrive at the final stand", async () => {
    const [{createRoot}, {createElement}, {WalkingScene}] = await Promise.all([
      import("react-dom/client"), import("react"), import("../src/adventure/WalkingScene.js"),
    ]);
    const shell = document.createElement("div");
    shell.className = "torre-walk-preview";
    Object.assign(shell.style, {width:"930px",height:"480px"});
    document.body.append(shell);
    const root = createRoot(shell), arrivals: string[] = [];
    const left = { id:"left", label:"Left fixture", stand:[35,90], at:[35,60] } as const;
    const right = { id:"right", label:"Right fixture", stand:[60,90], at:[60,60] } as const;
    try {
      root.render(createElement(WalkingScene, {sceneId:"torre",scene:SCENES.torre,sceneAssetRoot:"/assets/environments",hero:"max",start:[50,90],spots:[left,right],guide:right,onArrive: e => { arrivals.push(e.spotId); }}));
      const button = (id: string) => shell.querySelector<HTMLButtonElement>(`[data-spot-id="${id}"]`);
      const select = async (id: string) => (await until(() => button(id), `Button ${id} missing`)).click();
      const actor = await until(() => shell.querySelector<HTMLImageElement>(".torre-actor-image"), "Actor missing");
      const foot = actor.closest<HTMLElement>(".torre-walk-actor")!;
      const x = () => Number.parseFloat(foot.style.left);
      await select("right");
      await until(() => x()>52 && actor.dataset.facing==="derecha" ? true:null, "Actor did not face right on its route");
      if (getComputedStyle(actor).transform === "none") throw Error("Right direction did not flip the fallback sprite");
      const turningLeft = x();
      await select("left");
      await until(() => x()<turningLeft-1.5 && actor.dataset.facing==="izquierda" ? true:null, "Actor did not turn left from its actual position");
      if (getComputedStyle(actor).transform !== "none") throw Error("Left direction still flipped the fallback sprite");
      const turningRight = x();
      await select("right");
      await until(() => x()>turningRight+1.5 && actor.dataset.facing==="derecha" ? true:null, "Actor did not turn right from its actual position");
      if (arrivals.length) throw Error("A canceled route emitted arrival");
      await until(() => arrivals.length ? arrivals : null,"No arrival after redirects");
      await delay(90);
      if (arrivals.join() !== "right" || x() !== 60 || foot.style.top !== "90%") throw Error("Not exactly one arrival at the final stand");
    } finally { root.unmount(); shell.remove(); }
  });

  await test("AC-135: every segment of a real route has the logical facing and only right reflects the fallback", async () => {
    const [{createRoot}, {createElement}, {WalkingScene}] = await Promise.all([
      import("react-dom/client"), import("react"), import("../src/adventure/WalkingScene.js"),
    ]);
    const mount=document.createElement("div");mount.className="torre-walk-preview";
    Object.assign(mount.style,{width:"930px",height:"480px"});document.body.append(mount);
    const root=createRoot(mount);
    const target={id:"route",label:"Route fixture",stand:[57,64],at:[57,45]} as const;
    let reached=false,stop=false;
    const segments = [[[31,86],[50,86],"derecha"],[[50,86],[62,74],"derecha"],[[62,74],[57,64],"arriba"]] as const;
    const counts = [0,0,0], failed: string[] = [];
    try {
      root.render(createElement(WalkingScene,{sceneId:"torre",scene:SCENES.torre,sceneAssetRoot:"/assets/environments",hero:"max",start:[31,86],spots:[target],guide:target,onArrive:()=>{reached=true;}}));
      const button=await until(()=>mount.querySelector<HTMLButtonElement>("[data-target]"),"Missing route target");
      const actor=mount.querySelector<HTMLImageElement>(".torre-actor-image")!;
      const foot=actor.closest<HTMLElement>(".torre-walk-actor")!;
      function collect(){
        const x=Number.parseFloat(foot.style.left), y=Number.parseFloat(foot.style.top);
        segments.forEach(([[ax,ay],[bx,by],heading],i)=>{
          const dx=bx-ax, dy=by-ay;
          const t=((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy);
          if(t<.15||t>.85||Math.hypot(x-ax-t*dx,y-ay-t*dy)>.02)return;
          counts[i]=(counts[i]??0)+1;
          if(actor.dataset.facing!==heading||(getComputedStyle(actor).transform!=="none")!==(heading==="derecha")) failed.push(`segment ${i}: ${actor.dataset.facing}`);
        });
        if(!stop)requestAnimationFrame(collect);
      }
      requestAnimationFrame(collect);button.click();
      await until(()=>reached?true:null,"Multi-segment walk did not arrive");
      if(counts.some(n=>n<3)||failed.length)throw Error(`Coverage ${counts}; wrong facing ${failed.slice(0,3)}`);
    } finally {stop=true;root.unmount();mount.remove();}
  });

}
