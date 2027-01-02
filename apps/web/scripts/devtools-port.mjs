import {readFile} from "node:fs/promises";
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/** Espera el puerto que Chrome anota al arrancar. */
export async function devToolsPort(file,{alive=()=>true,tries=100,every=100}={}){
  for(let i=0;i<tries;i++){
    // Chrome crea el archivo vacío y lo rellena después: solo vale una línea completa.
    const port=/^(\d+)\n/.exec(await readFile(file,"utf8").catch(()=>""))?.[1];
    if(port)return port;
    if(!alive())break;
    await sleep(every);
  }
  return null;
}
