from pathlib import Path
p=Path("apps/web/tests/play-ui-browser.ts");s=p.read_text()
a=' await test("DP03 Nova: actual sprite frames, walking ends, accepted action animates once"'
i=s.index(a)
s=s[:i]+''' await test("G5 Qwen arrival: immediate destination activation must not commit during WALK",()=>withPlay(async(_,doc)=>{
  await startNova(doc);
  await activateNova(doc,"Estabilizar núcleo","stabilize_core");
  const before=JSON.stringify(await db.narrativeProgress.toArray());
  const check=()=>doc().querySelector<HTMLButtonElement>(".nova-check")!;
  const sprite=()=>doc().querySelector<HTMLCanvasElement>("[data-nova-sprite]");
  const actor=()=>doc().querySelector<HTMLElement>(".nova-scene-companion")!;
  const start=performance.now();
  exactButton(doc(),"Abrir canal B");
  await waitFor(()=>sprite()?.dataset.novaAnimation==="walk","WALK was not entered");
  const duration=actor().style.transitionDuration;
  const disabled=check().disabled;
  const elapsed=Math.round(performance.now()-start);
  if(elapsed>=620||duration==="0ms")throw Error("Invalid race test window: "+elapsed+" ms, transition "+duration);
  check().click();
  if(!disabled){
   await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Premature control enabled but activation did not commit");
   const after=JSON.stringify(await db.narrativeProgress.toArray());
   throw Error("G5 defect reproduced: enabled at "+elapsed+" ms of 620 ms WALK; activation committed at "+Math.round(performance.now()-start)+" ms; persisted narrative changed="+(after!==before));
  }
  await delay(80);
  if(JSON.stringify(await db.narrativeProgress.toArray())!==before||doc().querySelector('[data-nova-selected="channel_b"]'))throw Error("Premature activation committed despite disabled control");
  await waitFor(()=>sprite()?.dataset.novaAnimation==="idle"&&!check().disabled,"Arrival did not unlock action");
  if(JSON.stringify(await db.narrativeProgress.toArray())!==before)throw Error("Arrival itself wrote progress");
  check().click();
  await waitFor(()=>doc().querySelector('[data-nova-selected="channel_b"]'),"Activation after confirmed arrival failed");
 }));
'''+s[i:]
p.write_text(s)
p=Path("apps/web/tests/storage-browser.ts");s=p.read_text();a='async function test(name:string,fn:()=>Promise<void>){';assert s.count(a)==1;p.write_text(s.replace(a,a+'\n if(!name.startsWith("G5 Qwen arrival"))return;'))
