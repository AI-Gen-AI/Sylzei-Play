import Dexie from "dexie";
import {
  CharacterProgressStateSchema, CompetencyProgressStateSchema, NarrativeProgressStateSchema,
  SlotIdSchema, SylzeiCharacterSchema,
  type ChallengeVariant, type CharacterProgressState, type CompetencyProgressState,
  type NarrativeProgressState, type SlotId, type SylzeiCharacter, type PendingPresentation,
} from "@sylzei/content-schemas";
import type { PlayerMechanicResponse } from "@sylzei/core";
import { loadMaxAdventureBundle, type MaxAdventureBundle } from "../content/max-adventure.js";
import { db, saveMaxAssistance, submitMaxTurn, type MaxTurnResult } from "./db.js";

export interface MaxStoryContent { bundle: MaxAdventureBundle; max: SylzeiCharacter }
export interface MaxStorySnapshot {
  narrative: NarrativeProgressState;
  competency: CompetencyProgressState;
  character: CharacterProgressState;
  variant: ChallengeVariant | null;
  pendingPresentations: PendingPresentation[];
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
const tables = [db.saveSlots, db.narrativeProgress, db.competencyProgress, db.characterProgress,
  db.variantLedger, db.evidenceRecords, db.pendingPresentations];

function routeFor(c: MaxStoryContent, nodeId: string): string[] {
  return nodeId === "N2" || nodeId === "N3" || nodeId === "N4" ? c.bundle.storyRoute[nodeId] : [];
}

async function currentSnapshot(c: MaxStoryContent, slotId: SlotId): Promise<MaxStorySnapshot> {
  const narrative = await db.narrativeProgress.get([slotId,c.bundle.adventure.id]);
  const competency = await db.competencyProgress.get([slotId,c.bundle.competency.id]);
  const character = await db.characterProgress.get([slotId,c.max.id]);
  if (!narrative || !competency || !character) throw new Error("Abre la aventura antes de continuar");
  const pendingPresentations = await db.pendingPresentations.where("[slotId+status]")
    .equals([slotId,"PENDING"]).filter(p=>p.characterId===c.max.id).toArray();
  const route = routeFor(c,narrative.currentNodeId);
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
  return { narrative, competency, character, variant, pendingPresentations };
}

export async function openMaxStory(c: MaxStoryContent, slotId: SlotId, timestampIso: string): Promise<MaxStorySnapshot> {
  SlotIdSchema.parse(slotId);
  return db.transaction("rw", tables, async () => {
    if (!await db.saveSlots.get(slotId)) throw new Error("No existe la partida");
    if (!await db.narrativeProgress.get([slotId,c.bundle.adventure.id])) {
      await db.narrativeProgress.add(NarrativeProgressStateSchema.parse({
        slotId, adventureId:c.bundle.adventure.id,status:"IN_PROGRESS",
        currentNodeId:c.bundle.adventure.entryNodeId,updatedAtIso:timestampIso,
      }));
    }
    if (!await db.competencyProgress.get([slotId,c.bundle.competency.id])) {
      await db.competencyProgress.add(CompetencyProgressStateSchema.parse({slotId,competencyId:c.bundle.competency.id}));
    }
    if (!await db.characterProgress.get([slotId,c.max.id])) {
      await db.characterProgress.add(CharacterProgressStateSchema.parse({
        slotId,characterId:c.max.id,currentFormTier:1,
        unlockedCapabilityIds:c.max.capabilities.filter(x=>x.unlockMode==="INNATE_INITIAL"&&x.requiredFormTier===1).map(x=>x.id),
      }));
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
    const result=await submitMaxTurn({
      slotId:input.slotId,variant,eventId:input.eventId,sessionId:input.sessionId,
      timestampIso:input.timestampIso,playerResponse:input.playerResponse,adventureId:c.bundle.adventure.id,
      masteryPolicy:c.bundle.masteryPolicy,evolutionPoliciesForCharacter:c.bundle.evolutionPolicies,
      characterManifestations:c.max.manifestations,
      availablePoolVariants:c.bundle.variants.filter(v=>v.challengeId===variant.challengeId),
      // Mandatory routing is independent from optional practice; the optional
      // recommendations are deferred in this internal slice.
      sessionExtraChecksUsed:c.bundle.masteryPolicy.maxExtraChecksPerSession,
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
