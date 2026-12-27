import { z } from "zod";
import { JourneyEventSchema, SlotIdSchema, StoryStateSchema, TrialStateSchema, type SlotId } from "@sylzei/content-schemas";

const hero = z.enum(["max", "nova"]);
const storyRow = z.object({slotId:SlotIdSchema,hero,story:StoryStateSchema.nullable()});
// One point per zone. Old packages had a single row per hero and no `scriptId`.
const zoneRow = z.object({slotId:SlotIdSchema,hero,scriptId:z.string().min(1).optional(),story:StoryStateSchema.nullable()});
const trialRow = z.object({slotId:SlotIdSchema,hero,trial:TrialStateSchema});
export const backupAdventureArrays = {
  storyRuns:z.array(z.unknown()), zoneRuns:z.array(z.unknown()).default([]), trialRuns:z.array(z.unknown()), journeyEvents:z.array(z.unknown()),
};
export type BackupAdventureArrays = { [K in keyof typeof backupAdventureArrays]:unknown[] };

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
  return {storyRuns,zoneRuns,trialRuns,journeyEvents,skipped};
}
