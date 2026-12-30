import Dexie, { type Table } from "dexie";
import { z } from "zod";
import { backupAdventureArrays, readPortableAdventureRows, readPortableLegacyRows } from "./adventure-backup.js";
import { clearPending } from "./story-run.js";
import {
  SlotBackupPackageSchema,
  SlotBackupPayloadV2Schema,
  ReplayCheckpointSchema,
  type ReplayCheckpoint,
  SaveSlotSchema,
  SlotIdSchema,
  CompetencyProgressStateSchema,
  CharacterProgressStateSchema,
  ChallengeVariantSchema,
  type ChallengeVariant,
  type AssistanceLevel,
  type CharacterProgressState,
  type CompetencyProgressState,
  type EvidenceRecord,
  type NarrativeProgressState,
  type PendingPresentation,
  type SaveSlot,
  type SlotBackupPackage,
  type SlotId,
  type VariantAttemptLedger,
  type Hero,
  type JourneyEvent,
  type StoryState,
  type TrialState,
} from "@sylzei/content-schemas";
import {
  createInitialVariantLedger, recordAssistanceOnLedger, resolveChallengeTurn,
  type CoreTurnResolution, type EvaluationSubmissionInput,
} from "@sylzei/core";

type LegacyReplayMarker={slotId:SlotId;adventureId:string;step:string};
export type LocalReplayCheckpoint=(ReplayCheckpoint & {localRevision?:string}) | LegacyReplayMarker;

/** The story row holds the adventure revision even if only a trial or moment was written. */
export interface LocalStoryRun { slotId: SlotId; hero: Hero; scriptId: string; story: StoryState | null; revision: string }
export interface LocalTrialRun { slotId: SlotId; hero: Hero; trial: TrialState }
/** One level of one family for one hero. Repeating a level never takes anything away. */
export interface LocalLevelProgress { slotId: SlotId; hero: Hero; familyId: string; level: number; done: boolean; assistance: AssistanceLevel; attempts: number; doneIso?: string }

export class SylzeiPlayDatabase extends Dexie {
  saveSlots!: Table<SaveSlot, SlotId>;
  narrativeProgress!: Table<NarrativeProgressState, [SlotId, string]>;
  characterProgress!: Table<CharacterProgressState, [SlotId, string]>;
  competencyProgress!: Table<CompetencyProgressState, [SlotId, string]>;
  variantLedger!: Table<VariantAttemptLedger, [SlotId, string]>;
  evidenceRecords!: Table<EvidenceRecord, string>;
  replayCheckpoints!: Table<LocalReplayCheckpoint, [SlotId, string]>;
  pendingPresentations!: Table<PendingPresentation, string>;
  journeyEvents!: Table<JourneyEvent, [SlotId, string, string]>;
  /** Legacy single-run table, emptied by the version 4 upgrade. */
  storyRuns!: Table<{ slotId: SlotId; hero: Hero; story: StoryState | null; revision: string }, [SlotId, Hero]>;
  zoneRuns!: Table<LocalStoryRun, [SlotId, Hero, string]>;
  trialRuns!: Table<LocalTrialRun, [SlotId, Hero]>;
  levelProgress!: Table<LocalLevelProgress, [SlotId, Hero, string, number]>;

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
    // One replaceable replay checkpoint per slot and adventure. Never learning evidence.
    this.version(2).stores({replayCheckpoints:"[slotId+adventureId]"});
    // No writes on upgrade. The read adapter projects old merits without copying evidence.
    this.version(3).stores({
      journeyEvents: "[slotId+characterId+eventId], [slotId+characterId], slotId",
      storyRuns: "[slotId+hero], slotId",
      trialRuns: "[slotId+hero], slotId",
    });
    // Each zone keeps its own point. A primary key cannot change in place: Dexie recreates the
    // store and drops its rows. So the new key lives in its own table, and the old rows move
    // here in the same upgrade with their point and their revision untouched.
    this.version(4).stores({
      zoneRuns: "[slotId+hero+scriptId], [slotId+hero], slotId",
    }).upgrade(async (tx) => {
      const legacy = await tx.table("storyRuns").toArray() as { slotId: SlotId; hero: Hero; story: StoryState | null; revision: string }[];
      // One damaged row must not stop the game from opening: it stays in its old table, set aside
      // without being deleted, and every other row still moves to the zone it belongs to.
      for (const row of legacy) {
        // A row that cannot even name its zone or its point stays where it is, untouched.
        const usable = typeof row.slotId === "string" && typeof row.hero === "string"
          && (row.story === null || (typeof row.story === "object" && !Array.isArray(row.story)));
        if (!usable) continue;
        try {
          const named = row.story?.scriptId;
          const scriptId = typeof named === "string" && named ? named : "sin-aventura";
          await tx.table("zoneRuns").put({ ...row, scriptId });
          await tx.table("storyRuns").delete([row.slotId, row.hero]);
        } catch { /* the row stays where it is, untouched */ }
      }
    });
    // Level progress by hero and family: what is done, with what help, and how many tries.
    // Nothing on disk moves; the table starts empty and only records what is played from now on.
    this.version(5).stores({
      levelProgress: "[slotId+hero+familyId+level], [slotId+hero+familyId], slotId",
    });
  }
}

