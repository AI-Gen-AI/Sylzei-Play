import { JourneyEventSchema, SaveSlotSchema } from "@sylzei/content-schemas";
import { journeyFromEvidence, startStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { createIndexedDbAdventureStore } from "../src/storage/adventure-indexeddb.js";
import { SylzeiPlayDatabase } from "../src/storage/db.js";

import { createMemoryAdventureStore, type AdventureStore } from "../src/storage/adventure-store.js";
import { readAdventureSnapshot } from "../src/storage/adventure-storage.js";
import { legacyEvidence, legacySlot } from "./adventure-migration-browser.js";

const when = "2026-12-26T12:00:00.000Z";
const moment = (id: string, slotId: "slot_1" | "slot_2" = "slot_1") => JourneyEventSchema.parse({
  eventId: id, slotId, characterId: "char.max", kind: "DISCOVER", meritKey: "merit.test.revision",
  assistance: "A0", timestampIso: when, localDay: "2026-12-26",
});

export async function adventureIndexedDbCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {

  const withStores = async (run: (store: AdventureStore, db?: SylzeiPlayDatabase) => Promise<void>) => {
    await run(createMemoryAdventureStore());
    const db = new SylzeiPlayDatabase(`sylzei_test_contract_${crypto.randomUUID()}`);
    try {
      await db.saveSlots.bulkPut([legacySlot, {...legacySlot, slotId: "slot_2"}]);
      await run(createIndexedDbAdventureStore(db), db);
    } finally { await db.delete(); }
  };
  await test("AC-183: dos zonas del mismo héroe conservan cada una su punto", async () => {
    const store = createMemoryAdventureStore(), torre = startStory(TORRE, "max").state, otra = { ...torre, scriptId: "story.ciudadela" };
    const check = async (adapter: AdventureStore, label: string, fresh = true) => {
      const first = await adapter.load("slot_1", "max", TORRE.id);
      if ((await adapter.commit("slot_1", "max", TORRE.id, TORRE.id, first.revision, { story: { ...torre, beatId: "carta" } })).status !== "SAVED") throw Error(`${label}: Torre did not save`);
      const second = await adapter.load("slot_1", "max", "story.ciudadela");
      if (fresh && second.story !== null) throw Error(`${label}: another zone inherited the Torre point`);
      if ((await adapter.commit("slot_1", "max", TORRE.id, "story.ciudadela", second.revision, { story: { ...otra, beatId: "llegada" } })).status !== "SAVED") throw Error(`${label}: second zone did not save`);
      if ((await adapter.load("slot_1", "max", TORRE.id)).story?.beatId !== "carta") throw Error(`${label}: entering another zone erased the first point`);
      if ((await adapter.load("slot_1", "max", "story.ciudadela")).story?.beatId !== "llegada") throw Error(`${label}: the second zone lost its point`);
    };
    await check(store, "memory");
    const db = new SylzeiPlayDatabase(`sylzei_test_zones_${crypto.randomUUID()}`);
    try {
      await db.saveSlots.put(legacySlot);
      await check(createIndexedDbAdventureStore(db), "indexeddb");
      await check(createIndexedDbAdventureStore(new SylzeiPlayDatabase(db.name)), "reopened", false);
    } finally { await db.delete(); }
  });

  await test("AC-079: both adapters reject a conflicting ID within one commit", () => withStores(async (store, db) => {
    const tables = db && [db.zoneRuns, db.trialRuns, db.journeyEvents];
    const dump = () => tables ? Promise.all(tables.map(t => t.toArray())).then(x => JSON.stringify(x)) : Promise.resolve(null);
    const diskBefore = await dump();
    const before = await store.load("slot_1", "max", TORRE.id), good = moment("shared.conflict");
    let rejected = false;
    try { await store.commit("slot_1", "max", TORRE.id, before.revision, { story: startStory(TORRE, "max").state, moments: [good, {...good, assistance: "A2"}] }); }
    catch { rejected = true; }
    const after = await store.load("slot_1", "max", TORRE.id);
    if (!rejected || after.story || after.events.length || after.revision !== before.revision || await dump() !== diskBefore) throw Error("Conflicting ID within the batch changed the save");
    const retry = await store.commit("slot_1", "max", TORRE.id, before.revision, { moments: [good, good] });
    if (retry.status !== "SAVED" || retry.save.events.length !== 1) throw Error("Identical IDs must be idempotent");
  }));
  await test("AC-080: both adapters scope initial revisions to the slot and hero", () => withStores(async (store) => {
    const before = await store.load("slot_1", "max", TORRE.id);
    const hero = await store.commit("slot_1", "nova", TORRE.id, before.revision, {});
    const slot = await store.commit("slot_2", "max", TORRE.id, before.revision, {});
    if (hero.status !== "STALE" || slot.status !== "STALE") throw Error("A revision from a different slot or hero was accepted");
  }));
  await test("AC-079: new moments cannot overwrite a legacy merit with the same ID", () => withStores(async (store, db) => {
    if (!db) return; // Legacy v1/v2 exists only in IndexedDB.
    await db.evidenceRecords.add(legacyEvidence);
    const [good] = journeyFromEvidence([legacyEvidence]);
    if (!good) throw Error("Invalid legacy test fixture");
    const before = await store.load("slot_1", "max", TORRE.id);
    let rejected = false;
    try { await store.commit("slot_1", "max", TORRE.id, before.revision, { moments: [{...good, assistance: "A2"}] }); }
    catch { rejected = true; }
    const after = await store.load("slot_1", "max", TORRE.id);
    if (!rejected || after.events[0]?.assistance !== "A0" || after.revision !== before.revision) throw Error("A new moment displaced earned legacy merit");
    await store.commit("slot_1", "max", TORRE.id, before.revision, { moments: [good] });
    if (await db.journeyEvents.count()) throw Error("An identical retry copied the legacy row");
  }));
  await test("AC-128: reading retains old credit and isolates corrupt and foreign rows", () => withStores(async (_store, db) => {
    if (!db) return;
    await db.evidenceRecords.add(legacyEvidence);
    const [earned] = journeyFromEvidence([legacyEvidence]);
    if (!earned) throw Error("Invalid legacy fixture");
    await db.journeyEvents.bulkPut([{...earned, assistance: "A2"}, moment("test.good.row"), moment("test.other.slot", "slot_2"),
      {...moment("test.broken.row"), assistance: "broken"} as unknown as typeof earned]);
    const diagnostics: {invalidMoments: number; conflictingLegacyIds: number}[] = [];
    const snapshot = await readAdventureSnapshot(db, "slot_1", "max", TORRE.id, counts => { diagnostics.push(counts); });
    if (snapshot.events.length !== 2 || snapshot.events.find(e => e.eventId === earned.eventId)?.assistance !== "A0" ||
       !snapshot.events.some(e => e.eventId === "test.good.row")) throw Error("Bad row hid earned credit or leaked another slot");
    if (diagnostics.length !== 1 || diagnostics[0]?.invalidMoments !== 1 || diagnostics[0]?.conflictingLegacyIds !== 1 || await db.journeyEvents.count() !== 4) throw Error("Diagnosis missing or read rewrote the rows");
  }));

  await test("AC-080: two tabs on one save keep the first commit and discard the stale gesture", async () => {
    const name = `sylzei_test_revision_${crypto.randomUUID()}`;
    const first = new SylzeiPlayDatabase(name), second = new SylzeiPlayDatabase(name);
    try {
      await first.saveSlots.put(SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 }));
      const a = createIndexedDbAdventureStore(first), b = createIndexedDbAdventureStore(second);
      const opened = await a.load("slot_1", "max", TORRE.id);
      const story = startStory(TORRE, "max").state;
      const won = await a.commit("slot_1", "max", TORRE.id, opened.revision, { story, moments: [moment("test.revision.first")] });
      if (won.status !== "SAVED") throw Error("First tab did not save");
      const late = await b.commit("slot_1", "max", TORRE.id, opened.revision, { story: { ...story, finished: true }, moments: [moment("test.revision.late")] });
      if (late.status !== "STALE") throw Error("Stale tab was allowed to write");
      const stored = await a.load("slot_1", "max", TORRE.id);
      if (stored.events.map(event => event.eventId).join() !== "test.revision.first" || stored.story?.finished) throw Error("Stale gesture reached the save");
      if (late.save.revision !== stored.revision) throw Error("Stale tab was not handed the current revision");
    } finally { first.close(); second.close(); await first.delete(); }
  });

  await test("AC-078: an invalid moment rolls back the story and keeps the previous revision", async () => {
    const name = `sylzei_test_rollback_${crypto.randomUUID()}`;
    const db = new SylzeiPlayDatabase(name);
    try {
      await db.saveSlots.put(SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 }));
      const store = createIndexedDbAdventureStore(db), opened = await store.load("slot_1", "max", TORRE.id);
      const story = startStory(TORRE, "max").state;
      let failed = false;
      try { await store.commit("slot_1", "max", TORRE.id, opened.revision, { story, moments: [moment("test.revision.good"), moment("test.revision.other", "slot_2")] }); } catch { failed = true; }
      if (!failed) throw Error("Foreign moment was accepted");
      const after = await store.load("slot_1", "max", TORRE.id);
      if (after.story || after.events.length || after.revision !== opened.revision) throw Error("Failed commit left half a save behind");
    } finally { db.close(); await db.delete(); }
  });

  await test("AC-079: an identical retry does not duplicate the moment and an import invalidates old revisions", async () => {
    const name = `sylzei_test_import_${crypto.randomUUID()}`;
    const db = new SylzeiPlayDatabase(name);
    try {
      await db.saveSlots.put(SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 }));
      const store = createIndexedDbAdventureStore(db);
      const opened = await store.load("slot_1", "max", TORRE.id);
      const story = startStory(TORRE, "max").state;
      const saved = await store.commit("slot_1", "max", TORRE.id, opened.revision, { story, moments: [moment("test.revision.retry")] });
      if (saved.status !== "SAVED") throw Error("First save failed");
      const again = await store.commit("slot_1", "max", TORRE.id, saved.save.revision, { moments: [moment("test.revision.retry")] });
      if (again.status !== "SAVED" || again.save.events.length !== 1) throw Error("Retry duplicated the moment");
      const beforeImport = again.save.revision;
      // A restore writes the local import revision, which is what invalidates open views.
      await db.saveSlots.update("slot_1", { replayImportRevision: crypto.randomUUID() });
      const stale = await store.commit("slot_1", "max", TORRE.id, beforeImport, { moments: [moment("test.revision.after_import")] });
      if (stale.status !== "STALE") throw Error("Pre-import gesture was accepted after a restore");
      const restored = await store.load("slot_1", "max", TORRE.id);
      if (restored.events.some(event => event.eventId === "test.revision.after_import")) throw Error("Discarded gesture was stored");
    } finally { db.close(); await db.delete(); }
  });
}
