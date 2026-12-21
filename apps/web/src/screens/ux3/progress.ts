import {liveQuery} from "dexie";
import {useEffect,useState} from "react";
import {CharacterProgressStateSchema,CompetencyProgressStateSchema,NarrativeProgressStateSchema,PendingPresentationSchema,type SlotId} from "@sylzei/content-schemas";
import {db} from "../../storage/db.js";

export type Hero="Max"|"Nova";
export type HeroStatus="NOT_STARTED"|"IN_PROGRESS"|"COMPLETED";
export interface HeroProgress{status:HeroStatus;nodeId:string;done:number;total:number;next:number;c03Completed?:boolean}
export interface WorldProgress{Max:HeroProgress;Nova:HeroProgress;maxPending:boolean;maxTier:number;maxStage:string}

export const ADVENTURE_IDS={Max:"adv.max.symmetry_core",Nova:"adv.nova.ciudadela_relay"} as const;
const MAX_COMPETENCY_ID="comp.logizei.axial_reflection";
// Route milestones per saved story node. Only committed narrative state advances them;
// travelling or opening a screen never does.
const MAX_DONE:Record<string,number>={N1:0,N2:0,N3:1,N4:2,N5:2};
const NOVA_DONE:Record<string,number>={N1:0,N2:1,N3:2,N4:3};
export const ROUTE_TOTAL:Record<Hero,number>={Max:3,Nova:4};
const NODE_DONE:Record<Hero,Record<string,number>>={Max:MAX_DONE,Nova:NOVA_DONE};

function heroProgress(hero:Hero,raw:unknown):HeroProgress{
  const total=ROUTE_TOTAL[hero];
  if(!raw)return {status:"NOT_STARTED",nodeId:"N1",done:0,total,next:0};
  const saved=NarrativeProgressStateSchema.parse(raw);
  const done=saved.status==="COMPLETED"?total:Math.min(total,NODE_DONE[hero][saved.currentNodeId]??0);
  return {status:saved.status,nodeId:saved.currentNodeId,done,total,next:Math.min(done,total-1),
    ...(hero==="Max"&&saved.maxC03?{c03Completed:saved.maxC03.steps.length===3}:{})};
}

export async function loadWorldProgress(slotId:SlotId):Promise<WorldProgress>{
  return db.transaction("r",[db.saveSlots,db.narrativeProgress,db.pendingPresentations,db.characterProgress,db.competencyProgress],async()=>{
    if(!await db.saveSlots.get(slotId))throw Error("La partida ya no está disponible");
    const max=heroProgress("Max",await db.narrativeProgress.get([slotId,ADVENTURE_IDS.Max]));
    const nova=heroProgress("Nova",await db.narrativeProgress.get([slotId,ADVENTURE_IDS.Nova]));
    const pending=(await db.pendingPresentations.where("[slotId+status]").equals([slotId,"PENDING"]).filter(p=>p.characterId==="char.max").sortBy("createdAtIso")).map(p=>PendingPresentationSchema.parse(p));
    const character=await db.characterProgress.get([slotId,"char.max"]);
    const tier=character?CharacterProgressStateSchema.parse(character).currentFormTier:1;
    const competency=await db.competencyProgress.get([slotId,MAX_COMPETENCY_ID]);
    return {Max:max,Nova:nova,maxPending:pending.length>0,maxTier:pending[0]?.fromFormTier??tier,
      maxStage:competency?CompetencyProgressStateSchema.parse(competency).accreditedStage:"NONE"};
  });
}

/** Live, read-only view of the saved world. Never writes. */
export function useWorldProgress(slotId:SlotId){
  const [progress,setProgress]=useState<WorldProgress|null>(null);
  const [failed,setFailed]=useState(false);
  const [retry,setRetry]=useState(0);
  useEffect(()=>{
    setProgress(null);setFailed(false);
    const subscription=liveQuery(()=>loadWorldProgress(slotId)).subscribe({
      next:value=>{setProgress(value);setFailed(false);},
      error:()=>{setProgress(null);setFailed(true);},
    });
    return()=>subscription.unsubscribe();
  },[slotId,retry]);
  return {progress,failed,retry:()=>setRetry(n=>n+1)};
}
