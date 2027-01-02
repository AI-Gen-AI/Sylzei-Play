import { createServer } from 'vite';
import { spawn } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { devToolsPort } from './devtools-port.mjs';
const evidence=process.env.SYLZEI_GRAY_EVIDENCE_DIR;
if(evidence)await mkdir(evidence,{recursive:true});
const pause=ms=>new Promise(r=>setTimeout(r,ms));
const server=await createServer({root:'apps/web', server:{host:'127.0.0.1',port:0}});await server.listen();
const prefix=`http://127.0.0.1:${server.httpServer.address().port}`;
const profile=await mkdtemp(join(tmpdir(),'gray-test-'));
const chrome=spawn(process.env.CHROME_BIN??'google-chrome',['--headless=new','--disable-background-networking','--no-first-run','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank'],{stdio:'ignore'});
let ws;
try {
  const port=await devToolsPort(join(profile,'DevToolsActivePort'),{alive:()=>chrome.exitCode===null});
  const [tab]=await fetch(`http://127.0.0.1:${port}/json/list`).then(r=>r.json());
  ws=new WebSocket(tab.webSocketDebuggerUrl); await new Promise((resolve,reject)=>{ws.addEventListener('open',resolve,{once:true});ws.addEventListener('error',reject,{once:true});});
  let id=0; const pending=new Map();
  ws.addEventListener('message',event=>{const r=JSON.parse(event.data);const waiter=pending.get(r.id); if(waiter){pending.delete(r.id);r.error?waiter.reject(Error(JSON.stringify(r.error))):waiter.resolve(r.result);}});
  const cmd=(method,params={})=>new Promise((resolve,reject)=>{const next=++id;pending.set(next,{resolve,reject});ws.send(JSON.stringify({id:next,method,params}));setTimeout(()=>{if(pending.delete(next))reject(Error(method+' timed out'));},10000).unref();});
  const read=async(expression)=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description);return r.result.value;};
  async function query(phase){ for(let i=0;i<200;i++){const q=await read('document.querySelector("#review")?.dataset.phase');if(q===phase)return;if(q==='error')throw Error('review page failed');await pause(45);}throw Error('missing phase '+phase); }
  async function tap(label){const pos=await read(`(()=>{const b=[...document.querySelectorAll("button")].find(x=>x.textContent===${JSON.stringify(label)});if(!b)throw Error("button missing");const r=b.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);await cmd('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[pos]});await cmd('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});}
  await cmd('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
  await cmd('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
  for(const hero of ['max','nova']){
    await cmd('Page.navigate',{url:`${prefix}/tests/gray-zone-review.html?hero=${hero}`});await query('story');
    if(!await read(`document.body.textContent.includes(${JSON.stringify(hero==='max'?'Max':'Nova')})`))throw Error('wrong hero');
    await tap('Continuar'); await tap('Actividad de prueba'); await query('placeholder');
    if(await read('document.body.textContent.includes("Fin de la prueba.")'))throw Error('finish before placeholder');
    if(evidence){const image=await cmd('Page.captureScreenshot',{format:'png'});await writeFile(join(evidence,`AC-152-gris-${hero}.png`),Buffer.from(image.data,'base64'));}
    await tap('Continuar sin puntos'); await query('finished');
    if(!await read(`(async()=>document.body.textContent.includes("Fin de la prueba.") && document.activeElement?.tagName === "H1" && !(await indexedDB.databases()).length && !localStorage.length && !performance.getEntriesByType("resource").some(x=>x.name.includes("/assets/voice/") || x.name.includes("/assets/companions/")))()`))throw Error('unexpected side effects or no end');
    console.log(hero+': toque, cierre, foco, 0 bases IndexedDB y 0 voces/activos de acompañante');
  }
} finally {ws?.close();if(chrome.exitCode===null){chrome.kill('SIGTERM');await Promise.race([once(chrome,'exit'),pause(1800)]);}await server.close();await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});}
