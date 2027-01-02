import Dexie from "dexie";
import {
  CharacterProgressStateSchema, CompetencyProgressStateSchema, NarrativeProgressStateSchema,
  SlotIdSchema, SylzeiCharacterSchema,
  type ChallengeVariant, type CharacterProgressState, type CompetencyProgressState,
  type NarrativeProgressState, type SlotId, type SylzeiCharacter, type PendingPresentation, type MaxC03Step,
} from "@sylzei/content-schemas";
import type { JourneyStatus, PlayerMechanicResponse } from "@sylzei/core";
import { loadMaxAdventureBundle, type MaxAdventureBundle } from "../content/max-adventure.js";
import { c03Steps, validateMaxC03Answer, type C03Answer } from "../content/max-c03.js";
import { db, saveMaxAssistance, submitMaxTurn, type MaxTurnResult } from "./db.js";

import { adventureSnapshotTables, readAdventureForm } from "./adventure-form.js";

export interface MaxStoryContent { bundle: MaxAdventureBundle; max: SylzeiCharacter }
export interface MaxStorySnapshot {
  narrative: NarrativeProgressState;
  competency: CompetencyProgressState;
  character: CharacterProgressState;
  journey: JourneyStatus;
  variant: ChallengeVariant | null;
  pendingPresentations: PendingPresentation[];
  previouslyRevealedA2: boolean;
}
type StoryTurnInput = {
  slotId: SlotId; variantId: string; eventId: string; sessionId: string;
  timestampIso: string; playerResponse: PlayerMechanicResponse;
};

export async function loadMaxStoryContent(): Promise<MaxStoryContent> {
  const bundle = await loadMaxAdventureBundle();
  const response = await fetch("/content/catalog.seed.json");
  if (!response.ok) throw new Error("No se pudo cargar el catálogo de Sylzei");
  const raw = await response.json() as { characters: unknown[] };
  const max = raw.characters.map(c => SylzeiCharacterSchema.parse(c)).find(c => c.id === "char.max");
  if (!max || !max.forms.some(f => f.formTier === 1 && f.approvedSheetCode === "SYL-MAX-05") ||
    !max.forms.some(f => f.formTier === 2 && f.approvedSheetCode === "SYL-MAX-06") ||
    max.manifestations.some(m => m.manifestationKind === "ARITHMETIC_OPERATOR" &&
      m.requiredCompetencyIds.includes(bundle.competency.id))) throw new Error("Catálogo de Max inválido");
  return { bundle, max };
}
/** The V2 catalog supplies the form name; its Roman numeral is display ordering. */
export function maxFormName(c:MaxStoryContent,tier:number){
 return c.max.forms.find(f=>f.formTier===tier)?.canonicalDisplayName.replace(/^[IVX]+[.]\s+/u,"");
}
export async function readMaxFormName(c:MaxStoryContent,slotId:SlotId){
 return maxFormName(c,(await readAdventureForm(db,slotId,"max")).formTier);
}

const tables = [...adventureSnapshotTables(db), db.narrativeProgress, db.competencyProgress,
  db.variantLedger, db.pendingPresentations];

function routeFor(c: MaxStoryContent, nodeId: string): string[] {
  return nodeId === "N2" || nodeId === "N3" || nodeId === "N4" ? c.bundle.storyRoute[nodeId] : [];
}

const initialCompetency=(c:MaxStoryContent,slotId:SlotId)=>CompetencyProgressStateSchema.parse({slotId,competencyId:c.bundle.competency.id});
const initialCharacter=(c:MaxStoryContent,slotId:SlotId)=>CharacterProgressStateSchema.parse({
  slotId,characterId:c.max.id,currentFormTier:1,
  unlockedCapabilityIds:c.max.capabilities.filter(x=>x.unlockMode==="INNATE_INITIAL"&&x.requiredFormTier===1).map(x=>x.id),
});

