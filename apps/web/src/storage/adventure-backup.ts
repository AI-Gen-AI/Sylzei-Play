import { z } from "zod";
import {
  CharacterProgressStateSchema, CompetencyProgressStateSchema, EvidenceRecordSchema, JourneyEventSchema,
  NarrativeProgressStateSchema, PendingPresentationSchema, ReplayCheckpointSchema, SlotIdSchema,
  StoryStateSchema, TrialStateSchema, VariantAttemptLedgerSchema, type SlotId,
} from "@sylzei/content-schemas";

const hero = z.enum(["max", "nova"]);
const storyRow = z.object({slotId:SlotIdSchema,hero,story:StoryStateSchema.nullable()});
// One point per zone. Old packages had a single row per hero and no `scriptId`.
const zoneRow = z.object({slotId:SlotIdSchema,hero,scriptId:z.string().min(1).optional(),story:StoryStateSchema.nullable()});
const trialRow = z.object({slotId:SlotIdSchema,hero,trial:TrialStateSchema});
// Level progress travels with the partida: what is done, with what help, and how many tries.
const levelRow = z.object({
  slotId:SlotIdSchema, hero, familyId:z.string().min(1), level:z.number().int().min(1).max(100),
  done:z.boolean(), assistance:z.enum(["A0","A1","A2"]), attempts:z.number().int().min(0), doneIso:z.string().optional(),
});
export const backupAdventureArrays = {
  storyRuns:z.array(z.unknown()), zoneRuns:z.array(z.unknown()).default([]), trialRuns:z.array(z.unknown()), journeyEvents:z.array(z.unknown()),
  levelProgress:z.array(z.unknown()).default([]),
};
export type BackupAdventureArrays = { [K in Exclude<keyof typeof backupAdventureArrays,"levelProgress">]:unknown[] } & {levelProgress?:unknown[]};

/** Count unusable rows only. Do not include payloads or local revision tokens in the diagnostic. */
export function readPortableAdventureRows(slotId:SlotId,rows:BackupAdventureArrays) {
  let skipped=0;
  const take=<T extends {slotId:SlotId}>(schema:z.ZodType<T>,items:readonly unknown[],key:(row:T)=>string,own:(row:T)=>boolean)=>{
    const selected:T[]=[];
    const keys=new Set<string>();
    for(const item of items){
      const result=schema.safeParse(item);
      if(!result.success||result.data.slotId!==slotId||!own(result.data)||keys.has(key(result.data))){skipped++;continue;}
      selected.push(result.data);keys.add(key(result.data));
    }
    return selected;
  };
  // A zone is identified by its story. Old rows without `scriptId` come in through `storyRuns`.
  const zoneRuns=take(zoneRow,rows.zoneRuns,r=>`${r.hero}:${r.scriptId??r.story?.scriptId??"sin-aventura"}`,r=>!r.story||r.story.hero===r.hero)
    .map(r=>({...r,scriptId:r.scriptId??r.story?.scriptId??"sin-aventura"}));
  const storyRuns=take(storyRow,rows.storyRuns,r=>r.hero,r=>!r.story||r.story.hero===r.hero)
    .map(r=>({...r,scriptId:r.story?.scriptId??"sin-aventura"}));
  const trialRuns=take(trialRow,rows.trialRuns,r=>r.hero,r=>r.trial.hero===r.hero);
  const journeyEvents=take(JourneyEventSchema,rows.journeyEvents,r=>`${r.characterId}:${r.eventId}`,r=>r.characterId==="char.max"||r.characterId==="char.nova");
  const levelProgress=take(levelRow,rows.levelProgress??[],r=>`${r.hero}:${r.familyId}:${r.level}`,()=>true);
  return {storyRuns,zoneRuns,trialRuns,journeyEvents,levelProgress,skipped};
}

const legacyRowSchemas = {
  narrativeProgress: NarrativeProgressStateSchema,
  characterProgress: CharacterProgressStateSchema,
  competencyProgress: CompetencyProgressStateSchema,
  variantLedger: VariantAttemptLedgerSchema,
  evidenceRecords: EvidenceRecordSchema,
  pendingPresentations: PendingPresentationSchema,
} as const;

/**
 * AC-130: a damaged row is set aside and counted; the rest of the copy travels.
 * A row from another partida or a repeated identifier is not damage, so it stays
 * and the package schema keeps rejecting it.
 */
export function readPortableLegacyRows(rows: Record<string, unknown>): { rows: Record<string, unknown[]>; skipped: number } {
  let skipped = 0;
  const kept: Record<string, unknown[]> = {};
  for (const [table, schema] of Object.entries(legacyRowSchemas)) {
    const items = rows[table];
    if (!Array.isArray(items)) continue;
    kept[table] = items.flatMap(item => {
      const parsed = schema.safeParse(item);
      if (!parsed.success) { skipped++; return []; }
      return [parsed.data];
    });
  }
  if (Array.isArray(rows.replayCheckpoints)) {
    // A point only means something while its adventure survives the same rule.
    const stories = new Set((kept.narrativeProgress ?? []).map(row => (row as { adventureId: string }).adventureId));
    kept.replayCheckpoints = rows.replayCheckpoints.flatMap(item => {
      const parsed = ReplayCheckpointSchema.safeParse(item);
      if (!parsed.success || !stories.has(parsed.data.adventureId)) { skipped++; return []; }
      return [parsed.data];
    });
  }
  return { rows: kept, skipped };
}
