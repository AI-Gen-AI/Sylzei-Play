import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createServer } from 'vite';
import { devToolsPort } from './devtools-port.mjs';
const delay = ms => new Promise(r => setTimeout(r, ms));
const root=fileURLToPath(new URL('..',import.meta.url));
const server=await createServer({root,server:{host:'127.0.0.1',port:0}}); await server.listen();
const profile=await mkdtemp(join(tmpdir(),'syl-routes-'));
const chrome=spawn(process.env.CHROME_BIN || 'google-chrome',['--headless=new','--disable-background-networking','--remote-debugging-port=0',`--user-data-dir=${profile}`]);
let sock;
try {
 const port=await devToolsPort(join(profile,'DevToolsActivePort'),{alive:()=>chrome.exitCode===null});
 const page=(await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(p=>p.type==='page');
 sock=new WebSocket(page.webSocketDebuggerUrl); await new Promise(r=>sock.addEventListener('open',r,{once:true}));
 let id=0;
 const call=(method,params={})=>new Promise((r,j)=>{const token=++id; const fn=e=>{const m=JSON.parse(e.data);if(m.id===token){sock.removeEventListener('message',fn);m.error?j(Error(JSON.stringify(m.error))):r(m.result);}};sock.addEventListener('message',fn);sock.send(JSON.stringify({id:token,method,params}));});
 const js=async expression => {const r=await call('Runtime.evaluate',{expression,returnByValue:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await call('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:1});
 await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
 await call('Page.navigate',{url:`http://127.0.0.1:${server.httpServer.address().port}/tests/challenge-level-list.html`});
 async function expect(expr){for(let i=0;i<60;i++){if(await js(`Boolean(${expr})`))return;await delay(80);}throw Error(expr);}
 const widths=[[390,844],[320,568],[820,1180],[1180,820]];
 await expect("document.querySelector('[data-level-group]')?.dataset.levelGroup==='8'");
 await expect("document.querySelector('[data-challenge-level=\"73\"]')?.getAttribute('aria-current')==='step'");
 await expect("document.querySelector('[data-challenge-level=\"80\"]')?.textContent.includes('Especial')");
 await expect("document.querySelector('[data-challenge-level=\"71\"]')?.textContent.includes('Hecho')");
 for(const [width,height] of widths){
  await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<600});
  await expect('document.documentElement.scrollWidth<=innerWidth');
  await expect("[...document.querySelectorAll('.challenge-levels button')].every(b=>{const r=b.getBoundingClientRect();return r.width>=44 && r.height>=44})");
  if(process.env.SYLZEI_EVIDENCE_DIR){
   const {data}=await call('Page.captureScreenshot',{format:'png'});
   await writeFile(join(process.env.SYLZEI_EVIDENCE_DIR,`Sylzei-3.6.7.02-niveles-${width}x${height}.png`),Buffer.from(data,'base64'));
  }
 }
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 const found=[];
 for(let i=1;i<=10;i++){
  await js(`document.querySelector('[data-select-level-group="${i}"]').click()`);
  await expect(`document.activeElement?.dataset.levelGroup==='${i}'`);
  found.push(...await js("[...document.querySelectorAll('[data-challenge-level]')].map(b=>+b.dataset.challengeLevel)"));
  await expect("document.querySelector('.challenge-levels__idea .challenge-levels__drawing')?.textContent.trim().length > 0");
  await expect('document.documentElement.scrollWidth<=innerWidth');
 }
 if(found.length!==100 || found.some((value,i)=>value!==i+1))throw Error('Levels are missing or repeated');
 await expect("document.querySelector('[data-challenge-level=\"100\"]')?.disabled");
 await js("document.querySelector('[data-challenge-level=\"100\"]').click()");
 await expect("document.querySelector('[data-level-opened]')?.dataset.levelOpened===''");
 await js("document.querySelector('[data-select-level-group=\"8\"]').click()");
 await expect("document.activeElement?.dataset.levelGroup==='8'");
 await js("document.querySelector('[data-challenge-level=\"73\"]').focus()");
 await call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
 await expect("document.querySelector('[data-level-opened]')?.dataset.levelOpened==='73'");
 console.log('Chrome local: 100 niveles sin duplicados, tramo actual primero, figuras y foco, sin desborde y controles >=44 px en cuatro tamaños, nivel no disponible no abre, teclado confirma nivel 73: PASS');
} finally {sock?.close(); chrome.kill(); if(chrome.exitCode===null)await once(chrome,'exit'); await server.close(); await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});}
