import { z } from "zod";
import {
  AssistanceLevelSchema,
  CompetencyStageSchema,
  FormTierSchema,
  PermanentIdSchema,
  SemVerSchema,
  SlotIdSchema,
  type SlotId,
} from "./ids.js";

export const SaveSlotSchema = z.object({
  slotId: SlotIdSchema,
  emblemId: z.enum(["CRYSTAL", "STAR", "LEAF", "COMET", "SPIRAL", "FEATHER"]),
  createdAtIso: z.string(),
  lastActiveAtIso: z.string(),
  activeCompanionId: PermanentIdSchema,
  subtitlesEnabled: z.boolean().default(true),
  audioMuted: z.boolean().default(false),
  saveSchemaVersion: z.literal(1),
  replayImportRevision: z.string().uuid().optional(),
});
export type SaveSlot = z.infer<typeof SaveSlotSchema>;

export const MaxC03StepSchema = z.enum(["A", "B", "C"]);
export type MaxC03Step = z.infer<typeof MaxC03StepSchema>;
const MaxC03PracticeEventSchema = z.object({
  eventId: z.string().uuid(), step: MaxC03StepSchema, role: z.literal("PRACTICE"),
});
export const MaxC03ProgressSchema = z.object({
  version: z.literal(1),
  steps: z.array(MaxC03PracticeEventSchema).max(3),
  replay: z.array(MaxC03PracticeEventSchema).max(3).optional(),
  replayRound: z.number().int().nonnegative().default(0),
  guided: z.array(MaxC03StepSchema).max(3),
}).superRefine((checkpoint, ctx) => {
  const order = MaxC03StepSchema.options;
  const steps = [...checkpoint.steps, ...(checkpoint.replay ?? [])];
  const valid = (events: typeof checkpoint.steps) => events.every((event, i) => event.step === order[i]);
  if (!valid(checkpoint.steps) || (checkpoint.replay && (checkpoint.steps.length !== 3 || !valid(checkpoint.replay))) ||
      new Set(steps.map(e => e.eventId)).size !== steps.length || new Set(checkpoint.guided).size !== checkpoint.guided.length) {
    ctx.addIssue({code: "custom", message: "Invalid Max C03 checkpoint"});
  }
});
export type MaxC03Progress = z.infer<typeof MaxC03ProgressSchema>;

export const NarrativeProgressStateSchema = z.object({
  slotId: SlotIdSchema,
  adventureId: PermanentIdSchema,
  status: z.enum(["NOT_STARTED", "IN_PROGRESS", "COMPLETED"]),
  currentNodeId: z.string(),
  visitedNodeIds: z.array(z.string()).default([]),
  unlockedRegionIds: z.array(PermanentIdSchema).default([]),
  updatedAtIso: z.string(),
  // Optional additive fields; prior saves and DB indexes remain unchanged.
  maxC03: MaxC03ProgressSchema.optional(),
  novaRelay: z.object({
    contentVersion: SemVerSchema,
    variantId: PermanentIdSchema,
    activatedStepIds: z.array(z.string().min(2)).max(32),
    revision: z.number().int().nonnegative(),
  }).optional(),
}).superRefine(({adventureId,status,currentNodeId,maxC03},ctx)=>{
  if(!maxC03)return;
  const complete=maxC03.steps.length===3;
  const phaseOk=currentNodeId==="N1"?maxC03.steps.length===0:
    currentNodeId==="N2"?!complete:["N3","N4","N5"].includes(currentNodeId)&&complete;
  if(adventureId!=="adv.max.symmetry_core"||!phaseOk||status==="NOT_STARTED"||(status==="COMPLETED"&&currentNodeId!=="N5")||
     (currentNodeId==="N1"&&maxC03.guided.length>0)||maxC03.guided.some(step=>MaxC03StepSchema.options.indexOf(step)>maxC03.steps.length)){
    ctx.addIssue({code:"custom",path:["maxC03"],message:"Max C03 checkpoint does not match the saved story"});
  }
});
export type NarrativeProgressState = z.infer<typeof NarrativeProgressStateSchema>;