async function currentSnapshot(c: MaxStoryContent, slotId: SlotId): Promise<MaxStorySnapshot> {
  const narrative = await db.narrativeProgress.get([slotId,c.bundle.adventure.id]);
  const archived=narrative?.status==="COMPLETED";
  // Read legacy completed slots without seeding missing rows or implying accreditation.
  const competency = await db.competencyProgress.get([slotId,c.bundle.competency.id])??(archived?initialCompetency(c,slotId):null);
  const character = await db.characterProgress.get([slotId,c.max.id])??(archived?initialCharacter(c,slotId):null);
  if (!narrative || !competency || !character) throw new Error("Abre la aventura antes de continuar");
  const pendingPresentations = await db.pendingPresentations.where("[slotId+status]")
    .equals([slotId,"PENDING"]).filter(p=>p.characterId===c.max.id).toArray();
  const parsed = NarrativeProgressStateSchema.parse(narrative);
  const route = parsed.currentNodeId === "N2" && parsed.maxC03 ? [] : routeFor(c,parsed.currentNodeId);
  let variant: ChallengeVariant | null = null;
  if (route.length && narrative.status !== "COMPLETED") {
    const evidence = await db.evidenceRecords.where("[slotId+competencyId]")
      .between([slotId,Dexie.minKey],[slotId,Dexie.maxKey],true,true).toArray();
    const solved = new Set(evidence.filter(ev=>ev.adventureId===narrative.adventureId &&
      ev.protagonistCharacterId===c.max.id && ev.outcomeBand==="SATISFIED" &&
      c.bundle.variants.some(v=>v.id===ev.variantId && v.contentVersion===ev.contentVersion &&
        v.rubricVersion===ev.rubricVersion)).map(ev=>ev.variantId));
    const next = route.find(id=>!solved.has(id));
    variant = c.bundle.variants.find(v=>v.id===next)??null;
  }
  const previouslyRevealedA2=variant?!!(await db.variantLedger.get([slotId,variant.id]))?.everRevealedA2:false;
  const journey = await readAdventureForm(db,slotId,"max");
  return { narrative:parsed, competency, character, journey, variant, pendingPresentations, previouslyRevealedA2 };
}

export async function openMaxStory(c: MaxStoryContent, slotId: SlotId, timestampIso: string): Promise<MaxStorySnapshot> {
  SlotIdSchema.parse(slotId);
  const closure=await db.transaction("r",tables,async()=>{
    if(!await db.saveSlots.get(slotId))throw new Error("No existe la partida");
    const narrative=await db.narrativeProgress.get([slotId,c.bundle.adventure.id]);
    return narrative?.status==="COMPLETED"?currentSnapshot(c,slotId):null;
  });
  if(closure)return closure;
  return db.transaction("rw", tables, async () => {
    if (!await db.saveSlots.get(slotId)) throw new Error("No existe la partida");
    const narrative=await db.narrativeProgress.get([slotId,c.bundle.adventure.id]);
    // Imports can change the story between transactions. Never initialize from a historical closure.
    if(narrative?.status==="COMPLETED")return currentSnapshot(c,slotId);
    if (!narrative) {
      await db.narrativeProgress.add(NarrativeProgressStateSchema.parse({
        slotId, adventureId:c.bundle.adventure.id,status:"IN_PROGRESS",
        currentNodeId:c.bundle.adventure.entryNodeId,updatedAtIso:timestampIso,
        maxC03:{version:1,steps:[],guided:[],replayRound:0},
      }));
    }
    if (!await db.competencyProgress.get([slotId,c.bundle.competency.id])) {
      await db.competencyProgress.add(initialCompetency(c,slotId));
    }
    if (!await db.characterProgress.get([slotId,c.max.id])) {
      await db.characterProgress.add(initialCharacter(c,slotId));
    }
    return currentSnapshot(c,slotId);
  });
}
function visit(n:NarrativeProgressState,next:string,timestampIso:string):NarrativeProgressState{
  return {...n,currentNodeId:next,visitedNodeIds:[...new Set([...n.visitedNodeIds,n.currentNodeId])],updatedAtIso:timestampIso};
}
export async function advanceMaxIntro(c: MaxStoryContent, slotId: SlotId, timestampIso:string): Promise<MaxStorySnapshot>{
  return db.transaction("rw",tables,async()=>{
    const s=await currentSnapshot(c,slotId);
    if(s.narrative.currentNodeId==="N2")return s;
    if(s.narrative.currentNodeId!=="N1"||s.narrative.status!=="IN_PROGRESS")throw new Error("La introducción ya no está activa");
    const node=c.bundle.adventure.nodes.find(n=>n.id==="N1");
    if(node?.nodeKind!=="VIDEO_STAGE"||!node.nextNodeId)throw new Error("Introducción inválida");
    await db.competencyProgress.put({...s.competency,exposureRecorded:true});
    await db.narrativeProgress.put(visit(s.narrative,node.nextNodeId,timestampIso));
    return currentSnapshot(c,slotId);
  });
}

