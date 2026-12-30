import Dexie from "dexie";
import { CharacterProgressStateSchema, EvidenceRecordSchema, SaveSlotSchema } from "@sylzei/content-schemas";
import { JOURNEY_POLICY, journeyStatus, startStory } from "@sylzei/core";
import { readAdventureSnapshot } from "../src/storage/adventure-storage.js";
import { TORRE } from "../src/content/torre/guion.js";
import { SylzeiPlayDatabase } from "../src/storage/db.js";

const when = "2026-12-26T12:00:00.000Z";
export const legacySlot = SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 });
const legacyForm = CharacterProgressStateSchema.parse({ slotId: "slot_1", characterId: "char.max", currentFormTier: 2, unlockedCapabilityIds: [] });
export const legacyEvidence = EvidenceRecordSchema.parse({ eventId: "test.v2.diagnosis", slotId: "slot_1", sessionId: "legacy_session", timestampIso: when,
  protagonistCharacterId: "char.max", adventureId: "adv.max.symmetry", challengeId: "chl.max.reflection", variantId: "var.max.diagnosis_1", semanticGroup: "g",
  competencyId: "comp.symmetry", contentVersion: "1.0.0", rubricVersion: "1.0.0", policyVersion: "1.0.0", outcomeBand: "SATISFIED", criteriaSatisfied: [], assistanceLevel: "A0", evidenceRole: "PRACTICE" });

function legacyDb(name: string, version: 1 | 2 = 2) {
    const old = new Dexie(name);
    old.version(1).stores({
      saveSlots: "slotId, lastActiveAtIso", narrativeProgress: "[slotId+adventureId], slotId, status",
      characterProgress: "[slotId+characterId], slotId, currentFormTier",
      competencyProgress: "[slotId+competencyId], slotId, accreditedStage",
      variantLedger: "[slotId+variantId], [slotId+semanticGroup], everRevealedA2",
      evidenceRecords: "eventId, [slotId+competencyId], [slotId+protagonistCharacterId]",
      pendingPresentations: "presentationId, [slotId+status]",
    });
    if (version === 2) old.version(2).stores({ replayCheckpoints: "[slotId+adventureId]" });
    return old;
}

