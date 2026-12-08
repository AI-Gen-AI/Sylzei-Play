import { z } from "zod";
import {
  AssistanceLevelSchema,
  CompetencyStageSchema,
  FormTierSchema,
  PermanentIdSchema,
  SemVerSchema,
} from "./ids.js";

export const MasteryPolicySchema = z.object({
  id: PermanentIdSchema,
  policyVersion: SemVerSchema,
  autoRescueAfterFailedSubmissions: z.number().int().min(2).max(6).default(3),
  maxExtraChecksPerSession: z.number().int().min(1).max(4).default(2),
  comprehension: z.object({
    minValidChecks: z.number().int().min(1),
    allowedAssistance: z.array(AssistanceLevelSchema).min(1),
  }),
  application: z.object({
    minDistinctSemanticGroups: z.number().int().min(2),
    allowedAssistance: z.array(z.literal("A0")).min(1),
  }),
  consolidation: z.object({
    requireTrueTransferA0: z.boolean(),
    requireRetentionCheckA0: z.boolean().default(false),
  }),
});
export type MasteryPolicy = z.infer<typeof MasteryPolicySchema>;

export const EvolutionPolicySchema = z.object({
  id: PermanentIdSchema,
  policyVersion: SemVerSchema,
  characterId: PermanentIdSchema,
  fromFormTier: FormTierSchema,
  toFormTier: FormTierSchema,
  requiredCompetencies: z.array(
    z.object({
      competencyId: PermanentIdSchema,
      minStage: CompetencyStageSchema,
      requireTransferVerified: z.boolean(),
    })
  ).min(1),
  characterBondRequirement: z.object({
    minDirectAutonomousEvidencesWithCharacter: z.number().int().min(1),
    requiredSignatureCompetencyIds: z.array(PermanentIdSchema).default([]),
  }),
  grantedCapabilityIds: z.array(PermanentIdSchema).default([]),
});
export type EvolutionPolicy = z.infer<typeof EvolutionPolicySchema>;
