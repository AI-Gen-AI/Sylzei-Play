import { JourneyEventSchema, SaveSlotSchema } from "@sylzei/content-schemas";
import { startStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { createIndexedDbAdventureStore } from "../src/storage/adventure-indexeddb.js";
import { SylzeiPlayDatabase } from "../src/storage/db.js";

const when = "2026-12-26T12:00:00.000Z";
const moment = (id: string, slotId: "slot_1" | "slot_2" = "slot_1") => JourneyEventSchema.parse({
  eventId: id, slotId, characterId: "char.max", kind: "DISCOVER", meritKey: "merit.test.revision",
  assistance: "A0", timestampIso: when, localDay: "2026-12-26",
});

export async function adventureIndexedDbCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {
  await test("AC-080: two tabs on one save keep the first commit and discard the stale gesture", async () => {
    const name = `sylzei_test_revision_${crypto.randomUUID()}`;
    const first = new SylzeiPlayDatabase(name), second = new SylzeiPlayDatabase(name);
    try {
      await first.saveSlots.put(SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 }));
      const a = createIndexedDbAdventureStore(first), b = createIndexedDbAdventureStore(second);
      const opened = await a.load("slot_1", "max");
      const story = startStory(TORRE, "max").state;
      const won = await a.commit("slot_1", "max", opened.revision, { story, moments: [moment("test.revision.first")] });
      if (won.status !== "SAVED") throw Error("First tab did not save");
      const late = await b.commit("slot_1", "max", opened.revision, { story: { ...story, finished: true }, moments: [moment("test.revision.late")] });
      if (late.status !== "STALE") throw Error("Stale tab was allowed to write");
      const stored = await a.load("slot_1", "max");
      if (stored.events.map(event => event.eventId).join() !== "test.revision.first" || stored.story?.finished) throw Error("Stale gesture reached the save");
      if (late.save.revision !== stored.revision) throw Error("Stale tab was not handed the current revision");
    } finally { first.close(); second.close(); await first.delete(); }
  });

  await test("AC-078: an invalid moment rolls back the story and keeps the previous revision", async () => {
    const name = `sylzei_test_rollback_${crypto.randomUUID()}`;
    const db = new SylzeiPlayDatabase(name);
    try {
      await db.saveSlots.put(SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 }));
      const store = createIndexedDbAdventureStore(db), opened = await store.load("slot_1", "max");
      const story = startStory(TORRE, "max").state;
      let failed = false;
      try { await store.commit("slot_1", "max", opened.revision, { story, moments: [moment("test.revision.good"), moment("test.revision.other", "slot_2")] }); } catch { failed = true; }
      if (!failed) throw Error("Foreign moment was accepted");
      const after = await store.load("slot_1", "max");
      if (after.story || after.events.length || after.revision !== opened.revision) throw Error("Failed commit left half a save behind");
    } finally { db.close(); await db.delete(); }
  });

  await test("AC-079: an identical retry does not duplicate the moment and an import invalidates old revisions", async () => {
    const name = `sylzei_test_import_${crypto.randomUUID()}`;
    const db = new SylzeiPlayDatabase(name);
    try {
      await db.saveSlots.put(SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 }));
      const store = createIndexedDbAdventureStore(db);
      const opened = await store.load("slot_1", "max");
      const story = startStory(TORRE, "max").state;
      const saved = await store.commit("slot_1", "max", opened.revision, { story, moments: [moment("test.revision.retry")] });
      if (saved.status !== "SAVED") throw Error("First save failed");
      const again = await store.commit("slot_1", "max", saved.save.revision, { moments: [moment("test.revision.retry")] });
      if (again.status !== "SAVED" || again.save.events.length !== 1) throw Error("Retry duplicated the moment");
      const beforeImport = again.save.revision;
      // A restore writes the local import revision, which is what invalidates open views.
      await db.saveSlots.update("slot_1", { replayImportRevision: crypto.randomUUID() });
      const stale = await store.commit("slot_1", "max", beforeImport, { moments: [moment("test.revision.after_import")] });
      if (stale.status !== "STALE") throw Error("Pre-import gesture was accepted after a restore");
      const restored = await store.load("slot_1", "max");
      if (restored.events.some(event => event.eventId === "test.revision.after_import")) throw Error("Discarded gesture was stored");
    } finally { db.close(); await db.delete(); }
  });
}