export async function adventureMigrationCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {
  await test("AC-128: IndexedDB v2 retains its slot, earned merit and form after upgrading and reopening", async () => {
    const name = `sylzei_test_migration_${crypto.randomUUID()}`;
    const old = legacyDb(name);
    const modern = new SylzeiPlayDatabase(name);
    try {
      await old.open();
      await old.table("saveSlots").add(legacySlot);
      await old.table("characterProgress").add(legacyForm);
      await old.table("evidenceRecords").add(legacyEvidence);
      old.close();
      await modern.open();
      const first = await readAdventureSnapshot(modern, "slot_1", "max", TORRE.id);
      if (first.grantedFormTier !== 2 || first.events.map(event => event.eventId).join() !== legacyEvidence.eventId) throw Error("Legacy form or merit lost");
      const status = journeyStatus({ events: first.events, slotId: "slot_1", characterId: "char.max", policy: JOURNEY_POLICY, grantedFormTier: first.grantedFormTier });
      if (status.formTier !== 2 || status.sparks.syl <= 0) throw Error("Legacy form or awarded points did not carry forward");
      if (modern.verno !== 5 || !["zoneRuns", "trialRuns", "journeyEvents", "levelProgress"].every(table => modern.tables.some(t => t.name === table))) throw Error("New IndexedDB stores missing");
      if (await modern.journeyEvents.count() !== 0 || await modern.zoneRuns.count() !== 0 || await modern.trialRuns.count() !== 0) throw Error("Read rewrote historical evidence");
      const nova = await readAdventureSnapshot(modern, "slot_1", "nova", TORRE.id);
      if (nova.grantedFormTier !== 1 || nova.events.length !== 0) throw Error("Merit or form crossed between heroes");
      modern.close();
      await modern.open();
      const reopened = await readAdventureSnapshot(modern, "slot_1", "max", TORRE.id);
      if (JSON.stringify(first) !== JSON.stringify(reopened)) throw Error("Read changed after reopening");
      const preserved = await modern.saveSlots.get("slot_1");
      if (JSON.stringify(preserved) !== JSON.stringify(legacySlot)) throw Error("Migration rewrote the original save slot");
    } finally {
      old.close();
      await modern.delete();
    }
  });

  await test("AC-183: a version 3 point moves to its own zone in version 4 without losing anything", async () => {
    const name = `sylzei_test_migration_${crypto.randomUUID()}`;
    const v3 = new Dexie(name);
    v3.version(1).stores({ saveSlots: "slotId, lastActiveAtIso", narrativeProgress: "[slotId+adventureId], slotId, status",
      characterProgress: "[slotId+characterId], slotId, currentFormTier", competencyProgress: "[slotId+competencyId], slotId, accreditedStage",
      variantLedger: "[slotId+variantId], [slotId+semanticGroup], everRevealedA2", evidenceRecords: "eventId, [slotId+competencyId], [slotId+protagonistCharacterId]",
      pendingPresentations: "presentationId, [slotId+status]" });
    v3.version(2).stores({ replayCheckpoints: "[slotId+adventureId]" });
    v3.version(3).stores({ journeyEvents: "[slotId+characterId+eventId], [slotId+characterId], slotId", storyRuns: "[slotId+hero], slotId", trialRuns: "[slotId+hero], slotId" });
    const modern = new SylzeiPlayDatabase(name);
    try {
      await v3.open();
      await v3.table("saveSlots").add(legacySlot);
      const point = { ...startStory(TORRE, "max").state, beatId: "carta" };
      await v3.table("storyRuns").add({ slotId: "slot_1", hero: "max", story: point, revision: "old-revision" });
      v3.close();
      await modern.open();
      const row = await modern.zoneRuns.get(["slot_1", "max", TORRE.id]);
      if (!row || row.story?.beatId !== "carta" || row.revision !== "old-revision") throw Error("The old point was not carried to its zone");
      if (await modern.storyRuns.count() !== 0) throw Error("The old single-run row was left behind");
      const snapshot = await readAdventureSnapshot(modern, "slot_1", "max", TORRE.id);
      if (snapshot.story?.beatId !== "carta") throw Error("The zone does not resume the migrated point");
      const other = await readAdventureSnapshot(modern, "slot_1", "max", "story.otra-zona");
      if (other.story !== null) throw Error("Another zone inherited the migrated point");
    } finally { v3.close(); await modern.delete(); }
  });

  await test("AC-188: a damaged old row does not stop the game from opening", async () => {
    const name = `sylzei_test_migration_${crypto.randomUUID()}`;
    const v3 = new Dexie(name);
    v3.version(1).stores({ saveSlots: "slotId, lastActiveAtIso", narrativeProgress: "[slotId+adventureId], slotId, status",
      characterProgress: "[slotId+characterId], slotId, currentFormTier", competencyProgress: "[slotId+competencyId], slotId, accreditedStage",
      variantLedger: "[slotId+variantId], [slotId+semanticGroup], everRevealedA2", evidenceRecords: "eventId, [slotId+competencyId], [slotId+protagonistCharacterId]",
      pendingPresentations: "presentationId, [slotId+status]" });
    v3.version(2).stores({ replayCheckpoints: "[slotId+adventureId]" });
    v3.version(3).stores({ journeyEvents: "[slotId+characterId+eventId], [slotId+characterId], slotId", storyRuns: "[slotId+hero], slotId", trialRuns: "[slotId+hero], slotId" });
    const modern = new SylzeiPlayDatabase(name);
    try {
      await v3.open();
      await v3.table("saveSlots").add(legacySlot);
      // One good row, one whose scriptId is not text, and one that cannot even be keyed.
      await v3.table("storyRuns").add({ slotId: "slot_1", hero: "max", story: { ...startStory(TORRE, "max").state, beatId: "carta" }, revision: "good" });
      await v3.table("storyRuns").add({ slotId: "slot_1", hero: "nova", story: { ...startStory(TORRE, "nova").state, beatId: "carta", scriptId: 42 }, revision: "numbered" });
      await v3.table("storyRuns").add({ slotId: "slot_2", hero: "nova", story: "roto" as never, revision: "broken" });
      v3.close();
      // The upgrade must not throw: the game opens even with a damaged row on disk.
      await modern.open();
      const good = await modern.zoneRuns.get(["slot_1", "max", TORRE.id]);
      if (!good || good.story?.beatId !== "carta") throw Error("The good row did not reach its zone");
      const numbered = await modern.zoneRuns.get(["slot_1", "nova", "sin-aventura"]);
      if (!numbered) throw Error("A row with a scriptId that is not text was lost instead of being set aside");
      // The row that could not be keyed stays where it was, untouched.
      const left = await modern.storyRuns.toArray();
      if (left.length !== 1 || left[0]!.revision !== "broken") throw Error("The damaged row was deleted or moved: " + JSON.stringify(left));
      const snapshot = await readAdventureSnapshot(modern, "slot_1", "max", TORRE.id);
      if (snapshot.story?.beatId !== "carta") throw Error("The game cannot read the good point after the damaged row");
    } finally { v3.close(); await modern.delete(); }
  });

  for (const oldVersion of [1, 2] as const) {
    await test(`AC-128: v${oldVersion} ${oldVersion === 1 ? "upgrades directly to v3" : "connection left open does not block v3"}`, async () => {
      const name = `sylzei_test_migration_${crypto.randomUUID()}`;
      const old = legacyDb(name, oldVersion), modern = new SylzeiPlayDatabase(name);
      let notified = false;
      old.on("versionchange", () => { notified = true; });
      try {
        await old.open();
        await old.table("saveSlots").add(legacySlot);
        await old.table("characterProgress").add(legacyForm);
        await old.table("evidenceRecords").add(legacyEvidence);
        if (oldVersion === 1) old.close();
        await modern.open();
        if (oldVersion === 2 && !notified) throw Error("An open old connection did not receive versionchange");
        const snapshot = await readAdventureSnapshot(modern, "slot_1", "max", TORRE.id);
        if (modern.verno !== 5 || snapshot.grantedFormTier !== 2 || snapshot.events[0]?.eventId !== legacyEvidence.eventId) throw Error("Upgrade lost old progress");
        // A tab still running the previous app can reopen the database and read its old tables.
        if (oldVersion === 2 && !(await old.table("saveSlots").get("slot_1"))) throw Error("Old connection could not read its slot after upgrading");
      } finally {old.close(); await modern.delete();}
    });
  }

}
