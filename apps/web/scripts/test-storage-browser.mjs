import {createServer} from "vite";
import {spawn} from "node:child_process";
import {mkdtemp,rm,mkdir,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {once} from "node:events";
import {createServer as createPortProbe} from "node:net";
import {devToolsPort} from "./devtools-port.mjs";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const profile=await mkdtemp(join(tmpdir(),"sylzei-browser-test-"));
let server,chrome,ws;
try {
  const probe=createPortProbe();
  await new Promise((ok,fail)=>{probe.once("error",fail);probe.listen(0,"127.0.0.1",ok);});
  const testPort=probe.address().port;
  await new Promise((ok,fail)=>probe.close(error=>error?fail(error):ok()));
  server=await createServer({root,server:{host:"127.0.0.1",port:testPort,strictPort:true},clearScreen:false});
  await server.listen();
  const address=server.httpServer.address();
  if(!address||typeof address==="string")throw Error("No local Vite port");
  const player=process.env.SYLZEI_ADVENTURE_PLAYER==="1";
  const evidenceDir=process.env.SYLZEI_EVIDENCE_DIR;
  const filter=process.env.SYLZEI_TEST_FILTER;
  const query=new URLSearchParams();
  if(filter)query.set("filter",filter);
  if(process.env.SYLZEI_TEST_SHARD)query.set("shard",process.env.SYLZEI_TEST_SHARD);
  if(player&&evidenceDir)query.set("capture","1");
  const entry=player?"/tools/adventure-player/index.html":"/tests/storage-browser.html";
  const url="http://127.0.0.1:"+address.port+entry+(query.size?"?"+query:"");
  let chromeError="";
  chrome=spawn(process.env.CHROME_BIN||"google-chrome",[
    "--headless=new","--no-first-run","--no-default-browser-check",
    "--disable-background-networking","--disable-sync","--disable-extensions",
    "--remote-debugging-address=127.0.0.1","--remote-debugging-port=0",
    "--user-data-dir="+profile,url,
  ],{stdio:["ignore","ignore","pipe"]});
  chrome.stderr.on("data",b=>{chromeError=(chromeError+b.toString()).slice(-4000);});
  chrome.on("error",e=>{chromeError+=String(e);});
  const port=await devToolsPort(join(profile,"DevToolsActivePort"),{alive:()=>chrome.exitCode===null});
  if(!port)throw Error("Chrome did not start: "+chromeError);
  let page;
  for(let i=0;i<100;i++){
    const tabs=await fetch("http://127.0.0.1:"+port+"/json/list").then(r=>r.json()).catch(()=>[]);
    page=tabs.find(t=>t.type==="page"&&t.url.startsWith(url));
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
    setTimeout(()=>{if(pending.delete(id))reject(Error("CDP timeout: "+method));},10000).unref();
  });
  await call("Runtime.enable");
  const captured=[];
  // A fixed outer viewport is part of the test rig, not of capturing evidence:
  // a short window leaves terrain and nucleus taps outside it and delivers nothing.
  await call("Emulation.setDeviceMetricsOverride",{width:1400,height:player?1300:1100,deviceScaleFactor:1,mobile:false});
  if(player)await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:"reduce"}]});
  if(evidenceDir)await mkdir(evidenceDir,{recursive:true});
  let result;
  // Aggregate runner budget for the growing suite; individual case deadlines unchanged.
  const suiteDeadline=Date.now()+480000;
  while(Date.now()<suiteDeadline){
    // The test page requests a real pointer gesture for audible playback.
    // No browser autoplay policy overrides or production-side test hooks.
    const media=await call("Runtime.evaluate",{expression:'document.querySelector("iframe")?.getAttribute("data-test-motion-pref")??null',returnByValue:true});
    const preference=media.result?.value;
    if(preference==="reduce"||preference==="no-preference"){
      await call("Emulation.setEmulatedMedia",{features:[{name:"prefers-reduced-motion",value:preference}]});
      await call("Runtime.evaluate",{expression:'document.querySelector("iframe")?.removeAttribute("data-test-motion-pref")'});
    }
    const keyRequest=await call("Runtime.evaluate",{expression:'(() => {const f=document.querySelector("iframe"),e=f?.contentDocument?.querySelector("[data-test-user-key]");if(!e)return null;const key=e.getAttribute("data-test-user-key");f.scrollIntoView({block:"center"});e.scrollIntoView({block:"center"});f.contentWindow.focus();e.focus();window.__sylzeiTestKey={target:e,value:key};return {key,focused:f.contentDocument.activeElement===e};})()',returnByValue:true});
    if(["Enter","r","Delete","Escape","Shift+F10"].includes(keyRequest.result?.value?.key)){
      const requestKey=keyRequest.result.value.key;
      const key=requestKey==="Shift+F10"?"F10":requestKey;
      const code=key==="r"?"KeyR":key, virtualKey=key==="Enter"?13:key==="r"?82:key==="Escape"?27:key==="F10"?121:46;
      const modifiers=key==="F10"?8:0;
      if(!keyRequest.result.value.focused)throw Error("Test target has no keyboard focus");
      await call("Page.bringToFront");
      await call("Input.dispatchKeyEvent",{type:"keyDown",key,code,modifiers,...(key==="Delete"||key==="Escape"||key==="F10"?{}:{text:key==="Enter"?"\r":key}),windowsVirtualKeyCode:virtualKey,nativeVirtualKeyCode:virtualKey});
      await call("Input.dispatchKeyEvent",{type:"keyUp",key,code,modifiers,windowsVirtualKeyCode:virtualKey,nativeVirtualKeyCode:virtualKey});
      await call("Runtime.evaluate",{expression:'(() => {const request=window.__sylzeiTestKey;delete window.__sylzeiTestKey;if(request?.target.getAttribute("data-test-user-key")===request?.value)request?.target.removeAttribute("data-test-user-key");})()'});
    }
    const gesture=await call("Runtime.evaluate",{expression:`(async () => {
      const frame=document.querySelector("iframe");
      const button=frame?.contentDocument?.querySelector("[data-test-user-gesture]");
      if(!button)return null;
      const mode=button.getAttribute("data-test-user-gesture");
      const checkedTap=mode?.startsWith("touch-stable:");
      const stableTap=checkedTap||button.matches('[data-nova-module][data-test-user-gesture="touch"]');
      frame.scrollIntoView({block:"center",inline:"start",behavior:stableTap?"instant":"auto"});
      if(!button.closest("[data-immersive-campo]"))button.scrollIntoView({block:"center",inline:"center",behavior:stableTap?"instant":"auto"});
      if(stableTap){
        const win=frame.contentWindow;
        const painted=()=>new Promise(resolve=>win.requestAnimationFrame(resolve));
        const geometry=()=>[frame.getBoundingClientRect(),button.getBoundingClientRect()].flatMap(({x,y,width,height})=>[x,y,width,height]);
        await painted();
        const before=checkedTap?geometry():null;
        await painted();
        if(!button.isConnected||button.disabled||button.getAttribute("data-test-user-gesture")!==mode)return null;
        if(before&&geometry().some((value,i)=>Math.abs(value-before[i])>.25))return null;
        const hit=button.getBoundingClientRect();
        if(!button.contains(frame.contentDocument.elementFromPoint(hit.x+hit.width/2,hit.y+hit.height/2)))return null;
      }
      const f=frame.getBoundingClientRect(),b=button.getBoundingClientRect();
      const tap=mode?.startsWith("touch:")?mode.slice(6).split(",").map(Number):null;
      const dest=mode?.startsWith("touch-move:")?mode.slice(11):null;
      const target=dest?frame.contentDocument.querySelector('[data-direct-cell="'+dest+'"],[data-c03-cell="'+dest+'"]'):null;
      const end=target?.getBoundingClientRect();
      const left=f.left+frame.clientLeft,top=f.top+frame.clientTop;
      const x=left+b.left+b.width*(tap?.[0]??.5),y=top+b.top+b.height*(tap?.[1]??.5);
      // Prove the gesture can land before dispatching it: outer window, iframe and control.
      const innerHit=frame.contentDocument.elementFromPoint(x-left,y-top);
      const reaches=!!innerHit&&(innerHit===button||button.contains(innerHit)||(!!target&&(innerHit===target||target.contains(innerHit))));
      // A click handler can already have queued the next gesture before CDP acknowledges this one.
      window.__sylzeiTestGesture={target:button,value:mode};
      return {x,y,touch:mode?.startsWith("touch"),hold:mode==="touch-hold",innerHit:reaches,outerHit:document.elementFromPoint(x,y)===frame,...(end&&{endX:left+end.left+end.width/2,endY:top+end.top+end.height/2})};
    })()`,awaitPromise:true,returnByValue:true});
    const point=gesture.result?.value;
    if(point&&(!point.outerHit||!point.innerHit))throw Error("Test gesture would not reach its control: outer="+point.outerHit+" inner="+point.innerHit+" at "+Math.round(point.x)+","+Math.round(point.y));
    if(point){
      if(point.touch){
        await call("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:point.x,y:point.y}]});
        if(point.hold)await sleep(540);
        if(Number.isFinite(point.endX)&&Number.isFinite(point.endY))for(let i=1;i<=7;i++){
          await call("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:point.x+(point.endX-point.x)*i/7,y:point.y+(point.endY-point.y)*i/7}]});
          await sleep(18);
        }
        await call("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      }else{
        const {x,y}=point;
        await call("Input.dispatchMouseEvent",{type:"mousePressed",x,y,button:"left",clickCount:1});
        await call("Input.dispatchMouseEvent",{type:"mouseReleased",x,y,button:"left",clickCount:1});
      }
      await call("Runtime.evaluate",{expression:'(() => {const request=window.__sylzeiTestGesture;delete window.__sylzeiTestGesture;if(request?.target.getAttribute("data-test-user-gesture")===request?.value)request?.target.removeAttribute("data-test-user-gesture");})()'});
    }
    const capture=await call("Runtime.evaluate",{expression:`(() => {
      const frame=document.querySelector("iframe"),target=frame?.contentDocument?.querySelector("[data-test-capture]");
      if(!target)return null;
      frame.setAttribute("data-test-frame-height",frame.height);
      if(target!==frame.contentDocument?.documentElement&&!target.getAttribute("data-test-capture")?.startsWith("p1-"))frame.height="1000";
      frame.scrollIntoView({block:"center",inline:"start"});
      if(target===frame.contentDocument?.documentElement)frame.contentWindow.scrollTo(0,0);
      else target.scrollIntoView({block:"center",inline:"center"});
      const f=frame.getBoundingClientRect(),r=target===frame.contentDocument?.documentElement?{left:0,top:0,width:frame.clientWidth,height:frame.clientHeight}:target.getBoundingClientRect();
      return {name:target.getAttribute("data-test-capture"),clip:{x:f.left+frame.clientLeft+r.left+window.scrollX,y:f.top+frame.clientTop+r.top+window.scrollY,width:r.width,height:r.height,scale:1}};
    })()`,returnByValue:true});
    const scene=capture.result?.value;
    if(scene){
      if(evidenceDir&&/^[a-z0-9-]+$/.test(scene.name)){
        const shot=await call("Page.captureScreenshot",{...(player?{format:"png"}:{format:"webp",quality:82}),clip:scene.clip,captureBeyondViewport:true});
        const filename=scene.name+(player?".png":".webp");
        await writeFile(join(evidenceDir,filename),Buffer.from(shot.data,"base64"));
        if(player)captured.push(filename);
        console.log("CAPTURE "+scene.name);
      }
      await call("Runtime.evaluate",{expression:`(() => {const f=document.querySelector("iframe");if(!f)return;f.height=f.getAttribute("data-test-frame-height")??"768";f.removeAttribute("data-test-frame-height");f.contentDocument?.querySelector("[data-test-capture]")?.removeAttribute("data-test-capture");})()`});
    }
    const reply=await call("Runtime.evaluate",{expression:"JSON.stringify(window.__sylzeiStorageTests ?? null)",returnByValue:true});
    result=JSON.parse(reply.result?.value??"null");
    if(result)break;
    await sleep(100);
  }
  if(!result)throw Error("Test page did not return results: "+errors.join("; "));
  if(!result.tests.length)throw Error("No browser tests matched the selector");
  if(player&&evidenceDir){
    const {evidenceSheet}=await import("../tools/adventure-player/evidence-sheet.mjs");
    await writeFile(join(evidenceDir,"index.html"),evidenceSheet(captured));
  }
  if(result.filter)console.log("FOCAL_BROWSER_FILTER "+result.filter);
  for(const test of result.tests)console.log((test.ok?"PASS ":"FAIL ")+test.name+(test.ok?"":" — "+test.error));
  console.log("STORAGE_BROWSER_REGISTERED "+result.registered);
  console.log("STORAGE_BROWSER "+result.tests.filter(t=>t.ok).length+"/"+result.tests.length);
  process.exitCode=result.tests.every(t=>t.ok)?0:1;
} finally {
  ws?.close();
  if(chrome&&chrome.exitCode===null){chrome.kill("SIGTERM");await Promise.race([once(chrome,"exit"),sleep(3000)]);}
  await server?.close();
  // Un perfil temporal que no se deja borrar no es un caso rojo: los casos ya se han escrito arriba.
  await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200}).catch(error=>console.error("No se pudo borrar el perfil temporal: "+String(error?.message??error)));
}
