import { JourneyEventSchema, type Hero, type SlotId } from "@sylzei/content-schemas";
import { journeyFromEvidence } from "@sylzei/core";
import type { AdventureSave } from "./adventure-store.js";
import type { SylzeiPlayDatabase } from "./db.js";

/** One string per state of a save. The writer and the reader must agree on it. */
export function saveRevision(slot: { slotId: SlotId; replayImportRevision?: string; createdAtIso: string }, hero: Hero, storyRevision: string | null): string {
  // Appending awarded legacy evidence does not change this revision: it cannot remove credit.
  return JSON.stringify([slot.slotId, hero, slot.replayImportRevision ?? slot.createdAtIso, storyRevision]);
}

export const adventureSnapshotTables = (db: SylzeiPlayDatabase) =>
  [db.saveSlots, db.zoneRuns, db.trialRuns, db.journeyEvents, db.characterProgress, db.evidenceRecords];

/** Read everything from one IndexedDB snapshot. Legacy evidence is projected, never rewritten. */
export async function readAdventureSnapshot(
  db: SylzeiPlayDatabase, slotId: SlotId, hero: Hero, scriptId: string | null = null,
  report = (counts: { invalidMoments: number; conflictingLegacyIds: number }) => console.warn("Adventure save: retained rows need review", counts),
): Promise<AdventureSave> {
  const characterId = `char.${hero}`;
  return db.transaction("r", adventureSnapshotTables(db), async () => {
    const [slot, storyRun, trialRun, persisted, character, old] = await Promise.all([
      db.saveSlots.get(slotId), scriptId === null ? Promise.resolve(undefined) : db.zoneRuns.get([slotId, hero, scriptId]), db.trialRuns.get([slotId, hero]),
      db.journeyEvents.where("[slotId+characterId]").equals([slotId, characterId]).toArray(),
      db.characterProgress.get([slotId, characterId]),
      db.evidenceRecords.where("[slotId+protagonistCharacterId]").equals([slotId, characterId]).toArray(),
    ]);
    if (!slot) throw Error("No existe la partida");
    const events = new Map(journeyFromEvidence(old).map(event => [event.eventId, event]));
    let invalidMoments = 0, conflictingLegacyIds = 0;
    for (const row of persisted) {
      const event = JourneyEventSchema.safeParse(row);
      if (!event.success) { invalidMoments++; continue; }
      const prior = events.get(event.data.eventId);
      if (!prior) events.set(event.data.eventId, event.data);
      else if (JSON.stringify(JourneyEventSchema.parse(prior)) !== JSON.stringify(event.data)) conflictingLegacyIds++;
    }
    // Report counts only. Never remove a damaged row or let it replace earned historical credit.
    if (invalidMoments || conflictingLegacyIds) report({ invalidMoments, conflictingLegacyIds });
    return {
      story: storyRun?.story ?? null,
      trial: trialRun?.trial ?? null,
      events: [...events.values()],
      grantedFormTier: character?.currentFormTier ?? 1,
      revision: saveRevision(slot, hero, storyRun?.revision ?? null),
    };
  });
}
