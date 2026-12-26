import { JourneyEventSchema, StoryStateSchema, TrialStateSchema, type Hero, type SlotId } from "@sylzei/content-schemas";
import { readAdventureSnapshot, saveRevision } from "./adventure-storage.js";
import type { AdventureSave, AdventureStore } from "./adventure-store.js";
import type { SylzeiPlayDatabase } from "./db.js";

const tables = (db: SylzeiPlayDatabase) => [db.saveSlots, db.storyRuns, db.trialRuns, db.journeyEvents, db.characterProgress, db.evidenceRecords];

/**
 * The real save. Every commit re-reads the revision inside the same write transaction, so two tabs
 * cannot both win, and the checkpoint and its moments are stored together or not at all.
 */
export function createIndexedDbAdventureStore(db: SylzeiPlayDatabase): AdventureStore {
  return {
    async load(slotId, hero) { return readAdventureSnapshot(db, slotId, hero); },
    async commit(slotId: SlotId, hero: Hero, from: string, change) {
      return db.transaction("rw", tables(db), async () => {
        const [slot, run] = await Promise.all([db.saveSlots.get(slotId), db.storyRuns.get([slotId, hero])]);
        if (!slot) throw Error("No existe la partida");
        const current = saveRevision(slot, run?.revision ?? null);
        const stale = async (): Promise<{ status: "STALE"; save: AdventureSave }> => ({ status: "STALE", save: await readAdventureSnapshot(db, slotId, hero) });
        if (from !== current) return stale();

        // Validate everything before writing anything: a rejected change leaves the save untouched.
        const story = change.story === undefined ? run?.story ?? null : StoryStateSchema.parse(change.story);
        const trial = change.trial === undefined ? (await db.trialRuns.get([slotId, hero]))?.trial ?? null : TrialStateSchema.parse(change.trial);
        if ((story && story.hero !== hero) || (trial && trial.hero !== hero)) throw Error("Checkpoint belongs to another hero");
        const moments = (change.moments ?? []).map(input => JourneyEventSchema.parse(input));
        for (const event of moments) {
          if (event.slotId !== slotId || event.characterId !== `char.${hero}`) throw Error("Moment belongs to another slot or hero");
          const previous = await db.journeyEvents.get([slotId, event.characterId, event.eventId]);
          if (previous && JSON.stringify(previous) !== JSON.stringify(event)) throw Error("Moment ID already belongs to different data");
        }

        const revision = crypto.randomUUID();
        await db.storyRuns.put({ slotId, hero, story, revision });
        if (trial) await db.trialRuns.put({ slotId, hero, trial });
        await db.journeyEvents.bulkPut(moments);
        return { status: "SAVED", save: await readAdventureSnapshot(db, slotId, hero) };
      });
    },
  };
}
