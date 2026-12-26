import Dexie from "dexie";
import { CharacterProgressStateSchema, EvidenceRecordSchema, SaveSlotSchema } from "@sylzei/content-schemas";
import { JOURNEY_POLICY, journeyStatus } from "@sylzei/core";
import { readAdventureSnapshot } from "../src/storage/adventure-storage.js";
import { SylzeiPlayDatabase } from "../src/storage/db.js";

const when = "2026-12-26T12:00:00.000Z";
const legacySlot = SaveSlotSchema.parse({ slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: when, lastActiveAtIso: when, activeCompanionId: "char.max", saveSchemaVersion: 1 });
const legacyForm = CharacterProgressStateSchema.parse({ slotId: "slot_1", characterId: "char.max", currentFormTier: 2, unlockedCapabilityIds: [] });
const legacyEvidence = EvidenceRecordSchema.parse({ eventId: "test.v2.diagnosis", slotId: "slot_1", sessionId: "legacy_session", timestampIso: when,
  protagonistCharacterId: "char.max", adventureId: "adv.max.symmetry", challengeId: "chl.max.reflection", variantId: "var.max.diagnosis_1", semanticGroup: "g",
  competencyId: "comp.symmetry", contentVersion: "1.0.0", rubricVersion: "1.0.0", policyVersion: "1.0.0", outcomeBand: "SATISFIED", criteriaSatisfied: [], assistanceLevel: "A0", evidenceRole: "PRACTICE" });

export async function adventureMigrationCases(test: (name: string, run: () => Promise<void>) => Promise<void>) {
  await test("AC-128: IndexedDB v2 retains its slot, earned merit and form after upgrading and reopening", async () => {
    const name = `sylzei_test_migration_${crypto.randomUUID()}`;
    const old = new Dexie(name);
    old.version(1).stores({
      saveSlots: "slotId, lastActiveAtIso", narrativeProgress: "[slotId+adventureId], slotId, status",
      characterProgress: "[slotId+characterId], slotId, currentFormTier",
      competencyProgress: "[slotId+competencyId], slotId, accreditedStage",
      variantLedger: "[slotId+variantId], [slotId+semanticGroup], everRevealedA2",
      evidenceRecords: "eventId, [slotId+competencyId], [slotId+protagonistCharacterId]",
      pendingPresentations: "presentationId, [slotId+status]",
    });
    old.version(2).stores({ replayCheckpoints: "[slotId+adventureId]" });
    const modern = new SylzeiPlayDatabase(name);
    try {
      await old.open();
      await old.table("saveSlots").add(legacySlot);
      await old.table("characterProgress").add(legacyForm);
      await old.table("evidenceRecords").add(legacyEvidence);
      old.close();
      await modern.open();
      const first = await readAdventureSnapshot(modern, "slot_1", "max");
      if (first.grantedFormTier !== 2 || first.events.map(event => event.eventId).join() !== legacyEvidence.eventId) throw Error("Legacy form or merit lost");
      const status = journeyStatus({ events: first.events, slotId: "slot_1", characterId: "char.max", policy: JOURNEY_POLICY, grantedFormTier: first.grantedFormTier });
      if (status.formTier !== 2 || status.sparks.syl <= 0) throw Error("Legacy form or awarded points did not carry forward");
      if (modern.verno !== 3 || !["storyRuns", "trialRuns", "journeyEvents"].every(table => modern.tables.some(t => t.name === table))) throw Error("New IndexedDB stores missing");
      if (await modern.journeyEvents.count() !== 0 || await modern.storyRuns.count() !== 0 || await modern.trialRuns.count() !== 0) throw Error("Read rewrote historical evidence");
      const nova = await readAdventureSnapshot(modern, "slot_1", "nova");
      if (nova.grantedFormTier !== 1 || nova.events.length !== 0) throw Error("Merit or form crossed between heroes");
      modern.close();
      await modern.open();
      const reopened = await readAdventureSnapshot(modern, "slot_1", "max");
      if (JSON.stringify(first) !== JSON.stringify(reopened)) throw Error("Read changed after reopening");
      const preserved = await modern.saveSlots.get("slot_1");
      if (JSON.stringify(preserved) !== JSON.stringify(legacySlot)) throw Error("Migration rewrote the original save slot");
    } finally {
      old.close();
      await modern.delete();
    }
  });
}
