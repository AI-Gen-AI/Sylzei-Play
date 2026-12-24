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
  const subscription=liveQuery(async()=>{
   const content=await loadMaxStoryContent();
   return hasAnotherMaxPractice(await readMaxPractice(content,{slotId,sessionId}));
  }).subscribe({next:available=>setResult({slotId,available}),error:()=>setResult(null)});
  return ()=>subscription.unsubscribe();
 },[slotId,completed]);
 return completed&&result?.slotId===slotId&&result.available;
}
