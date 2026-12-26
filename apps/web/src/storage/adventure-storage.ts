import { JourneyEventSchema, type Hero, type SlotId } from "@sylzei/content-schemas";
import { journeyFromEvidence } from "@sylzei/core";
import type { AdventureSave } from "./adventure-store.js";
import type { SylzeiPlayDatabase } from "./db.js";

/** One string per state of a save. The writer and the reader must agree on it. */
export function saveRevision(slot: { replayImportRevision?: string; createdAtIso: string }, storyRevision: string | null): string {
  return JSON.stringify([slot.replayImportRevision ?? slot.createdAtIso, storyRevision]);
}

/** Read everything from one IndexedDB snapshot. Legacy evidence is projected, never rewritten. */
export async function readAdventureSnapshot(db: SylzeiPlayDatabase, slotId: SlotId, hero: Hero): Promise<AdventureSave> {
  const characterId = `char.${hero}`;
  return db.transaction("r", [db.saveSlots, db.storyRuns, db.trialRuns, db.journeyEvents, db.characterProgress, db.evidenceRecords], async () => {
    const [slot, storyRun, trialRun, persisted, character, old] = await Promise.all([
      db.saveSlots.get(slotId), db.storyRuns.get([slotId, hero]), db.trialRuns.get([slotId, hero]),
      db.journeyEvents.where("[slotId+characterId]").equals([slotId, characterId]).toArray(),
      db.characterProgress.get([slotId, characterId]),
      db.evidenceRecords.where("[slotId+protagonistCharacterId]").equals([slotId, characterId]).toArray(),
    ]);
    if (!slot) throw Error("No existe la partida");
    const events = new Map(journeyFromEvidence(old).map(event => [event.eventId, event]));
    for (const row of persisted) {
      const event = JourneyEventSchema.safeParse(row);
      if (event.success) events.set(event.data.eventId, event.data);
    }
    return {
      story: storyRun?.story ?? null,
      trial: trialRun?.trial ?? null,
      events: [...events.values()],
      grantedFormTier: character?.currentFormTier ?? 1,
      revision: saveRevision(slot, storyRun?.revision ?? null),
    };
  });
}
