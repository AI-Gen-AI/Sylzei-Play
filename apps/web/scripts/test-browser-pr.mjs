import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const shards=4;
const suite=fileURLToPath(new URL('./test-storage-browser.mjs',import.meta.url));
const env={...process.env};
delete env.SYLZEI_TEST_FILTER;
delete env.SYLZEI_EVIDENCE_DIR;

function launch(shard){
 return new Promise(resolve=>{
  const start=new Date().toISOString();
  const child=spawn(process.execPath,[suite],{env:{...env,SYLZEI_TEST_SHARD:`${shard}/${shards}`},stdio:['ignore','pipe','pipe']});
  const pid=child.pid;
  let stdout='',stderr='';
  child.stdout.setEncoding('utf8').on('data',chunk=>{stdout+=chunk;});
  child.stderr.setEncoding('utf8').on('data',chunk=>{stderr+=chunk;});
  child.on('error',error=>{stderr+=`${error.message}\n`;});
  child.on('close',(code,signal)=>resolve({shard,pid,start,end:new Date().toISOString(),code,signal,stdout,stderr}));
 });
}

const results=[];
for(let shard=1;shard<=shards;shard+=2){
 results.push(...await Promise.all([launch(shard),launch(shard+1)]));
}
const registrations=new Set();
const names=new Set();
const failures=[];
for(const {shard,pid,start,end,code,signal,stdout,stderr} of results){
 console.log(`Chrome ${shard}/${shards} PID=${pid??'none'} ${start} ${end} exit=${code??signal??'unknown'}`);
 process.stdout.write(stdout);
 process.stderr.write(stderr);
 const lines=stdout.split(/\r?\n/);
 const registered=lines.filter(line=>line.startsWith('STORAGE_BROWSER_REGISTERED '));
 if(registered.length===1&&/^STORAGE_BROWSER_REGISTERED [1-9]\d*$/.test(registered[0])){
  registrations.add(Number(registered[0].split(' ')[1]));
 }else{failures.push(`Missing or invalid Chrome inventory in ${shard}/${shards}`);}
 const pass=lines.filter(line=>line.startsWith('PASS '));
 const totals=lines.filter(line=>line.startsWith('STORAGE_BROWSER '));
 if(code!==0||!pass.length||totals.length!==1||totals[0]!==`STORAGE_BROWSER ${pass.length}/${pass.length}`||lines.some(line=>line.startsWith('FAIL '))){
  failures.push(`Chrome ${shard}/${shards} did not pass all cases`);
 }
 for(const line of pass){
  const name=line.slice(5);
  if(names.has(name))failures.push(`Repeated Chrome case: ${name}`);
  names.add(name);
 }
}
if(registrations.size!==1||!registrations.has(names.size)){
 failures.push(`Chrome inventory mismatch: ${names.size} passing unique cases, registered count(s): ${[...registrations].join(', ')||'unknown'}`);
}
if(failures.length){
 for(const failure of failures)console.error(failure);
 process.exitCode=1;
}else{
 console.log(`CHROME_PR ${names.size}/${names.size} (${shards} deterministic shards, two at a time)`);
}