export const CharacterProgressStateSchema = z.object({
  slotId: SlotIdSchema,
  characterId: PermanentIdSchema,
  currentFormTier: FormTierSchema,
  grantedUnderPolicyVersion: SemVerSchema.nullable().default(null),
  unlockedCapabilityIds: z.array(PermanentIdSchema),
  unlockedManifestationIds: z.array(PermanentIdSchema).default([]),
  pendingVerificationCompetencyIds: z.array(PermanentIdSchema).default([]),
});
export type CharacterProgressState = z.infer<typeof CharacterProgressStateSchema>;

export const CompetencyProgressStateSchema = z.object({
  slotId: SlotIdSchema,
  competencyId: PermanentIdSchema,
  exposureRecorded: z.boolean().default(false),
  comprehensionChecksPassed: z.number().int().nonnegative().default(0),
  distinctAppliedSemanticGroups: z.array(z.string()).default([]),
  retentionVerified: z.boolean().default(false),
  transferVerified: z.boolean().default(false),
  accreditedStage: CompetencyStageSchema.default("NONE"),
  needsGentleRefresh: z.boolean().default(false),
});
export type CompetencyProgressState = z.infer<typeof CompetencyProgressStateSchema>;

export const VariantAttemptLedgerSchema = z.object({
  slotId: SlotIdSchema,
  variantId: PermanentIdSchema,
  semanticGroup: z.string(),
  everRevealedA2: z.boolean().default(false),
  firstRevealSource: z.enum(["NONE", "USER_HINT", "AUTO_FEEDBACK_REVEAL"]).default("NONE"),
  activeRunMaxAssistance: AssistanceLevelSchema.default("A0"),
  activeRunFailedSubmissions: z.number().int().nonnegative().default(0),
  // Aditivo: las partidas anteriores no lo tienen y conservan su comportamiento.
  // false = intento a medias: salir y volver a entrar no borra la ayuda ni los fallos.
  activeRunSolved: z.boolean().optional(),
  autonomousA0SolvedEver: z.boolean().default(false),
  lastAttemptSessionId: z.string(),
  totalSubmissions: z.number().int().nonnegative().default(0),
});
export type VariantAttemptLedger = z.infer<typeof VariantAttemptLedgerSchema>;

export const EvidenceRoleRecordedSchema = z.enum([
  "PRACTICE",
  "COMPREHENSION",
  "INDEPENDENT_APPLICATION",
  "TRUE_TRANSFER",
  "RETENTION_CHECK",
]);
export type EvidenceRoleRecorded = z.infer<typeof EvidenceRoleRecordedSchema>;

export const EvidenceRecordSchema = z.object({
  eventId: z.string().min(6),
  slotId: SlotIdSchema,
  sessionId: z.string().min(2),
  timestampIso: z.string(),
  protagonistCharacterId: PermanentIdSchema,
  adventureId: PermanentIdSchema,
  challengeId: PermanentIdSchema,
  variantId: PermanentIdSchema,
  semanticGroup: z.string(),
  competencyId: PermanentIdSchema,
  contentVersion: SemVerSchema,
  rubricVersion: SemVerSchema,
  policyVersion: SemVerSchema,
  outcomeBand: z.enum(["INSUFFICIENT", "PARTIAL", "SATISFIED"]),
  criteriaSatisfied: z.array(z.string()),
  assistanceLevel: AssistanceLevelSchema,
  evidenceRole: EvidenceRoleRecordedSchema,
});
export type EvidenceRecord = z.infer<typeof EvidenceRecordSchema>;

export const PendingPresentationSchema = z.object({
  presentationId: z.string().min(6),
  slotId: SlotIdSchema,
  characterId: PermanentIdSchema,
  fromFormTier: FormTierSchema,
  toFormTier: FormTierSchema,
  newlyUnlockedCapabilityIds: z.array(PermanentIdSchema),
  newlyUnlockedManifestationIds: z.array(PermanentIdSchema),
  createdAtIso: z.string(),
  status: z.enum(["PENDING", "PRESENTED"]),
});
export type PendingPresentation = z.infer<typeof PendingPresentationSchema>;

