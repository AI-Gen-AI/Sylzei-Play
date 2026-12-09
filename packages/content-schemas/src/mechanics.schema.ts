import { z } from "zod";
import { PermanentIdSchema, SemVerSchema } from "./ids.js";
import { ActivityFamilySchema } from "./taxonomy.schema.js";

export const PieceOrientationSchema = z.enum(["0", "90", "180", "270"]);
export type PieceOrientation = z.infer<typeof PieceOrientationSchema>;

export const GridPieceKindSchema = z.enum([
  "CRYSTAL_CYAN",
  "FILAMENT_GOLD",
  "ANCHOR_NODE",
  "CORRUPTED_SHARD",
]);
export type GridPieceKind = z.infer<typeof GridPieceKindSchema>;

export const GridPieceSchema = z.object({
  x: z.number().int(),
  y: z.number().int(),
  kind: GridPieceKindSchema,
  orientationDeg: PieceOrientationSchema.default("0"),
});
export type GridPiece = z.infer<typeof GridPieceSchema>;

export const SymmetryAxisSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("VERTICAL"), x: z.number() }),
  z.object({ kind: z.literal("HORIZONTAL"), y: z.number() }),
  z.object({ kind: z.literal("DIAGONAL_MAIN"), originX: z.number(), originY: z.number() }),
  z.object({ kind: z.literal("DIAGONAL_ANTI"), originX: z.number(), originY: z.number() }),
]);
export type SymmetryAxis = z.infer<typeof SymmetryAxisSchema>;

export const DiagnosticSealOptionSchema = z.object({
  sealId: z.string().min(2),
  label: z.string().min(2),
  isSymmetricValid: z.boolean(),
  defectReason: z.enum(["NONE", "DISTANCE_ERROR", "TRANSLATED_NOT_MIRRORED"]).default("NONE"),
});
export type DiagnosticSealOption = z.infer<typeof DiagnosticSealOptionSchema>;

export const AxialSymmetryParamsSchema = z.object({
  mechanicType: z.literal("R1_AXIAL_SYMMETRY"),
  subMode: z.enum([
    "DIAGNOSTIC_MULTI_SEAL",
    "CONSTRUCT_MIRROR",
    "RESONATOR_EQUILIBRIUM",
  ]),
  gridWidth: z.number().int().min(4).max(12),
  gridHeight: z.number().int().min(4).max(12),
  axis: SymmetryAxisSchema,
  lockedReferencePieces: z.array(GridPieceSchema),
  preplacedMutablePieces: z.array(GridPieceSchema).default([]),
  diagnosticSeals: z.array(DiagnosticSealOptionSchema).default([]),
  requiredDiscordantPiece: z.object({ sealId: z.string().min(2), x: z.number().int(), y: z.number().int() }).optional(),
  conceptualHintText: z.string().min(5),
});
export type AxialSymmetryParams = z.infer<typeof AxialSymmetryParamsSchema>;

export const CausalDagParamsSchema = z.object({
  mechanicType: z.literal("R2_CAUSAL_DAG"),
  nodes: z.array(
    z.object({
      id: z.string().min(2),
      label: z.string().min(2),
    })
  ).min(2),
  edges: z.array(
    z.object({
      fromPrecondition: z.string().min(2),
      toStep: z.string().min(2),
    })
  ),
  requiredTargetSteps: z.array(z.string().min(2)).min(2),
  forbiddenSteps: z.array(z.string()).default([]),
  conceptualHintText: z.string().min(5),
});
export type CausalDagParams = z.infer<typeof CausalDagParamsSchema>;

export const IntendedEvidenceRoleSchema = z.enum([
  "COMPREHENSION",
  "APPLICATION",
  "TRUE_TRANSFER",
  "RETENTION",
]);
export type IntendedEvidenceRole = z.infer<typeof IntendedEvidenceRoleSchema>;

export const ChallengeVariantSchema = z.object({
  id: PermanentIdSchema,
  challengeId: PermanentIdSchema,
  competencyId: PermanentIdSchema,
  contentVersion: SemVerSchema,
  rubricVersion: SemVerSchema,
  title: z.string().min(3),
  promptText: z.string().min(5),
  activityFamily: ActivityFamilySchema,
  intendedRole: IntendedEvidenceRoleSchema,
  semanticGroup: z.string().min(3),
  isDerivableTemplate: z.boolean().default(false),
  mechanic: z.discriminatedUnion("mechanicType", [
    AxialSymmetryParamsSchema,
    CausalDagParamsSchema,
  ]),
});
export type ChallengeVariant = z.infer<typeof ChallengeVariantSchema>;

export const SceneNodeSchema = z.discriminatedUnion("nodeKind", [
  z.object({
    id: z.string().min(2),
    nodeKind: z.literal("VIDEO_STAGE"),
    title: z.string(),
    videoSrc: z.string().nullable(),
    posterSrc: z.string(),
    captionsVttSrc: z.string().nullable(),
    fallbackNarrativeText: z.string(),
    exposeCompetencyId: PermanentIdSchema.optional(),
    nextNodeId: z.string().nullable(),
  }),
  z.object({
    id: z.string().min(2),
    nodeKind: z.literal("CHALLENGE_STAGE"),
    challengeId: PermanentIdSchema,
    competencyId: PermanentIdSchema,
    variantPoolIds: z.array(PermanentIdSchema).min(1),
    nextNodeId: z.string().nullable(),
  }),
  z.object({
    id: z.string().min(2),
    nodeKind: z.literal("CLOSURE_STAGE"),
    title: z.string(),
    summaryText: z.string(),
  }),
]);
export type SceneNode = z.infer<typeof SceneNodeSchema>;

export const AdventureSchema = z.object({
  id: PermanentIdSchema,
  contentVersion: SemVerSchema,
  title: z.string().min(3),
  protagonistCharacterId: PermanentIdSchema,
  regionId: PermanentIdSchema,
  designAgeBandHint: z.string().default("8-10"),
  entryNodeId: z.string().min(2),
  closureNodeId: z.string().min(2),
  nodes: z.array(SceneNodeSchema).min(2),
});
export type Adventure = z.infer<typeof AdventureSchema>;