export type MaxC03Action={kind:"hint";step:MaxC03Step}|{kind:"answer";answer:C03Answer;eventId:string}|{kind:"restart"};
export async function actMaxC03(c:MaxStoryContent,input:{slotId:SlotId;timestampIso:string;replay:boolean;replayRound:number;action:MaxC03Action}):Promise<{snapshot:MaxStorySnapshot;accepted:boolean}>{
 return db.transaction("rw",tables,async()=>{
  const before=await currentSnapshot(c,input.slotId);
  const n=before.narrative,m=n.maxC03,action=input.action;
  if(!m)throw Error("Este recorrido no está disponible en la partida");
  if(input.replay && (m.steps.length!==3||input.replayRound!==m.replayRound))throw Error("La práctica ya no está activa");
  const steps=input.replay?(m.replay??[]):m.steps;
  const step=c03Steps[steps.length];
  if(action.kind==="answer"){
   const found=steps.find(event=>event.eventId===action.eventId);
   if(found)return {snapshot:before,accepted:found.step===action.answer.step&&validateMaxC03Answer(input.slotId,action.answer)};
   if([...m.steps,...(m.replay??[])].some(event=>event.eventId===action.eventId))throw Error("El evento pertenece a otro recorrido");
  }
  if(!input.replay && (n.currentNodeId!=="N2" || n.status!=="IN_PROGRESS"))throw Error("El reto ya no está activo");
  let nextNarrative=n;
  let progress=m;
  if(action.kind==="restart"){
   if(!input.replay||step)throw Error("La práctica aún no ha terminado");
   progress={...m,replay:[],replayRound:m.replayRound+1};
  }else if(action.kind==="hint"){
   if(action.step!==step)throw Error("El modo de práctica ha cambiado");
   if(m.guided.includes(step))return {snapshot:before,accepted:true};
   progress={...m,guided:[...m.guided,step]};
  }else{
   if(action.answer.step!==step)throw Error("El modo de práctica ha cambiado");
   if(!validateMaxC03Answer(input.slotId,action.answer))return {snapshot:before,accepted:false};
   const updated=[...steps,{eventId:action.eventId,step,role:"PRACTICE" as const}];
   // G2 has not mapped these micro-activities to accreditation. One story
   // milestone after C, no competency, evolution or old evidence writes.
   progress=input.replay?{...m,replay:updated}:{...m,steps:updated};
   if(!input.replay&&step==="C"){
    const node=c.bundle.adventure.nodes.find(node=>node.id==="N2");
    if(node?.nodeKind!=="CHALLENGE_STAGE"||!node.nextNodeId)throw Error("Transición narrativa inválida");
    nextNarrative=visit(n,node.nextNodeId,input.timestampIso);
   }
  }
  await db.narrativeProgress.put(NarrativeProgressStateSchema.parse({...nextNarrative,updatedAtIso:input.timestampIso,maxC03:progress}));
  return {snapshot:await currentSnapshot(c,input.slotId),accepted:true};
 });
}

