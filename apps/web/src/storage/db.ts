import Dexie, { type Table } from "dexie";
import {
  SlotBackupPackageSchema,
  type CharacterProgressState,
  type CompetencyProgressState,
  type EvidenceRecord,
  type NarrativeProgressState,
  type PendingPresentation,
  type SaveSlot,
  type SlotBackupPackage,
  type SlotId,
  type VariantAttemptLedger,
} from "@sylzei/content-schemas";
import type { CoreTurnResolution } from "@sylzei/core";

export class SylzeiPlayDatabase extends Dexie {
  saveSlots!: Table<SaveSlot, SlotId>;
  narrativeProgress!: Table<NarrativeProgressState, [SlotId, string]>;
  characterProgress!: Table<CharacterProgressState, [SlotId, string]>;
  competencyProgress!: Table<CompetencyProgressState, [SlotId, string]>;
  variantLedger!: Table<VariantAttemptLedger, [SlotId, string]>;
  evidenceRecords!: Table<EvidenceRecord, string>;
  pendingPresentations!: Table<PendingPresentation, string>;

  constructor(dbName: string) {
    super(dbName);
    this.version(1).stores({
      saveSlots: "slotId, lastActiveAtIso",
      narrativeProgress: "[slotId+adventureId], slotId, status",
      characterProgress: "[slotId+characterId], slotId, currentFormTier",
      competencyProgress: "[slotId+competencyId], slotId, accreditedStage",
      variantLedger: "[slotId+variantId], [slotId+semanticGroup], everRevealedA2",
      evidenceRecords: "eventId, [slotId+competencyId], [slotId+protagonistCharacterId]",
      pendingPresentations: "presentationId, [slotId+status]",
    });
  }
}

const DB_NAME = import.meta.env.DEV
  ? "sylzei_play_dev_sandbox"
  : "sylzei_play_local_v1";

export const db = new SylzeiPlayDatabase(DB_NAME);

// INV-11 & ADR-004: Guardar antes de animar en una única transacción atómica
export async function commitTurnResolutionAtomic(
  resolution: CoreTurnResolution
): Promise<void> {
  await db.transaction(
    "rw",
    [
      db.variantLedger,
      db.evidenceRecords,
      db.competencyProgress,
      db.characterProgress,
      db.pendingPresentations,
    ],
    async () => {
      const existing = await db.evidenceRecords.get(resolution.evidenceRecord.eventId);
      if (existing) {
        return;
      }
      await db.variantLedger.put(resolution.updatedLedger);
      await db.evidenceRecords.add(resolution.evidenceRecord);
      await db.competencyProgress.put(resolution.updatedCompetency);
      await db.characterProgress.put(resolution.updatedCharacter);
      if (resolution.pendingPresentationToEnqueue) {
        await db.pendingPresentations.put(resolution.pendingPresentationToEnqueue);
      }
    }
  );
}

export async function markPresentationShown(presentationId: string): Promise<void> {
  await db.pendingPresentations.update(presentationId, { status: "PRESENTED" });
}

function computeSimpleChecksum(rawJson: string): string {
  let hash = 2166136261;
  for (let i = 0; i < rawJson.length; i += 1) {
    hash ^= rawJson.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export async function exportSlotBackup(
  slotId: SlotId,
  exportedAtIso: string
): Promise<SlotBackupPackage> {
  const slot = await db.saveSlots.get(slotId);
  if (!slot) {
    throw new Error(`No existe partida activa en ${slotId}`);
  }
  const payload = {
    slot,
    narrativeProgress: await db.narrativeProgress.where("slotId").equals(slotId).toArray(),
    characterProgress: await db.characterProgress.where("slotId").equals(slotId).toArray(),
    competencyProgress: await db.competencyProgress.where("slotId").equals(slotId).toArray(),
    variantLedger: await db.variantLedger.where("slotId").equals(slotId).toArray(),
    evidenceRecords: await db.evidenceRecords
      .filter((ev) => ev.slotId === slotId)
      .toArray(),
    pendingPresentations: await db.pendingPresentations
      .filter((p) => p.slotId === slotId)
      .toArray(),
  };

  const checksumHex = computeSimpleChecksum(JSON.stringify(payload));
  return SlotBackupPackageSchema.parse({
    format: "sylzei-play-slot-backup",
    saveSchemaVersion: 1,
    exportedAtIso,
    checksumHex,
    payload,
  });
}

export async function importSlotBackupSafely(
  rawUnknown: unknown,
  targetSlotId: SlotId
): Promise<void> {
  const parsed = SlotBackupPackageSchema.parse(rawUnknown);
  const expectedChecksum = computeSimpleChecksum(JSON.stringify(parsed.payload));
  if (expectedChecksum !== parsed.checksumHex) {
    throw new Error("Integridad inválida: el archivo de respaldo está dañado.");
  }

  await db.transaction(
    "rw",
    [
      db.saveSlots,
      db.narrativeProgress,
      db.characterProgress,
      db.competencyProgress,
      db.variantLedger,
      db.evidenceRecords,
      db.pendingPresentations,
    ],
    async () => {
      await db.narrativeProgress.where("slotId").equals(targetSlotId).delete();
      await db.characterProgress.where("slotId").equals(targetSlotId).delete();
      await db.competencyProgress.where("slotId").equals(targetSlotId).delete();
      await db.variantLedger.where("slotId").equals(targetSlotId).delete();
      await db.evidenceRecords.filter((e) => e.slotId === targetSlotId).delete();
      await db.pendingPresentations.filter((p) => p.slotId === targetSlotId).delete();

      await db.saveSlots.put({ ...parsed.payload.slot, slotId: targetSlotId });
      await db.narrativeProgress.bulkPut(
        parsed.payload.narrativeProgress.map((r) => ({ ...r, slotId: targetSlotId }))
      );
      await db.characterProgress.bulkPut(
        parsed.payload.characterProgress.map((r) => ({ ...r, slotId: targetSlotId }))
      );
      await db.competencyProgress.bulkPut(
        parsed.payload.competencyProgress.map((r) => ({ ...r, slotId: targetSlotId }))
      );
      await db.variantLedger.bulkPut(
        parsed.payload.variantLedger.map((r) => ({ ...r, slotId: targetSlotId }))
      );
      await db.evidenceRecords.bulkPut(
        parsed.payload.evidenceRecords.map((r) => ({ ...r, slotId: targetSlotId }))
      );
      await db.pendingPresentations.bulkPut(
        parsed.payload.pendingPresentations.map((r) => ({ ...r, slotId: targetSlotId }))
      );
    }
  );
}
