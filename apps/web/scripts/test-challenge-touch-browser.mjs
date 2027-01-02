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
 await call('Page.navigate',{url:`http://127.0.0.1:${server.httpServer.address().port}/tests/challenge-touch.html`});
 async function expect(expr){for(let i=0;i<60;i++){if(await js(`Boolean(${expr})`))return;await delay(80);}throw Error(expr);}
 await expect("document.querySelector('#surface')?.dataset.ready==='true'");
 const center=id=>js(`(()=>{const r=document.querySelector('#${id}').getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()`);
 const location=value=>`document.querySelector('#piece').dataset.location==='${value}'`;
 const status=value=>`document.querySelector('#status').textContent==='${value}'`;
 const gesture=async (from,to,finish='touchEnd')=>{
  await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[from]});
  await call('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[to]});
  await call('Input.dispatchTouchEvent',{type:finish,touchPoints:[]});
 };
 const origin=await center('piece'), tray=await center('tray');
 await gesture(origin,{x:origin.x+26,y:origin.y});
 await expect(status('Toque detectado.'));
 await expect(location('box'));
 await gesture(origin,tray,'touchCancel');
 await expect(location('box'));
 await expect("document.querySelector('#surface').dataset.dragging==='false'");
 await gesture(origin,tray);
 await expect(location('tray'));
 await expect("!document.querySelector('#fallback').hidden && document.querySelector('#piece').textContent.includes('↶')");
 if(process.env.SYLZEI_EVIDENCE_DIR){
  const {data}=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.SYLZEI_EVIDENCE_DIR,'Sylzei-3.6.7.03-toque-390.png'),Buffer.from(data,'base64'));
 }
 const overlap=await js("(()=>{const a=document.querySelector('#box').getBoundingClientRect(),b=document.querySelector('#tray').getBoundingClientRect();return {x:(Math.max(a.left,b.left)+Math.min(a.right,b.right))/2,y:(a.top+a.bottom)/2}})()");
 await gesture(await center('piece'),overlap);
 await expect(location('box'));
 await expect(status('Devuelta a la caja.'));
 await gesture(await center('piece'),tray);
 await expect(location('tray'));
 await js("document.querySelector('#fallback').focus()");
 await call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32});
 await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
 await expect(location('box'));
 for(const pointerType of ['pen','mouse']){
  const from=await center('piece'), to=await center('tray');
  for(const [type,p,buttons] of [['mousePressed',from,1],['mouseMoved',to,1],['mouseReleased',to,0]])await call('Input.dispatchMouseEvent',{type,...p,button:'left',buttons,clickCount:1,pointerType});
  await expect(location('tray'));
  await js("document.querySelector('#fallback').click()");
  await expect(location('box'));
 }
 console.log('Chrome táctil 390x844: 26 px, cancelación sin escritura, arrastre a bandeja, retorno a la caja en solape, lápiz y ratón, y alternativa de teclado: PASS');
} finally {sock?.close(); chrome.kill(); if(chrome.exitCode===null)await once(chrome,'exit'); await server.close(); await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});}