const DB_NAME = import.meta.env.DEV
  ? "sylzei_play_dev_sandbox"
  : "sylzei_play_local_v1";

export const db = new SylzeiPlayDatabase(DB_NAME);

// Slot creation and reactivation are serialized within the same local transaction.
export async function activateSlot(
  slotId: SlotId,
  emblemId: SaveSlot["emblemId"],
  timestampIso: string
): Promise<SaveSlot> {
  const initial = SaveSlotSchema.parse({
    slotId, emblemId, createdAtIso: timestampIso, lastActiveAtIso: timestampIso,
    activeCompanionId: "char.max", saveSchemaVersion: 1,
  });
  return db.transaction("rw", db.saveSlots, async () => {
    const existing = await db.saveSlots.get(initial.slotId);
    const next = existing
      ? SaveSlotSchema.parse({ ...existing, lastActiveAtIso: timestampIso })
      // New identities never depend on the creation timestamp or emblem matching an old slot.
      : { ...initial, replayImportRevision:crypto.randomUUID() };
    await db.saveSlots.put(next);
    return next;
  });
}

// Permission is advisory and deliberately separate from opening a local save.
export async function requestPersistentStorage(
  storage: Pick<StorageManager, "persist"> | Partial<Pick<StorageManager, "persist">> | undefined = globalThis.navigator?.storage
): Promise<"GRANTED" | "NOT_GRANTED" | "UNAVAILABLE"> {
  if (typeof storage?.persist !== "function") return "UNAVAILABLE";
  try {
    return await storage.persist() ? "GRANTED" : "NOT_GRANTED";
  } catch {
    return "NOT_GRANTED";
  }
}


// Save assistance before the caller can reveal a hint or solution.
export async function saveMaxAssistance(input: {
  slotId: SlotId;
  variant: ChallengeVariant;
  sessionId: string;
  level: Exclude<AssistanceLevel, "A0">;
}): Promise<VariantAttemptLedger> {
  const slotId = SlotIdSchema.parse(input.slotId);
  const variant = ChallengeVariantSchema.parse(input.variant);
  if (input.level !== "A1" && input.level !== "A2") throw new Error("Invalid assistance");
  return db.transaction("rw", [db.saveSlots, db.variantLedger], async () => {
    if (!await db.saveSlots.get(slotId)) throw new Error("No existe la partida");
    const previous = await db.variantLedger.get([slotId, variant.id]);
    if (previous && previous.semanticGroup !== variant.semanticGroup) throw new Error("Conflicting variant identity");
    const ledger = recordAssistanceOnLedger(
      previous ?? createInitialVariantLedger(slotId, variant, input.sessionId),
      input.level, "USER_HINT", input.sessionId
    );
    await db.variantLedger.put(ledger);
    return ledger;
  });
}

// Persisted state is never accepted from a stale UI snapshot.
export type MaxTurnInput = Omit<EvaluationSubmissionInput,
  "protagonistCharacterId" | "existingLedger" | "existingCompetencyState" |
  "allCompetenciesInSlot" | "existingCharacterState" |
  "priorEvidenceRecordsInSlot" | "allLedgersForPool">;

export type MaxTurnResult =
  | { kind: "COMMITTED"; resolution: CoreTurnResolution }
  | { kind: "ALREADY_COMMITTED"; evidence: EvidenceRecord };