export async function recordStoryAssistance(c:MaxStoryContent,input:{slotId:SlotId;variantId:string;sessionId:string;level:"A1"|"A2"}){
  return db.transaction("rw",tables,async()=>{
    const s=await currentSnapshot(c,input.slotId);
    if(!s.variant||s.variant.id!==input.variantId)throw new Error("El reto ya no está activo");
    return saveMaxAssistance({...input,variant:s.variant});
  });
}

export async function submitStoryTurn(c:MaxStoryContent,input:StoryTurnInput):Promise<{result:MaxTurnResult;snapshot:MaxStorySnapshot}>{
  return db.transaction("rw",tables,async()=>{
    const s=await currentSnapshot(c,input.slotId);
    const variant=c.bundle.variants.find(v=>v.id===input.variantId);
    if(!variant)throw new Error("Reto desconocido");
    const replay=await db.evidenceRecords.get(input.eventId);
    if(!replay&&s.variant?.id!==variant.id)throw new Error("El reto ya no está activo");
    // N2 restores the visible guide across sessions. A guided answer is practice,
    // even on re-entry. Keep the assistance and turn in the same transaction.
    if(!replay&&s.narrative.currentNodeId==="N2"&&s.previouslyRevealedA2){
      await saveMaxAssistance({slotId:input.slotId,variant,sessionId:input.sessionId,level:"A2"});
    }
    const result=await submitMaxTurn({
      slotId:input.slotId,variant,eventId:input.eventId,sessionId:input.sessionId,
      timestampIso:input.timestampIso,playerResponse:input.playerResponse,adventureId:c.bundle.adventure.id,
      masteryPolicy:c.bundle.masteryPolicy,evolutionPoliciesForCharacter:c.bundle.evolutionPolicies,
      characterManifestations:c.max.manifestations,
      availablePoolVariants:c.bundle.variants.filter(v=>v.challengeId===variant.challengeId),
      // Mandatory story checks do not consume the separate voluntary practice session.
      sessionExtraChecksUsed:0,
    });
    if(result.kind==="COMMITTED"&&result.resolution.rubricOutcome.outcomeBand==="SATISFIED"){
      const after=await currentSnapshot(c,input.slotId);
      if(!after.variant){
        const node=c.bundle.adventure.nodes.find(n=>n.id===s.narrative.currentNodeId);
        if(node?.nodeKind!=="CHALLENGE_STAGE"||!node.nextNodeId)throw new Error("Transición narrativa inválida");
        await db.narrativeProgress.put(visit(s.narrative,node.nextNodeId,input.timestampIso));
      }
    }
    return {result,snapshot:await currentSnapshot(c,input.slotId)};
  });
}
export async function finishMaxStory(c:MaxStoryContent,slotId:SlotId,timestampIso:string):Promise<MaxStorySnapshot>{
  return db.transaction("rw",tables,async()=>{
    const s=await currentSnapshot(c,slotId);
    if(s.narrative.status==="COMPLETED")return s;
    if(s.narrative.currentNodeId!==c.bundle.adventure.closureNodeId)throw new Error("El misterio todavía no ha terminado");
    await db.narrativeProgress.put({...visit(s.narrative,s.narrative.currentNodeId,timestampIso),
      status:"COMPLETED",unlockedRegionIds:[...new Set([...s.narrative.unlockedRegionIds,c.bundle.adventure.regionId])]});
    return currentSnapshot(c,slotId);
  });
}

