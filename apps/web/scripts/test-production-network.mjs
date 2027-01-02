import {preview} from "vite";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,rm,mkdir,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {once} from "node:events";
import {createServer as createPortProbe} from "node:net";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const profile=await mkdtemp(join(tmpdir(),"sylzei-browser-test-"));
let server,chrome,ws;
try {
  const probe=createPortProbe();
  await new Promise((ok,fail)=>{probe.once("error",fail);probe.listen(0,"127.0.0.1",ok);});
  const testPort=probe.address().port;
  await new Promise((ok,fail)=>probe.close(error=>error?fail(error):ok()));
  server=await preview({root,preview:{host:"127.0.0.1",port:testPort,strictPort:true},clearScreen:false});
  const address=server.httpServer.address();
  if(!address||typeof address==="string")throw Error("No local Vite port");
  const url="http://127.0.0.1:"+address.port+"/jugar";
  let chromeError="";
  chrome=spawn(process.env.CHROME_BIN||"google-chrome",[
    "--headless=new","--no-first-run","--no-default-browser-check",
    "--disable-background-networking","--disable-sync","--disable-extensions",
    "--remote-debugging-address=127.0.0.1","--remote-debugging-port=0",
    "--user-data-dir="+profile,"about:blank",
  ],{stdio:["ignore","ignore","pipe"]});
  chrome.stderr.on("data",b=>{chromeError=(chromeError+b.toString()).slice(-4000);});
  chrome.on("error",e=>{chromeError+=String(e);});
  let port;
  for(let i=0;i<100;i++){
    try {port=(await readFile(join(profile,"DevToolsActivePort"),"utf8")).split("\n")[0];break;}catch{}
    if(chrome.exitCode!==null)break;
    await sleep(100);
  }
  if(!port)throw Error("Chrome did not start: "+chromeError);
  let page;
  for(let i=0;i<100;i++){
    const tabs=await fetch("http://127.0.0.1:"+port+"/json/list").then(r=>r.json()).catch(()=>[]);
    page=tabs.find(t=>t.type==="page"&&t.url==="about:blank");
    if(page)break;
    await sleep(100);
  }
  if(!page)throw Error("No isolated test tab");
  ws=new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((ok,fail)=>{ws.addEventListener("open",ok,{once:true});ws.addEventListener("error",fail,{once:true});});
  let seq=0;
  const pending=new Map(),errors=[];
  ws.addEventListener("message",ev=>{
    const msg=JSON.parse(ev.data);
    if(msg.method==="Runtime.exceptionThrown")errors.push(msg.params.exceptionDetails.exception?.description??msg.params.exceptionDetails.text);
    const p=pending.get(msg.id);
    if(p){pending.delete(msg.id);msg.error?p.reject(Error(msg.error.message)):p.resolve(msg.result);}
  });
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++seq;pending.set(id,{resolve,reject});ws.send(JSON.stringify({id,method,params}));
    setTimeout(()=>{if(pending.delete(id))reject(Error("CDP timeout: "+method));},4000).unref();
  });
  await call("Runtime.enable");

  const origin=new URL(url).origin,requests=[],violations=[],intercepts=[];
  const classify=(request)=>{
    const u=new URL(request.url);
    if(u.protocol==="data:"||u.protocol==="blob:")return;
    if(u.origin!==origin)violations.push("External request: "+u.origin);
    if(!["GET","HEAD"].includes(request.method))violations.push("Unexpected method "+request.method);
    if(u.search||request.hasPostData||request.postData)violations.push("Query or body on request "+u.pathname);
    requests.push({method:request.method,path:u.pathname,origin:u.origin===origin?"local":"external"});
  };
  ws.addEventListener("message",ev=>{
    const msg=JSON.parse(ev.data);
    if(msg.method==="Network.requestWillBeSent")classify(msg.params.request);
    if(msg.method==="Network.webSocketCreated")violations.push("WebSocket created");
    if(msg.method==="Fetch.requestPaused"){
      const {request,requestId}=msg.params;
      const u=new URL(request.url);
      const allow=u.origin===origin||u.protocol==="data:"||u.protocol==="blob:";
      if(!allow)violations.push("External request prevented: "+u.origin);
      intercepts.push(call(allow?"Fetch.continueRequest":"Fetch.failRequest",allow?{requestId}:{requestId,errorReason:"BlockedByClient"}).catch(e=>{violations.push(String(e));}));
    }
  });
  await call("Network.enable");
  await call("Fetch.enable",{patterns:[{urlPattern:"*",requestStage:"Request"}]});
  await call("Page.enable");
  await call("Emulation.setDeviceMetricsOverride",{width:1280,height:720,deviceScaleFactor:1,mobile:false});
  const recordingDir=process.env.SYLZEI_CAPTURE_DIR;
  const captures=[];
  const frameWrites=[];
  if(recordingDir){
    await mkdir(recordingDir,{recursive:true});
    await call("Emulation.setDeviceMetricsOverride",{width:1200,height:1040,deviceScaleFactor:1,mobile:false});
    ws.addEventListener("message",({data})=>{
      const message=JSON.parse(data);
      if(message.method!=="Page.screencastFrame")return;
      const {metadata,data:jpeg,sessionId}=message.params;
      const name=`frame-${String(captures.length).padStart(5,"0")}.jpg`;
      captures.push({time:metadata.timestamp,name});
      frameWrites.push(writeFile(join(recordingDir,name),Buffer.from(jpeg,"base64")));
      void call("Page.screencastFrameAck",{sessionId});
    });
  }
  await call("Page.navigate",{url});
  const evaluate=async(expression)=>{const r=await call("Runtime.evaluate",{expression,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.text);return r.result?.value;};
  const until=async(expression,description)=>{const end=Date.now()+10000;while(Date.now()<end){if(await evaluate(expression))return;await sleep(100);}throw Error("Recording step failed: "+description);};
  const bySel=s=> "document.querySelector("+JSON.stringify(s)+")";
  const byText=t=> "Array.from(document.querySelectorAll('button')).find(b=>!b.disabled&&b.getClientRects().length&&b.textContent.includes("+JSON.stringify(t)+"))";
  async function click(expr,label,pause=420){
    await until("!!("+expr+")&&!("+expr+").disabled",label);
    const pt=await evaluate("(()=>{const e="+expr+";e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()");
    await call("Input.dispatchMouseEvent",{type:"mouseMoved",...pt});
    await call("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",clickCount:1,...pt});
    await call("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",clickCount:1,...pt});
    console.log("STEP "+label);
    await sleep(pause);
  }
  async function touchPoint(expr,scroll=true){
    await until("!!("+expr+")&&!("+expr+").disabled","Touch target");
    return evaluate(`(()=>{const e=${expr};if(${scroll})e.scrollIntoView({block:'nearest',inline:'nearest'});const r=e.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};})()`);
  }
  async function touch(expr,label,hold=0,end){
    const pt=await touchPoint(expr),destination=end?await touchPoint(end,false):null;
    await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[pt]});
    if(hold)await sleep(hold);
    if(destination)for(let i=1;i<=8;i++){
      await call("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:pt.x+(destination.x-pt.x)*i/8,y:pt.y+(destination.y-pt.y)*i/8}]});
      await sleep(24);
    }
    await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    console.log("STEP "+label);await sleep(recordingDir?300:120);
  }
  async function selectAdventure(id){
    await click(bySel('[data-world-alternative="'+id+'"]'),"Select "+id);
    await click(bySel('[data-world-launch="'+id+'"]'),"Enter "+id);
  }
  async function nova(id,touching=false){
    const device=bySel('[data-nova-module="'+id+'"]');
    if(touching)await touch(device,"Touch to inspect "+id);else await click(bySel('[data-station-option="'+id+'"]'),"Inspect from accessible device list: "+id,800);
    await until("!!"+bySel('[data-nova-travel="ARRIVED"] [data-nova-position="'+id+'"]'),"Arrival "+id);
    if(touching)await touch(bySel(".nova-check"),"Touch to activate "+id);else await click(bySel(".nova-check"),"Activate "+id,900);
  }
  await click(byText("Nueva travesía"),"Fresh local slot");
  await until("!!"+bySel("[data-world-slot]"),"World");
  const learning='[data-gx4-learning-v2="true"]';
  const snapshotLearning=async(name)=>{
    if(!recordingDir)return;
    const data=await call("Page.captureScreenshot",{format:"jpeg",quality:95});
    await writeFile(join(recordingDir,name+'.jpg'),Buffer.from(data.data,"base64"));
  };
  const verifyLearning=(certified,next)=>`(()=>{const p=${bySel(learning+'[open]')};if(!p)return false;const syn=p.querySelector('[data-learning-dimension="syn"]');return p.querySelectorAll('li[data-accredited="true"]').length===${certified}&&!!p.querySelector('[data-learning-next="${next}"]')&&p.querySelectorAll('.gx4-learning-pair [data-learning-dimension]').length===2&&syn?.textContent.includes('No interviene en la evolución')&&!syn.querySelector('button,meter,progress,[role=progressbar]');})()`;
  if(recordingDir){
    await call("Page.startScreencast",{format:"jpeg",quality:87,maxWidth:1200,maxHeight:1040,everyNthFrame:1});
  }
  await click(bySel('[data-nav="games"]'),"P1d view Retos before starting",200);
  await until("!!"+bySel('[data-ux3-screen="retos"]'),"Retos opens without entering a challenge");
  await click(bySel('[data-nav="collection"]'),"P1d initial collection",240);
  await until(verifyLearning(0,'understand'),"Fresh collection: zero credit, same three dimensions, separate Syn");
  await evaluate(bySel(learning)+".scrollIntoView({block:'center'});true");
  await sleep(recordingDir?1400:150);
  await snapshotLearning('gx04-p1d-collection-initial-desktop');
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await evaluate(bySel(learning)+".scrollIntoView({block:'start'});true");
  await sleep(recordingDir?1400:150);
  await snapshotLearning('gx04-p1d-collection-initial-mobile');
  await touch(byText("Cerrar aprendizaje"),"P1d close the initial learning panel by touch");
  await until("!"+bySel(learning+'[open]')+"&&document.activeElement==="+bySel(learning+' summary'),"Touch closed and restored focus");
  await call("Emulation.setDeviceMetricsOverride",{width:recordingDir?1200:1280,height:recordingDir?1040:720,deviceScaleFactor:1,mobile:false});
  if(!await evaluate("!!"+bySel('[data-ux3-screen="map"]')))await click(bySel('[data-nav="map"]'),"Open map");
  await click(bySel('[data-world-explore]'),"Open Max exploration on the production build");
  const maxScene='[aria-label="Campo de los Ensayos"][data-exploration-position]';
  const obj=step=>bySel('[data-campo-next='+JSON.stringify(step)+']');
  await until("!!"+obj("Sendero")+"&&!"+byText("Entrar en aventura de Max"),"New Max sees the goal without an early portal");
  if(recordingDir){
    await evaluate(bySel(maxScene)+".scrollIntoView({block:'center'});true");
    await sleep(950);
  }
  async function closeCheck(marker,closeText,opener,touch=false){
    await click(bySel(opener),"Open "+marker,200);
    const dialog=bySel('[data-gx4-sheet="'+marker+'"]:modal');
    await until("!!"+dialog,"Top layer "+marker);
    const hit=await evaluate(`(()=>{const d=${dialog},e=d.querySelector('header button');d.scrollTop=d.scrollHeight;const r=e.getBoundingClientRect();const x=r.x+r.width/2,y=r.y+r.height/2;return {x,y,valid:r.width>=44&&r.height>=44&&r.top>=0&&r.bottom<=innerHeight&&document.elementFromPoint(x,y)?.closest('button')===e};})()`);
    if(!hit.valid)throw Error("Close control outside viewport: "+marker);
    if(recordingDir){
      const still=await call("Page.captureScreenshot",{format:"jpeg",quality:91});
      await writeFile(join(recordingDir,"gx04-"+marker+"-landscape.jpg"),Buffer.from(still.data,"base64"));
      await sleep(1000);
    }
    if(touch){
      await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:hit.x,y:hit.y}]});
      await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    }else await click(byText(closeText),"Close "+marker,250);
    await until("!"+dialog+"&&document.activeElement==="+bySel(opener),"Close "+marker+" and restore focus");
    console.log("STEP Closed "+marker+" and restored focus by "+(touch?"touch":"mouse"));
    if(recordingDir)await sleep(550);
  }
  const terrain=bySel('.exploration-map--p1');
  const toward=async(x,y,label)=>{
    const pt=await evaluate(`(()=>{const e=${terrain},r=e.getBoundingClientRect();return {x:r.left+r.width*${x}/300,y:r.top+r.height*${y}/200};})()`);
    await call("Input.dispatchMouseEvent",{type:"mouseMoved",...pt});
    await call("Input.dispatchMouseEvent",{type:"mousePressed",button:"left",clickCount:1,...pt});
    await call("Input.dispatchMouseEvent",{type:"mouseReleased",button:"left",clickCount:1,...pt});
    await until(`(()=>{const s=${bySel(maxScene)},p=s.dataset.explorationPosition.split(',').map(Number);return s.dataset.explorationTravel==='idle'&&Math.hypot(p[0]-${x},p[1]-${y})<1;})()`,"Reached terrain "+label);
    console.log("STEP Walked on the world toward "+label);
  };
  await click(byText("Guía y controles"),"Show accessible controls");
  await click(bySel(maxScene+" summary"),"Show accessible route guide");
  await click(bySel(maxScene+' button[aria-label="Núcleo"]'),"Diagonal blocked by the rock");
  await until("!!"+bySel(maxScene+'[data-exploration-travel="blocked"][data-exploration-position="50.000,151.000"]'),"Blocked route does not move Max");
  await toward(150,155,"Sendero");
  await until("!!"+obj("Claro"),"Route tells the player to continue toward Claro");
  await click(bySel('[aria-label="Examinar la raíz en el mapa"]'),"Examine the obstacle on the trail");
  await until("!!"+bySel('[data-examined="true"]'),"Visible root discovery");
  await toward(228,144,"Claro");
  await until("!!"+obj("Núcleo"),"Route tells the player what to find next");
  await click(bySel('[aria-label="Examinar la mesa de los reflejos en el mapa"]'),"Discover the reflection table in the world");
  await click(bySel('[data-socket="hacia-el-sendero"]'),"Try a socket at a different height");
  await until("document.body.textContent.includes('no está a la misma altura')","Explain the mismatch");
  await click(bySel('[data-socket="junto-al-surco"]'),"Align height and distance");
  await until("!!"+bySel('[data-reflection-aligned="true"]'),"Light the vein from the table to the core");
  await click(byText("Volver al sendero"),"Close the in-world inspection");
  await toward(250,83,"Núcleo");
  await until("!!"+obj("Activar el núcleo"),"Only arrival reveals a local activation action");
  await click(byText("Activar núcleo"),"Light local core");
  await until("!!"+bySel('[data-core-active="true"]')+"&&!!"+bySel('[data-campo-restoration="lit"]'),"Temporary manifestation in the scene");
  await click(byText("Apagar núcleo"),"Extinguish local core");
  await until("!!"+bySel('[data-core-active="false"]'),"Unlit core");
  await click(byText("Activar núcleo"),"Light local core again");
  const returnPosition=await evaluate(bySel(maxScene)+".dataset.explorationPosition");
  await click(byText("Entrar en aventura de Max"),"Enter the existing Max adventure");
  await until("!!"+bySel('[data-gx3-campo][data-story-node="N1"] [data-gx3-station="N1"]'),"Max N1 continues from the world");
  await click(byText("Activar Visión de Patrones"),"Max N2");
  await until("!!"+bySel('[data-max-c03-step="A"]'),"Recognition board");
  await click(bySel(learning+' summary'),"P1d read the learning panel inside Campo before evidence",220);
  await until(verifyLearning(0,'understand'),"Local light and reflection have not granted credit");
  await evaluate(bySel(learning)+".scrollIntoView({block:'center'});true");
  await sleep(recordingDir?1250:100);
  await snapshotLearning('gx04-p1d-campo-initial-desktop');
  await click(byText("Cerrar aprendizaje"),"P1d close learning and continue the same challenge",180);
  await click(bySel('[data-c03-choice="2"]'),"Incorrect asymmetric figure");
  await until("document.body.textContent.includes('Aún no coincide')","Recoverable recognition error");
  await click(bySel('[data-c03-choice="1"]'),"Confirm independent A");
  await click(byText("Siguiente"),"Open independent B");
  const piece=bySel('[data-c03-piece="3:0"]');
  await until("!!"+piece,"Displaced piece is the keyboard target");
  await evaluate(piece+".focus();true");
  await call("Input.dispatchKeyEvent",{type:"keyDown",key:"Enter",code:"Enter",text:"\r",windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
  await call("Input.dispatchKeyEvent",{type:"keyUp",key:"Enter",code:"Enter",windowsVirtualKeyCode:13,nativeVirtualKeyCode:13});
  await until("!!"+bySel('[data-c03-confirmed="B"]'),"Keyboard diagnosis confirmed");
  await click(byText("Siguiente"),"Open independent C");
  await click(bySel('[data-c03-movable]'),"Select movable crystal");
  await click(bySel('[data-c03-cell="4:0"]'),"Move crystal to its reflection");
  await click(byText("Comprobar reflejo"),"Confirm repaired reflection");
  await click(byText("Continuar aventura"),"Resume saved story");
  await until("!!"+bySel('[data-story-node="N3"]'),"Max persisted N3");
  await until("!!"+bySel('[data-gx3-station="N3"] [data-campo-restoration="insight"]'),"Insight lights only the first station");
  await click(bySel(".direct-utilities .gx4-disclosure:nth-child(2) summary"),"Open Max board help");
  await click(byText("Cerrar ayuda de Max"),"Close Max board help without replacing the board");
  await until("!"+bySel(".direct-utilities .gx4-disclosure:nth-child(2)[open]"),"Max board help closed");
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await sleep(250);
  const cell=(x,y)=>bySel('[data-direct-cell="'+x+','+y+'"]');
  const tool=name=>bySel('.gx4-piece-tools[data-shown="true"] [aria-label="'+name+'"]');
  await touch(bySel('[aria-label="Pieza Cristal"]'),"P1a select a crystal with touch");
  await touch(cell(6,1),"P1a place a crystal without guidance");
  await until(cell(6,1)+"?.getAttribute('aria-description')?.endsWith('arriba')","Initial orientation");
  await touch(cell(6,1),"P1a hold to open local actions without rotating",545);
  await until("!!"+tool("Girar pieza 90 grados")+"&&"+cell(6,1)+"?.getAttribute('aria-description')?.endsWith('arriba')","Held piece and action bar");
  if(recordingDir){
    const still=await call("Page.captureScreenshot",{format:"jpeg",quality:93});
    await writeFile(join(recordingDir,"gx04-p1-max-touch.jpg"),Buffer.from(still.data,"base64"));
    await sleep(850);
  }
  await touch(tool("Girar pieza 90 grados"),"P1a explicitly rotate from the local action bar");
  await until(cell(6,1)+"?.getAttribute('aria-description')?.endsWith('derecha')","Context rotation");
  await touch(cell(6,1),"P1a native drag preserves the rotated crystal",0,cell(6,2));
  await until(cell(6,2)+"?.getAttribute('aria-description')?.endsWith('derecha')&&"+cell(6,1)+"?.getAttribute('aria-description')==='Casilla libre'","Native touch drop");
  await touch(tool("Deshacer desde la pieza"),"P1a Undo restores the crystal to the original cell");
  await until(cell(6,1)+"?.getAttribute('aria-description')?.endsWith('derecha')","Undo preserved orientation");
  await click(byText("Deshacer pieza"),"Undo the context rotation");
  await click(byText("Deshacer pieza"),"Undo initial placement before continuing the same puzzle");
  await until("!!"+bySel('[data-max-draft="false"]'),"P1a untouched learning draft after all operations were undone");
  await call("Emulation.setDeviceMetricsOverride",{width:recordingDir?1200:1280,height:recordingDir?1040:720,deviceScaleFactor:1,mobile:false});
  await sleep(250);
  const aria=label=>bySel('button[aria-label="'+label+'"]');
  const confirm=()=>click(byText("Comprobar equilibrio"),"Check the confirmed construction",240);
  const place=async(kind,face,x,y,repair=false)=>{
    await click(aria("Pieza "+kind),"Select "+kind,75);
    const preview=bySel('[data-core-preview]');
    if(await evaluate("!!"+preview)){
      const desired={arriba:"0",derecha:"90",abajo:"180",izquierda:"270"}[face];
      for(let i=0;i<4&&!await evaluate(preview+".dataset.corePreview==="+JSON.stringify(desired));i++){
        await click(aria("Girar pieza 90 grados"),"Rotate "+kind,75);
      }
      await until(preview+".dataset.corePreview==="+JSON.stringify(desired),"Exact orientation "+kind);
    }else await click(aria("Orientación "+face),"Orient "+kind,75);
    await click(aria((repair?"Casilla ":"Colocar o retirar pieza ")+x+","+y),"Place "+kind,95);
  };
  await place("Cristal","izquierda",6,1);
  await place("Filamento","arriba",5,2);
  await place("Anclaje","abajo",6,3);
  await confirm();
  await until("!!"+bySel('[data-story-variant="var.max.construction_2"]'),"Second construction");
  await until("!!"+bySel('[data-campo-restoration="span"]'),"Only the first constructed section lights");
  await place("Cristal","abajo",1,5);
  await place("Filamento","derecha",3,4);
  await place("Anclaje","izquierda",4,5);
  await confirm();
  await until("!!"+bySel('[data-campo-journey="N4"]'),"Resonator within the same journey");
  await until("!!"+bySel('[data-campo-restoration="crossing"]'),"Both spans now carry light");
  await click(aria("Casilla 5,2"),"Inspect the discordant shard",100);
  await click(aria("Retirar pieza"),"Move the broken shard out of the circuit",100);
  await place("Filamento","derecha",5,2,true);
  await place("Anclaje","izquierda",4,1,true);
  await confirm();
  await until("!!"+bySel('[data-campo-journey="N5"]')+"&&!!"+bySel('[data-max-world-restored="true"]'),"Restored resonator confirmed");
  await until("!!"+bySel('[data-campo-restoration="relay"]')+"&&!"+bySel('[data-campo-restoration="restored"]'),"Restoration awaits final narrative confirmation");
  await click(byText("Finalizar aventura"),"Finish the existing Max journey");
  await until("!!"+bySel('[data-story-completed="true"] [data-campo-restoration="restored"]'),"Max adventure persisted as complete");
  await click(bySel('[data-gx3-learning] summary'),"Read qualitative Syl, Zei and separate Syn");
  await until("document.querySelector('[data-gx3-learning][open]')?.textContent.includes('No interviene en la evolución')","Syn is independent from the evolution conditions");
  // The new-slot C03 steps are practice, not the legacy comprehension evidence.
  await until(verifyLearning(1,'apply'),"C03 route restores the scene without accrediting application or evolution");
  await until(bySel(learning+' summary')+"?.textContent.includes('I. Explorador')","New-slot Max stays in its saved Explorer form");
  await evaluate(bySel(learning)+".scrollIntoView({block:'center'});true");
  await sleep(recordingDir?2200:250);
  await snapshotLearning('gx04-p1d-campo-after-c03-desktop');
  const zei=()=>bySel(learning+' [data-learning-dimension="zei"] dd strong');
  const finalZei=await evaluate(zei()+"?.textContent");
  if(finalZei!=="Aplicación en práctica")throw Error("Unexpected stored practice state at Max closure");
  await click(byText("Cerrar aprendizaje"),"P1d close the confirmed learning panel",170);
  await click(byText("Volver al Campo"),"Return to the same spot in Campo after N5");
  await until("!!"+bySel('[data-exploration-position='+JSON.stringify(returnPosition)+']')+"&&!!"+bySel('[data-campo-restoration="restored"]'),"Confirmed terrain restored at the entry coordinates");
  await until("!!"+bySel('[data-campo-status="restored"]'),"Saved restoration is visible from exploration");
  await sleep(1800);
  await click(byText("Volver al mundo"),"Exit adventure view through its compact HUD");
  const compareZei=async(label)=>{
    await click(bySel('[data-nav="collection"]'),label);
    await until(verifyLearning(1,'apply')+"&&"+zei()+"?.textContent==="+JSON.stringify(finalZei),"Mis Sylzei and the Max closure agree for the new C03 save");
    await evaluate(bySel(learning)+".scrollIntoView({block:'center'});true");
  };
  await compareZei("P1e Mis Sylzei agrees with the saved Campo closure");
  await snapshotLearning('gx04-p1e-zei-collection-desktop');
  await call("Page.reload");
  await until("!!"+bySel('[data-world-slot]'),"Saved world reopened to check Zei");
  await compareZei("P1e Mis Sylzei shows the same Zei after a reload");
  await click(bySel('[data-nav="map"]'),"Open the saved Max closure after reloading");
  await selectAdventure("max");
  await until("!!"+bySel('[data-story-completed="true"]'),"Max closure must still be completed after reopening");
  await until("!!"+bySel('[data-closure-world]')+"&&!!"+bySel('[data-closure-practiced]')+"&&!!"+bySel('[data-closure-next]'),"P1f Max separates world restoration, saved credit and next action");
  await until("!!"+bySel('[data-closure-action="otro-reto"]')+"&&!!"+bySel('[data-closure-action="practicar"]'),"P1f Max offers the eligible challenge separately from replay");
  if(recordingDir){await evaluate(bySel('[data-closure-summary]')+".scrollIntoView({block:'center'});true");await snapshotLearning('gx04-p1f-max-closure');await sleep(900);}
  await click(bySel(learning+' summary'),"P1e Max closure agrees with Mis Sylzei after reload",190);
  await until(verifyLearning(1,'apply')+"&&"+zei()+"?.textContent==="+JSON.stringify(finalZei),"Same saved Zei in the direct closure and Mis Sylzei after reloading");
  if(!await evaluate("!!"+bySel('[data-ux3-screen="map"]')))await click(bySel('[data-nav="map"]'),"Open world map to explore with Nova");
  await click(bySel('[data-world-explore]'),"Reenter through the single exploration entry");
  await touch(bySel('[aria-label="Elegir a Nova"]'),"Choose Nova to find the relay");
  await until("!!"+bySel('[data-exploration-companion="Nova"] .gx4-nova-exploration-objective')+"&&document.querySelectorAll('[data-gx4-route-suggestion=true]').length===2","Nova has two walkable approaches and a clear goal");
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
  for(const [label,point] of [["Sendero","1,1"],["Conductos","1,0"],["Relé","2,0"]]){
    await touch(bySel('.gx4-nova-map [aria-label='+JSON.stringify(label)+']'),"Follow the world signal: "+label);
    await until("!!"+bySel('[data-exploration-travel="ARRIVED"][data-exploration-origin='+JSON.stringify(point)+']'),"Confirmed arrival at "+label);
  }
  await touch(byText("Investigar relé"),"Investigate at the actual relay");
  await until("!"+byText("Investigar relé")+"&&!!"+byText("Abrir relé de Nova"),"Investigation reveals one action, not duplicate controls");
  await touch(byText("Abrir relé de Nova"),"Enter the existing Nova adventure from the physical relay");
  await touch(byText("Volver a la Ciudadela"),"Leave the narrative and retain the actual exploration point");
  await until("!!"+bySel('[data-exploration-companion="Nova"] [data-exploration-origin="2,0"]')+"&&!!"+byText("Abrir relé de Nova"),"Correct point and investigation after the return");
  await touch(byText("Abrir relé de Nova"),"Resume at the same relay");
  await click(byText("Investigar la conexión"),"Enter Nova laboratory");
  await until("!!"+bySel('[data-nova-module="calibrate_emitter"]'),"Nova N2");
  await call("Emulation.setDeviceMetricsOverride",{width:667,height:375,deviceScaleFactor:1,mobile:false});
  await sleep(260);
  await closeCheck("help","Cerrar ayuda",'[data-game-hud] button[aria-label="Ayuda"]',true);
  await closeCheck("settings","Cerrar configuración",'[data-game-hud] button[aria-label="Configuración"]',true);
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await sleep(300);
  const fault=copy=>"!!"+bySel('[data-relay-outcome="INSUFFICIENT"]')+"&&"+bySel(".nova-inspect")+"?.textContent.includes("+JSON.stringify(copy)+")";
  const edgeCount=n=>"document.querySelectorAll('[data-relay-wire][data-powered=true]').length==="+n;
  await nova("calibrate_emitter",true);
  await until(fault("entrada necesaria"),"Blocked emitter with its own cause");
  await nova("channel_b",true);
  await until(fault("no recibe señal en su entrada")+"&&!"+bySel("[data-relay-wire]"),"Blocked channel without revealing other links");
  await nova("stabilize_core",true);
  await nova("channel_b",true);
  await until(edgeCount(1),"Flow to channel B only");
  if(recordingDir){
    await evaluate("document.querySelector('.nova-network').scrollIntoView({block:'start'});true");
    await sleep(500);
    const still=await call("Page.captureScreenshot",{format:"jpeg",quality:92});
    await writeFile(join(recordingDir,"gx04-p1b-nova-touch.jpg"),Buffer.from(still.data,"base64"));
  }
  await touch(byText("Deshacer"),"Disconnect only the last activated device");
  await until(edgeCount(0)+"&&"+bySel(".nova-circuit-change")+"?.textContent.includes('desconectado')","Undo removes the visible signal");
  await nova("channel_a",true);
  await nova("calibrate_emitter",true);
  await until(fault("entrada necesaria")+"&&"+edgeCount(1),"Emitter blocked without dropping the confirmed channel");
  await until("!!"+bySel('[data-nova-help-warning]')+"&&!"+bySel('[data-tech-scan]'),"P1f visible aid notice precedes A2");
  if(recordingDir){await evaluate(bySel('[data-nova-help-warning]')+".scrollIntoView({block:'center'});true");await snapshotLearning('gx04-p1f-nova-warning');await sleep(650);}
  await touch(byText("Ver conexiones"),"Open Nova Tech-Scan");
  await until("!!"+bySel("[data-tech-scan]")+"&&document.querySelectorAll('[data-relay-wire]').length===4","Committed Nova aid");
  await touch(byText("Cerrar pista de Nova"),"Close Tech-Scan and return to the relay");
  await until("!"+bySel("[data-tech-scan]")+"&&!!"+bySel('[data-relay-outcome="INSUFFICIENT"]')+"&&document.querySelectorAll('[data-relay-wire]').length===1","Closure preserves the confirmed link and hides guided-only traces");
  await touch(byText("Reiniciar relé"),"Reset only the current circuit");
  await until("!"+bySel("[data-nova-selected]")+"&&"+edgeCount(0)+"&&"+bySel(".nova-circuit-change")+"?.textContent.includes('apagados')","Confirmed reset does not display signal");
  await call("Emulation.setDeviceMetricsOverride",{width:recordingDir?1200:1280,height:recordingDir?1040:720,deviceScaleFactor:1,mobile:false});
  await sleep(250);
  await nova("stabilize_core");
  await nova("channel_b");
  await nova("channel_a");
  await nova("calibrate_emitter");
  await until("!!"+bySel('[data-world-powered="true"]'),"Committed restoration");
  await click(byText("Explorar otra red"),"Continue to the distinct N3 circuit");
  await until("!!"+bySel('[data-nova-node="N3"]')+"&&!"+bySel("[data-relay-wire]"),"N3 begins without the N2 graph");
  await nova("terminal");
  await until(fault("señal comprobada"),"Terminal cause differs in the new network");
  for(const id of ["source","filter","sensor","terminal"])await nova(id);
  await until("!!"+bySel('[data-world-powered="true"]')+"&&"+edgeCount(3),"N3 restores its three confirmed routes");
  await sleep(1300);
  await click(bySel('[data-nav="map"]'),"Return to world");
  await selectAdventure("nova");
  await until("!!"+bySel('[data-world-powered="true"]'),"Reentered restored relay");
  await sleep(900);

  await call("Page.reload");
  await until("!!"+bySel("[data-world-slot]"),"Direct world resume after reload");
  if(!await evaluate("!!"+bySel('[data-ux3-screen="map"]')))await click(bySel('[data-nav="map"]'),"Open map after reload");
  await selectAdventure("nova");
  await until("!!"+bySel('[data-world-powered="true"]'),"Reload restores committed relay");
  await sleep(500);
  await click(byText("Volver a la Ciudadela"),"Complete the solved N3 narrative path");
  await click(byText("Finalizar aventura de Nova"),"Save the Nova narrative closure before starting practice");
  await until("!!"+bySel('[data-nova-completed="true"]'),"Canonical Nova completed");
  async function catalogReplay(){
    await click(bySel('[data-nav="map"]'),"P1e map before opening a saved adventure practice");
    await click(byText("Mis aventuras"),"P1e open the adventure catalog");
    await click(bySel('[data-adventure-replay="nova"]'),"P1e open Nova practice");
  }
  await catalogReplay();
  await click(byText("Investigar la conexión"),"P1e begin a new Nova practice");
  await nova("stabilize_core");
  await nova("channel_b");
  await until(edgeCount(1),"The practice point has a single live connection");
  await click(byText("Ver conexiones"),"P1e show and save the practice hint");
  await until("!!"+bySel('[data-tech-scan]'),"Practice hint made visible after save");
  await evaluate(bySel('.nova-network')+".scrollIntoView({block:'center'});true");
  await sleep(recordingDir?1300:150);
  await click(byText("Volver a Mis aventuras"),"P1e leave practice without changing the original story");
  await call("Page.reload");
  await until("!!"+bySel('[data-world-slot]'),"Local save identified after reload");
  await call("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:false});
  await catalogReplay();
  await until("!!"+bySel('[data-replay-resume="resumed"]')+"&&"+edgeCount(1)+"&&document.querySelectorAll('[data-relay-wire]').length===4","The exact saved signal and available guide are visible after a reload");
  await snapshotLearning('gx04-p1e-nova-replay-mobile');
  await evaluate(bySel('.nova-network')+".scrollIntoView({block:'start'});true");
  await sleep(recordingDir?1900:150);
  await snapshotLearning('gx04-p1e-nova-replay-signal');
  if(recordingDir){
    await sleep(950);
    await call("Page.stopScreencast");
    await Promise.all(frameWrites);
    if(captures.length<35)throw Error("Recording did not capture gameplay movement");
    const concat=captures.map((frame,i)=>{
      const d=i===captures.length-1?1:Math.min(4,Math.max(1/30,captures[i+1].time-frame.time));
      return `file '${frame.name}'\nduration ${d.toFixed(4)}`;
    });
    concat.push(`file '${captures.at(-1).name}'`);
    await writeFile(join(recordingDir,"frames.ffconcat"),"ffconcat version 1.0\n"+concat.join("\n")+"\n");
  }
  await Promise.all(intercepts);
  const local=requests.filter(r=>r.origin==="local");
  if(!local.some(r=>r.path.includes("/assets/")&&r.path.endsWith(".js"))||!local.some(r=>r.path==="/content/max-adventure.alpha.json"))throw Error("Expected production bundle and Max content not observed");
  const report={scenario:"P1f visible A2 notice and separate closure and eligible practice actions, P1e same Zei across Campo and collection after reload, Nova practice cursor and saved signal restored from production storage, P1d three qualitative milestones and independent Syn, touch close and focus, fresh Inicio to Retos and Mis Sylzei, preserved GX03 Campo, GX04 P1c field orientation and Nova world-to-story return, GX04 Max board help and P1a native touch hold/rotate/drag/undo, help/settings trusted touch in Nova landscape, five restoration beats, contextual return, Nova N2 native touch, faults, confirmed signal, undo/reset, A2 close, N3 transfer and reload/resume",browser:"Chrome headless",bundle:"Vite production preview on loopback",totalRequests:requests.length,localRequests:local.length,externalRequests:requests.length-local.length,violations,uncaughtErrors:errors,paths:[...new Set(local.map(r=>r.method+" "+r.path))].sort()};
  console.log("NETWORK "+JSON.stringify(report));
  if(violations.length||errors.length)throw Error("Production network or runtime gate failed");
  console.log("PRODUCTION_NETWORK PASS");
} finally {
  ws?.close();
  if(chrome&&chrome.exitCode===null){chrome.kill("SIGTERM");await Promise.race([once(chrome,"exit"),sleep(3000)]);}
  await new Promise(resolve=>server?.httpServer?server.httpServer.close(()=>resolve()):resolve());
  await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});
}
