import type {CompetencyProgressState,NarrativeProgressState} from '@sylzei/content-schemas';

export type CampoRestorationStage='dormant'|'lit'|'insight'|'span'|'crossing'|'relay'|'restored';
type ConfirmedNarrative=Pick<NarrativeProgressState,'currentNodeId'|'status'|'visitedNodeIds'>;
export function campoRestoration(narrative:ConfirmedNarrative|undefined,firstSpan:boolean):CampoRestorationStage{
 if(!narrative)return 'dormant';
 if(narrative.currentNodeId==='N5')return narrative.status==='COMPLETED'&&narrative.visitedNodeIds.includes('N5')?'restored':'relay';
 if(narrative.currentNodeId==='N4')return 'crossing';
 if(narrative.currentNodeId==='N3')return firstSpan?'span':'insight';
 return 'dormant';
}
// Reads activity from the same committed Max story in Campo and the collection.
// Alignment in Campo remains an explicitly local discovery, not accreditation.
export function maxLearningActivities(narrative:ConfirmedNarrative|undefined,exposed:boolean,reflectionAligned=false){
 const node=narrative?.currentNodeId;
 const discovered=reflectionAligned||exposed||node==='N2'||node==='N3'||node==='N4'||node==='N5';
 return {discovered,experimented:campoRestoration(narrative,false)!=='dormant'};
}
const stages=['understand','apply','consolidate'] as const;
const established:Record<CompetencyProgressState['accreditedStage'],number>={NONE:0,COMPREHENDED:1,APPLIED:2,CONSOLIDATED:3};
export function learningSignals({stage,discovered,experimented,formTier,transfer}:{stage:CompetencyProgressState['accreditedStage'];discovered:boolean;experimented:boolean;formTier:number;transfer:boolean}){
 const at=established[stage];
 return {
  confirmed:stages.slice(0,at),
  syl:at===3?'consolidated':at>0?'understood':discovered?'discovering':'waiting',
  zei:at>=2?'applied':experimented?'experimenting':'waiting',
  form:formTier===1?'explorer':formTier===2?'apprentice':'other',
  next:formTier===2?'secured':at===0?'understand':at===1?'apply':!transfer?'transfer':at<3?'consolidate':'verify',
 } as const;
}
