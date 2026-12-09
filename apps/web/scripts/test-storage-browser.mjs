import {createServer} from "vite";
import {spawn} from "node:child_process";
import {mkdtemp,readFile,rm} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {once} from "node:events";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const root=resolve(fileURLToPath(new URL("..",import.meta.url)));
const profile=await mkdtemp(join(tmpdir(),"sylzei-browser-test-"));
let server,chrome,ws;
try {
  server=await createServer({root,server:{host:"127.0.0.1",port:0,strictPort:true},clearScreen:false});
  await server.listen();
  const address=server.httpServer.address();
  if(!address||typeof address==="string")throw Error("No local Vite port");
  const url="http://127.0.0.1:"+address.port+"/tests/storage-browser.html";
  let chromeError="";
  chrome=spawn(process.env.CHROME_BIN||"google-chrome",[
    "--headless=new","--no-first-run","--no-default-browser-check",
    "--disable-background-networking","--disable-sync","--disable-extensions",
    "--remote-debugging-address=127.0.0.1","--remote-debugging-port=0",
    "--user-data-dir="+profile,url,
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
    setTimeout(()=>{if(pending.delete(id))reject(Error("CDP timeout: "+method));},4000).unref();
  });
  await call("Runtime.enable");
  let result;
  for(let i=0;i<450;i++){
    const reply=await call("Runtime.evaluate",{expression:"JSON.stringify(window.__sylzeiStorageTests ?? null)",returnByValue:true});
    result=JSON.parse(reply.result?.value??"null");
    if(result)break;
    await sleep(100);
  }
  if(!result)throw Error("Test page did not return results: "+errors.join("; "));
  for(const test of result.tests)console.log((test.ok?"PASS ":"FAIL ")+test.name+(test.ok?"":" — "+test.error));
  console.log("STORAGE_BROWSER "+result.tests.filter(t=>t.ok).length+"/"+result.tests.length);
  process.exitCode=result.tests.every(t=>t.ok)?0:1;
} finally {
  ws?.close();
  if(chrome&&chrome.exitCode===null){chrome.kill("SIGTERM");await Promise.race([once(chrome,"exit"),sleep(3000)]);}
  await server?.close();
  await rm(profile,{recursive:true,force:true,maxRetries:8,retryDelay:200});
}
