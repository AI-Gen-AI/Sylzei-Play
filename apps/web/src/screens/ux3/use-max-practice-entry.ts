import {useEffect,useState} from "react";
import {liveQuery} from "dexie";
import type {SlotId} from "@sylzei/content-schemas";
import {hasAnotherMaxPractice,loadMaxStoryContent,readMaxPractice} from "../../storage/max-story.js";

/** Read through the same selector used by voluntary practice. */
export function useMaxPracticeEntry(slotId:SlotId,completed:boolean){
 const [result,setResult]=useState<{slotId:SlotId;available:boolean}|null>(null);
 useEffect(()=>{
  setResult(null);
  if(!completed)return;
  const sessionId="practice_preview_"+crypto.randomUUID();
  let active=true,stop=()=>{};
  // Dexie forgets which tables a live query reads if anything else, such as a download, is awaited inside it.
  void loadMaxStoryContent().then(content=>{
   if(!active)return;
   const subscription=liveQuery(async()=>hasAnotherMaxPractice(await readMaxPractice(content,{slotId,sessionId})))
    .subscribe({next:available=>setResult({slotId,available}),error:()=>setResult(null)});
   stop=()=>subscription.unsubscribe();
  }).catch(()=>{if(active)setResult(null);});
  return ()=>{active=false;stop();};
 },[slotId,completed]);
 return completed&&result?.slotId===slotId&&result.available;
}
