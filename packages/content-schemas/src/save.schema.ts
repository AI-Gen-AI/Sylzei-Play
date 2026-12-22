import { z } from "zod";
import {
  AssistanceLevelSchema,
  CompetencyStageSchema,
  FormTierSchema,
  PermanentIdSchema,
  SemVerSchema,
  SlotIdSchema,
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

export const SlotBackupPackageSchema = z.object({
  format: z.literal("sylzei-play-slot-backup"),
  saveSchemaVersion: z.literal(1),
  exportedAtIso: z.string(),
  checksumHex: z.string().min(8),
  payload: z.object({
    slot: SaveSlotSchema,
    narrativeProgress: z.array(NarrativeProgressStateSchema),
    characterProgress: z.array(CharacterProgressStateSchema),
    competencyProgress: z.array(CompetencyProgressStateSchema),
    variantLedger: z.array(VariantAttemptLedgerSchema),
    evidenceRecords: z.array(EvidenceRecordSchema),
    pendingPresentations: z.array(PendingPresentationSchema),
  }),
});
export type SlotBackupPackage = z.infer<typeof SlotBackupPackageSchema>;