export async function submitMaxTurn(input: MaxTurnInput): Promise<MaxTurnResult> {
  const slotId = SlotIdSchema.parse(input.slotId);
  const variant = ChallengeVariantSchema.parse(input.variant);
  const characterId = "char.max";
  return db.transaction("rw", [
    db.saveSlots, db.variantLedger, db.evidenceRecords, db.competencyProgress,
    db.characterProgress, db.pendingPresentations
  ], async () => {
    if (!await db.saveSlots.get(slotId)) throw new Error("No existe la partida");
    const existing = await db.evidenceRecords.get(input.eventId);
    if (existing) {
      if (existing.slotId !== slotId || existing.variantId !== variant.id ||
          existing.protagonistCharacterId !== characterId ||
          existing.adventureId !== input.adventureId || existing.sessionId !== input.sessionId) {
        throw new Error("El identificador del evento ya pertenece a otro turno");
      }
      return { kind: "ALREADY_COMMITTED", evidence: existing };
    }
    const ledgers = await db.variantLedger.where("[slotId+semanticGroup]")
      .between([slotId, Dexie.minKey], [slotId, Dexie.maxKey], true, true).toArray();
    const existingLedger = ledgers.find(l => l.variantId === variant.id) ?? null;
    if (existingLedger && existingLedger.semanticGroup !== variant.semanticGroup) throw new Error("Conflicting variant identity");
    const competencies = await db.competencyProgress.where("slotId").equals(slotId).toArray();
    const allCompetenciesInSlot = Object.fromEntries(competencies.map(c => [c.competencyId, c]));
    const existingCompetencyState = allCompetenciesInSlot[variant.competencyId] ??
      CompetencyProgressStateSchema.parse({ slotId, competencyId: variant.competencyId });
    const existingCharacterState = await db.characterProgress.get([slotId, characterId]) ??
      CharacterProgressStateSchema.parse({
        slotId, characterId, currentFormTier: 1, unlockedCapabilityIds: ["cap.max.axis_sight_basic"]
      });
    const priorEvidenceRecordsInSlot = await db.evidenceRecords.where("[slotId+competencyId]")
      .between([slotId, Dexie.minKey], [slotId, Dexie.maxKey], true, true).toArray();
    const resolution = resolveChallengeTurn({
      ...input, slotId, variant, protagonistCharacterId: characterId,
      existingLedger, existingCompetencyState, allCompetenciesInSlot, existingCharacterState,
      priorEvidenceRecordsInSlot, allLedgersForPool: Object.fromEntries(ledgers.map(l => [l.variantId, l]))
    });
    await db.variantLedger.put(resolution.updatedLedger);
    await db.evidenceRecords.add(resolution.evidenceRecord);
    await db.competencyProgress.put(resolution.updatedCompetency);
    await db.characterProgress.put(resolution.updatedCharacter);
    if (resolution.pendingPresentationToEnqueue) {
      // add, not put: a collision must roll back rather than replace an existing presentation.
      await db.pendingPresentations.add(resolution.pendingPresentationToEnqueue);
    }
    return { kind: "COMMITTED", resolution };
  });
}

export async function getPendingMaxPresentations(slotId: SlotId): Promise<PendingPresentation[]> {
  return db.pendingPresentations.where("[slotId+status]")
    .equals([SlotIdSchema.parse(slotId), "PENDING"]).filter(p => p.characterId === "char.max").toArray();
}

export async function confirmMaxPresentation(slotId: SlotId, presentationId: string): Promise<void> {
  SlotIdSchema.parse(slotId);
  await db.transaction("rw", db.pendingPresentations, async () => {
    const current = await db.pendingPresentations.get(presentationId);
    if (!current || current.slotId !== slotId || current.characterId !== "char.max") {
      throw new Error("Presentación no encontrada en esta partida");
    }
    if (current.status === "PENDING") {
      await db.pendingPresentations.update(presentationId, { status: "PRESENTED" });
    }
  });
}