const replayStages = z.enum(["N1", "N2", "N3", "N4", "N5", "done"]);
export const ReplayCheckpointSchema = z.object({
  version: z.literal(1),
  slotId: SlotIdSchema,
  adventureId: z.enum(["adv.max.symmetry_core", "adv.nova.ciudadela_relay"]),
  destination: z.number().int().min(0).max(3).nullable(),
  contentVersion: SemVerSchema,
  cursor: z.discriminatedUnion("kind", [
    z.object({kind:z.literal("at"),stage:replayStages}),
    z.object({kind:z.literal("c03"),stage:z.literal("N2"),step:MaxC03StepSchema,confirmed:z.boolean(),guided:z.boolean()}),
    z.object({kind:z.literal("max"),stage:z.enum(["N2","N3","N4"]),variantId:PermanentIdSchema,confirmed:z.boolean(),guided:z.boolean()}),
    z.object({kind:z.literal("nova"),stage:z.enum(["N2","N3"]),variantId:PermanentIdSchema,sequence:z.array(z.string().min(2)).max(32),guided:z.boolean()}),
  ]),
}).superRefine(({adventureId,destination,cursor},ctx)=>{
  const max=adventureId==="adv.max.symmetry_core", {kind,stage}=cursor;
  const entry=destination===null?null:"N"+(destination+(max?2:1));
  const closure=max?"N5":"N4";
  if ((max&&destination===3)||(kind==="nova"&&max)||((kind==="c03"||kind==="max")&&!max)||
    (kind==="at"&&(stage==="done"?entry===null:stage!=="N1"&&stage!==closure))||
    (entry!==null&&stage!=="done"&&stage!==entry)||
    (kind==="nova"&&new Set(cursor.sequence).size!==cursor.sequence.length)){
    ctx.addIssue({code:"custom",path:["cursor"],message:"El punto guardado no corresponde a esta práctica."});
  }
});
export type ReplayCheckpoint = z.infer<typeof ReplayCheckpointSchema>;
export type ReplayCursor = ReplayCheckpoint["cursor"];

const backupPayloadV1 = z.object({
  slot: SaveSlotSchema.omit({replayImportRevision:true}),
  narrativeProgress: z.array(NarrativeProgressStateSchema),
  characterProgress: z.array(CharacterProgressStateSchema),
  competencyProgress: z.array(CompetencyProgressStateSchema),
  variantLedger: z.array(VariantAttemptLedgerSchema),
  evidenceRecords: z.array(EvidenceRecordSchema),
  pendingPresentations: z.array(PendingPresentationSchema),
});
export const SlotBackupPayloadV2Schema = backupPayloadV1.extend({replayCheckpoints:z.array(ReplayCheckpointSchema).max(2)});
const backupEnvelope=z.object({
  format:z.literal("sylzei-play-slot-backup"),
  exportedAtIso:z.string(),
  checksumHex:z.string().min(8),
});
export const SlotBackupPackageSchema=z.discriminatedUnion("saveSchemaVersion",[
  backupEnvelope.extend({saveSchemaVersion:z.literal(1),payload:backupPayloadV1}),
  backupEnvelope.extend({saveSchemaVersion:z.literal(2),payload:SlotBackupPayloadV2Schema}),
]).superRefine(({payload},ctx)=>{
  const slotId=payload.slot.slotId;
  function rows<T extends {slotId:SlotId}>(table:string,items:readonly T[],key:(row:T)=>string){
    const keys=new Set<string>();
    items.forEach((row,index)=>{
      const id=key(row);
      if(row.slotId!==slotId||keys.has(id))ctx.addIssue({code:"custom",path:["payload",table,index],message:"La copia contiene filas de otra partida o identificadores duplicados."});
      keys.add(id);
    });
  }
  rows("narrativeProgress",payload.narrativeProgress,r=>r.adventureId);
  rows("characterProgress",payload.characterProgress,r=>r.characterId);
  rows("competencyProgress",payload.competencyProgress,r=>r.competencyId);
  rows("variantLedger",payload.variantLedger,r=>r.variantId);
  rows("evidenceRecords",payload.evidenceRecords,r=>r.eventId);
  rows("pendingPresentations",payload.pendingPresentations,r=>r.presentationId);
  if("replayCheckpoints" in payload){
    rows("replayCheckpoints",payload.replayCheckpoints,r=>r.adventureId);
    const stories=new Set(payload.narrativeProgress.map(r=>r.adventureId));
    for(const [index,row] of payload.replayCheckpoints.entries())if(!stories.has(row.adventureId))ctx.addIssue({code:"custom",path:["payload","replayCheckpoints",index],message:"La práctica no corresponde a una aventura de esta copia."});
  }
});
export type SlotBackupPackage = z.infer<typeof SlotBackupPackageSchema>;
