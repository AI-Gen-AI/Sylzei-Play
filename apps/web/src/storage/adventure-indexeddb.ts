import { StoryStateSchema, TrialStateSchema, type Hero, type SlotId } from "@sylzei/content-schemas";
import { readAdventureSnapshot } from "./adventure-storage.js";
import { newAdventureEvents, type AdventureStore } from "./adventure-store.js";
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
        const before = await readAdventureSnapshot(db, slotId, hero);
        if (from !== before.revision) return { status: "STALE", save: before };

        // Validate the full batch against earned legacy moments and v3 moments before writing.
        const story = change.story === undefined ? before.story : StoryStateSchema.parse(change.story);
        const trial = change.trial === undefined ? before.trial : TrialStateSchema.parse(change.trial);
        if ((story && story.hero !== hero) || (trial && trial.hero !== hero)) throw Error("Checkpoint belongs to another hero");
        const moments = newAdventureEvents(slotId, hero, before.events, change.moments ?? []);
        // Use add, not put: a quarantined on-disk row may still own its primary key. Never overwrite it.
        if (moments.length) await db.journeyEvents.bulkAdd(moments);
        await db.storyRuns.put({ slotId, hero, story, revision: crypto.randomUUID() });
        if (trial) await db.trialRuns.put({ slotId, hero, trial });
        return { status: "SAVED", save: await readAdventureSnapshot(db, slotId, hero) };
      });
    },
  };
}