function computeSimpleChecksum(rawJson: string): string {
  let hash = 2166136261;
  for (let i = 0; i < rawJson.length; i += 1) {
    hash ^= rawJson.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

const v3Envelope = z.object({
  format:z.literal("sylzei-play-slot-backup"),saveSchemaVersion:z.literal(3),exportedAtIso:z.string(),checksumHex:z.string().min(8),payload:z.record(z.unknown()),
});
const v3Arrays = z.object(backupAdventureArrays);
const looseEnvelope = z.object({
  format:z.literal("sylzei-play-slot-backup"), saveSchemaVersion:z.union([z.literal(1),z.literal(2),z.literal(3)]),
  exportedAtIso:z.string(), checksumHex:z.string().min(8), payload:z.record(z.unknown()),
});
type PortableV2 = Extract<SlotBackupPackage,{saveSchemaVersion:2}>;
type PortableRows = Omit<ReturnType<typeof readPortableAdventureRows>,"skipped">;
type PortableV3 = Omit<PortableV2,"saveSchemaVersion"|"payload"> & {saveSchemaVersion:3;payload:PortableV2["payload"]&PortableRows;skippedRows:number};

export async function exportSlotBackup(
  slotId: SlotId,
  exportedAtIso: string
): Promise<PortableV2|PortableV3> {
  // A concurrent learning turn may update several tables atomically. Export
  // must see one committed state, not an interleaving of independent reads.
  const rows = await db.transaction("r", [
    db.saveSlots, db.narrativeProgress, db.characterProgress,
    db.competencyProgress, db.variantLedger, db.evidenceRecords,
    db.pendingPresentations, db.replayCheckpoints, db.zoneRuns, db.trialRuns, db.journeyEvents,
    db.levelProgress,
  ], async () => {
    const slot = await db.saveSlots.get(slotId);
    if (!slot) {
      throw new Error(`No existe partida activa en ${slotId}`);
    }
    return {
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
      storyRuns:[],
      zoneRuns:await db.zoneRuns.where("slotId").equals(slotId).toArray(),
      trialRuns:await db.trialRuns.where("slotId").equals(slotId).toArray(),
      journeyEvents:await db.journeyEvents.where("slotId").equals(slotId).toArray(),
      levelProgress:await db.levelProgress.where("slotId").equals(slotId).toArray(),
      replayCheckpoints:(await db.replayCheckpoints.filter(row=>row.slotId===slotId).toArray()).flatMap(row=>{
        if("step" in row)return []; // Old markers did not contain a rehydratable cursor.
        return [ReplayCheckpointSchema.parse(row)];
      }),
    };
  });

  // AC-130: a damaged row is set aside and counted here, before the package is validated.
  const portable=readPortableLegacyRows(rows as unknown as Record<string,unknown>);
  const legacy=SlotBackupPayloadV2Schema.parse({...rows,...portable.rows});
  const format="sylzei-play-slot-backup" as const;
  const packageV2={format,saveSchemaVersion:2,exportedAtIso,checksumHex:computeSimpleChecksum(JSON.stringify(legacy)),payload:legacy} as const;
  SlotBackupPackageSchema.parse(packageV2);
  const {skipped,...adventure}=readPortableAdventureRows(slotId,rows);
  const skippedRows=portable.skipped+skipped;
  if(!rows.zoneRuns.length&&!rows.trialRuns.length&&!rows.journeyEvents.length&&!rows.levelProgress.length&&!skippedRows)return packageV2;
  const payload={...legacy,...adventure};
  return {format,saveSchemaVersion:3,exportedAtIso,checksumHex:computeSimpleChecksum(JSON.stringify(payload)),payload,skippedRows};
}

const slotTables = [db.saveSlots,db.narrativeProgress,db.characterProgress,db.competencyProgress,db.variantLedger,
  db.evidenceRecords,db.pendingPresentations,db.replayCheckpoints,db.storyRuns,db.zoneRuns,db.trialRuns,db.journeyEvents,
  db.levelProgress];

/** Called only inside a write transaction spanning all slot tables. */
async function clearSlotRows(targetSlotId: SlotId): Promise<void> {
  await db.narrativeProgress.where("slotId").equals(targetSlotId).delete();
  await db.characterProgress.where("slotId").equals(targetSlotId).delete();
  await db.competencyProgress.where("slotId").equals(targetSlotId).delete();
  await db.variantLedger.where("slotId").equals(targetSlotId).delete();
  await db.levelProgress.where("slotId").equals(targetSlotId).delete();
  await db.evidenceRecords.filter((e) => e.slotId === targetSlotId).delete();
  await db.pendingPresentations.filter((p) => p.slotId === targetSlotId).delete();
  await db.replayCheckpoints.filter(row=>row.slotId===targetSlotId).delete();
  await db.storyRuns.where("slotId").equals(targetSlotId).delete();
  await db.zoneRuns.where("slotId").equals(targetSlotId).delete();
  await db.trialRuns.where("slotId").equals(targetSlotId).delete();
  await db.journeyEvents.where("slotId").equals(targetSlotId).delete();
}

/** Storage operation only; the adult UI must confirm deletion before wiring it. */
export async function deleteSlotSafely(slotId:SlotId):Promise<void> {
  SlotIdSchema.parse(slotId);
  await db.transaction("rw",slotTables,async()=>{
    await clearSlotRows(slotId);
    await db.saveSlots.delete(slotId);
  });
  // Lo que quedó pendiente de guardar en esa partida se va con ella.
  clearPending(slotId);
}

export async function importSlotBackupSafely(rawUnknown:unknown,targetSlotId:SlotId):Promise<{skippedRows:number}> {
  SlotIdSchema.parse(targetSlotId);
  const envelope=looseEnvelope.safeParse(rawUnknown);
  const broken=()=>new Error("Integridad inválida: el archivo de respaldo está dañado.");
  if(!envelope.success)throw new Error("La copia no tiene el formato de una copia de Sylzei.");
  const {payload:incoming,saveSchemaVersion,...rest}=envelope.data;
  if(computeSimpleChecksum(JSON.stringify(incoming))!==envelope.data.checksumHex)throw broken();
  // AC-130: a damaged row is set aside and counted; the rest of the copy is imported.
  const portable=readPortableLegacyRows(incoming);
  const parsed=SlotBackupPackageSchema.parse({...rest,saveSchemaVersion:saveSchemaVersion===3?2:saveSchemaVersion,payload:{...incoming,...portable.rows}});
  const adventure=saveSchemaVersion===3?readPortableAdventureRows(parsed.payload.slot.slotId,v3Arrays.parse(incoming)):undefined;

  await db.transaction(
    "rw",
    slotTables,
    async () => {
      // Global primary keys must not be overwritten in another slot. Check
      // before deleting the destination, inside the same write transaction.
      const existingEvidence = await db.evidenceRecords.bulkGet(
        parsed.payload.evidenceRecords.map(record => record.eventId)
      );
      const existingPresentations = await db.pendingPresentations.bulkGet(
        parsed.payload.pendingPresentations.map(record => record.presentationId)
      );
      if (existingEvidence.some(record => record && record.slotId !== targetSlotId) ||
          existingPresentations.some(record => record && record.slotId !== targetSlotId)) {
        throw new Error("La copia contiene identificadores pertenecientes a otra partida.");
      }
      await clearSlotRows(targetSlotId);

      // Even a restore with no replay point or an identical cursor invalidates open views.
      // This revision is local metadata, deliberately omitted from portable backups.
      await db.saveSlots.put({ ...parsed.payload.slot, slotId: targetSlotId, replayImportRevision:crypto.randomUUID() });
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
      if(parsed.saveSchemaVersion===2)await db.replayCheckpoints.bulkPut(parsed.payload.replayCheckpoints.map(row=>({...row,slotId:targetSlotId})));
      if(adventure){
        // A copy from before version 4 carries one row per hero; it restores under its own story.
        const zones=[...adventure.zoneRuns,...adventure.storyRuns.map(row=>({...row,scriptId:row.scriptId??row.story?.scriptId??"sin-aventura"}))];
        await db.zoneRuns.bulkAdd(zones.map(row=>({...row,slotId:targetSlotId,revision:crypto.randomUUID()})));
        await db.trialRuns.bulkAdd(adventure.trialRuns.map(row=>({...row,slotId:targetSlotId})));
        await db.journeyEvents.bulkAdd(adventure.journeyEvents.map(row=>({...row,slotId:targetSlotId})));
        // El avance por niveles viaja con la partida; sin esto, restaurar una copia lo borraba.
        if(adventure.levelProgress.length)await db.levelProgress.bulkAdd(adventure.levelProgress.map(row=>({...row,slotId:targetSlotId})));
      }
    }
  );
  // La copia sustituye lo que hubiera en el hueco: lo pendiente de la partida anterior no entra en la nueva.
  clearPending(targetSlotId);
  return {skippedRows:portable.skipped+(adventure?.skipped??0)};
}