export interface MaxPracticeSnapshot {
  story:MaxStorySnapshot;
  options:{variant:ChallengeVariant;fresh:boolean;usedThisSession:boolean}[];
  used:number;
  cap:number;
}
type PracticeContext = {slotId:SlotId;sessionId:string};
async function practiceSnapshot(c:MaxStoryContent,input:PracticeContext):Promise<MaxPracticeSnapshot>{
  const story=await currentSnapshot(c,input.slotId);
  if(story.narrative.status!=="COMPLETED")throw Error("La práctica voluntaria requiere completar la aventura");
  const pool=new Set(story.narrative.visitedNodeIds.flatMap(nodeId=>{
    const node=c.bundle.adventure.nodes.find(n=>n.id===nodeId);
    return node?.nodeKind==="CHALLENGE_STAGE"?node.variantPoolIds:[];
  }));
  const evidence=await db.evidenceRecords.where("[slotId+competencyId]").equals([input.slotId,c.bundle.competency.id]).toArray();
  const maxEvidence=evidence.filter(e=>e.protagonistCharacterId===c.max.id&&e.adventureId===c.bundle.adventure.id);
  const ledgers=await db.variantLedger.where("[slotId+semanticGroup]").between([input.slotId,Dexie.minKey],[input.slotId,Dexie.maxKey],true,true).toArray();
  const used=new Set(maxEvidence.filter(e=>e.sessionId===input.sessionId).map(e=>e.variantId));
  const creditedGroups=new Set(maxEvidence.filter(e=>["COMPREHENSION","INDEPENDENT_APPLICATION","TRUE_TRANSFER"].includes(e.evidenceRole)).map(e=>e.semanticGroup));
  const revealedGroups=new Set(ledgers.filter(l=>l.everRevealedA2).map(l=>l.semanticGroup));
  return {story,used:used.size,cap:c.bundle.masteryPolicy.maxExtraChecksPerSession,
    options:c.bundle.variants.filter(v=>pool.has(v.id)).map(variant=>({variant,
      fresh:!creditedGroups.has(variant.semanticGroup)&&!revealedGroups.has(variant.semanticGroup),usedThisSession:used.has(variant.id)}))};
}
export function readMaxPractice(c:MaxStoryContent,input:PracticeContext){
  return db.transaction("r",tables,()=>practiceSnapshot(c,input));
}
function practiceOptionAllowed(state:MaxPracticeSnapshot,option:MaxPracticeSnapshot["options"][number]){
  return !state.story.pendingPresentations.length&&(option.usedThisSession||state.used<state.cap);
}
export function hasAnotherMaxPractice(state:MaxPracticeSnapshot){
  return state.options.some(option=>!option.usedThisSession&&practiceOptionAllowed(state,option));
}
function requirePracticeOption(state:MaxPracticeSnapshot,id:string){
  const option=state.options.find(o=>o.variant.id===id);
  if(!option||!practiceOptionAllowed(state,option))throw Error("Reto no disponible en esta sesión de práctica");
  return option.variant;
}
export async function recordPracticeAssistance(c:MaxStoryContent,input:PracticeContext&{variantId:string;level:"A1"|"A2"}){
  return db.transaction("rw",tables,async()=>{
    const variant=requirePracticeOption(await practiceSnapshot(c,input),input.variantId);
    return saveMaxAssistance({...input,variant});
  });
}
export async function submitPracticeTurn(c:MaxStoryContent,input:StoryTurnInput){
  return db.transaction("rw",tables,async()=>{
    const state=await practiceSnapshot(c,input);
    const replay=await db.evidenceRecords.get(input.eventId);
    const variant=replay?state.options.find(o=>o.variant.id===input.variantId)?.variant:requirePracticeOption(state,input.variantId);
    if(!variant)throw Error("Reto no disponible");
    const result=await submitMaxTurn({
      slotId:input.slotId,variant,eventId:input.eventId,sessionId:input.sessionId,
      timestampIso:input.timestampIso,playerResponse:input.playerResponse,adventureId:c.bundle.adventure.id,
      masteryPolicy:c.bundle.masteryPolicy,evolutionPoliciesForCharacter:c.bundle.evolutionPolicies,
      characterManifestations:c.max.manifestations,
      availablePoolVariants:state.options.map(o=>o.variant).filter(v=>v.challengeId===variant.challengeId),
      sessionExtraChecksUsed:state.used+(state.options.find(o=>o.variant.id===variant.id)?.usedThisSession?0:1),
    });
    // Never call the narrative transition or finish functions from voluntary practice.
    return {result,practice:await practiceSnapshot(c,input)};
  });
}
