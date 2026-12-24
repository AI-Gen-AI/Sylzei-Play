import {NarrativeProgressStateSchema,SlotIdSchema,type SlotId} from "@sylzei/content-schemas";
import {db} from "./db.js";

export const REPLAY_STORIES={Max:"adv.max.symmetry_core",Nova:"adv.nova.ciudadela_relay"} as const;
export type ReplayHero=keyof typeof REPLAY_STORIES;
export const FINISHED_BY_NODE={Max:{N1:0,N2:0,N3:1,N4:2,N5:2},Nova:{N1:0,N2:1,N3:2,N4:3}} as const;
export type ReplayScope={hero:ReplayHero;destination?:number};
export async function validateReplay(slotId:SlotId,{hero,destination}:ReplayScope){
 const id=SlotIdSchema.parse(slotId),adventureId=REPLAY_STORIES[hero];
 if(!await db.saveSlots.get(id))throw Error("La partida ya no existe");
 const saved=NarrativeProgressStateSchema.parse(await db.narrativeProgress.get([id,adventureId]));
 if(destination!==undefined&&(!Number.isInteger(destination)||destination<0||destination>=(hero==="Max"?3:4)))throw Error("Reto desconocido");
 if(saved.status!=="COMPLETED"){
  const done=(FINISHED_BY_NODE[hero] as Record<string,number>)[saved.currentNodeId]??0;
  if(destination===undefined||destination>=done)throw Error("Todavía no has completado este reto");
 }
 return saved;
}
export async function saveReplayCheckpoint(slotId:SlotId,scope:ReplayScope,step:string){
 return db.transaction("rw",[db.saveSlots,db.narrativeProgress,db.replayCheckpoints],async()=>{
  const saved=await validateReplay(slotId,scope);
  // Replay never enters the learning pipeline, edits the canonical save, or appends a ledger entry.
  await db.replayCheckpoints.put({slotId:saved.slotId,adventureId:saved.adventureId,step});
 });
}
