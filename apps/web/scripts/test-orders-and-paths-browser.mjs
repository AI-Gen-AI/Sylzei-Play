import { spawn } from 'node:child_process';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import { createServer } from 'vite';
import { devToolsPort } from './devtools-port.mjs';
const delay = ms => new Promise(r => setTimeout(r, ms));
const choose = n => `(()=>{const s=document.querySelector('select');s.value=${n-1};s.dispatchEvent(new Event('change',{bubbles:true}));})()`;
const pick = text => `([...document.querySelectorAll('button')].find(b=>b.textContent.includes(${JSON.stringify(text)})) || [...document.querySelectorAll('button:not([data-route-order])')].find(b=>(b.getAttribute('aria-label')||'').includes(${JSON.stringify(text)})))`;
const click = text => `(${pick(text)}).click()`;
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
 await call('Page.navigate',{url:`http://127.0.0.1:${server.httpServer.address().port}/tests/orders-and-paths.html`});
 async function expect(expr){for(let i=0;i<60;i++){if(await js(`Boolean(${expr})`))return;await delay(80);}throw Error(expr);}
 async function capture(name){
  if (!process.env.SYLZEI_EVIDENCE_DIR) return;
  const {data}=await call('Page.captureScreenshot',{format:'png'});
  await writeFile(join(process.env.SYLZEI_EVIDENCE_DIR,name),Buffer.from(data,'base64'));
 }
 await expect("document.querySelector('h1')?.textContent==='Órdenes y caminos'");
 const [x,y]=await js(`(()=>{const b=${pick('Avanzar')};const r=b.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2];})()`);
 await call('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]}); await call('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
 await expect("document.querySelectorAll('[data-route-order]').length===1");
 await js(click('Avanzar')); await js(click('Avanzar')); await js(click('Soltar el carrito')); await expect("document.querySelector('[data-route-feedback]')?.textContent.includes('terminó en el destino')");
 await js(choose(3)); await expect("document.querySelector('[data-route-order=\"5\"]')");
 await js(click('Soltar el carrito')); await expect("document.querySelector('[data-route-blocked]')?.dataset.routeOrder==='4'");
 await js(click('Pedir pista')); await expect("document.querySelector('[data-route-hint]')?.dataset.routeOrder==='3'");
 await js(click('Dime qué orden va')); await expect("document.querySelector('[data-route-help]')?.textContent.includes('va «')");
 await expect('document.documentElement.scrollWidth<=innerWidth');
 // Revisión del 30/12, punto 4: todo lo que se toca mide 44x44 o más.
 const small = `[...document.querySelectorAll('button')].filter(b=>{const r=b.getBoundingClientRect();return r.width>0&&r.height>0&&(r.width<44||r.height<44);}).map(b=>b.textContent.trim()+' '+Math.round(b.getBoundingClientRect().width)+'x'+Math.round(b.getBoundingClientRect().height))`;
 await expect(`${small}.length===0`);
 await capture('Sylzei-3.6.2.02-tablero3-390.png');
 await js("document.querySelector('[data-route-order=\"3\"]').focus()");
 await call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:' ',code:'Space',windowsVirtualKeyCode:32}); await call('Input.dispatchKeyEvent',{type:'keyUp',key:' ',code:'Space',windowsVirtualKeyCode:32});
 await expect("document.querySelector('[data-route-order=\"3\"]').getAttribute('aria-pressed')==='true'");
 await js(click('Girar a la izquierda')); await js(click('Soltar el carrito')); await expect("document.querySelector('[data-route-feedback]')?.textContent.includes('terminó en el destino')");
 await capture('Sylzei-3.6.2.02-tablero3-resuelto-390.png');
 // Pantalla baja: 844x390, todo a la vista, sin desborde y sin bajar de 44 px.
 await call('Emulation.setDeviceMetricsOverride',{width:844,height:390,deviceScaleFactor:1,mobile:true});
 await expect('document.documentElement.scrollWidth<=innerWidth');
 await expect('document.documentElement.scrollHeight<=innerHeight+1');
 await expect(`${small}.length===0`);
 await capture('Sylzei-3.6.2.02-tablero3-844x390.png');
 // Predecir: la bandera se pone tocando una casilla, y todo sigue a 44 px.
 await call('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
 await js(choose(22));
 await expect("document.querySelector('[data-route-mode=\"predict\"]')");
 await expect(`${small}.length===0`);
 await capture('Sylzei-3.6.7.06-predecir-390.png');
 console.log('Chrome 390x844 y 844x390: toque CDP, solución, choque 4, pista que señala la orden 3 y dice cuál va, teclado Espacio, sustituir y resolver, sin desborde y con todo lo que se toca a 44 px o más: PASS');
} finally {sock?.close(); chrome.kill(); if(chrome.exitCode===null)await once(chrome,'exit'); await server.close(); await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});}
