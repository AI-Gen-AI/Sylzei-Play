import { z } from "zod";
import { FormTierSchema, PermanentIdSchema, SemVerSchema } from "./ids.js";

export const KnowledgeFamilySchema = z.object({
  id: PermanentIdSchema,
  name: z.string().min(2),
  displayOrder: z.number().int().min(1).max(6),
});

export const SpecialtySchema = z.object({
  id: PermanentIdSchema,
  familyId: PermanentIdSchema,
  name: z.string().min(2),
  aliases: z.array(z.string()).default([]),
  domainSummary: z.string().min(3),
  culminatingFormName: z.string().nullable().default(null),
  manifestationDomainType: z.string().min(2),
});

export const CharacterNatureSchema = z.enum([
  "STANDARD_SINGLE",
  "HYBRID",
  "MULTI_SYLZEI",
  "PRIME_SYLZEI",
  "CORRUPTED_SYLZEI",
  "NULL_ENTITY",
]);

export const PlayableScopeSchema = z.enum([
  "ACTIVE_V0",
  "PLANNED",
  "OUT_OF_INITIAL_SCOPE",
  "NON_PLAYABLE_NARRATIVE",
]);

export const FormVisualSpecSchema = z.object({
  id: PermanentIdSchema,
  characterId: PermanentIdSchema,
  formTier: FormTierSchema,
  canonicalDisplayName: z.string().min(2),
  approvedSheetCode: z.string().min(3),
  assetPath: z.string().min(1),
  morphologyNotes: z.string().min(3),
});

export const CapabilitySchema = z.object({
  id: PermanentIdSchema,
  characterId: PermanentIdSchema,
  name: z.string().min(2),
  description: z.string().min(3),
  category: z.enum(["PERCEPTUAL", "OPERATIONAL", "PROJECTION"]),
  unlockMode: z.enum(["INNATE_INITIAL", "BY_FORM_TIER", "BY_COMPETENCY"]),
  requiredFormTier: FormTierSchema.default(1),
  requiredCompetencyIds: z.array(PermanentIdSchema).default([]),
});

export const KnowledgeManifestationSchema = z.object({
  id: PermanentIdSchema,
  characterId: PermanentIdSchema,
  label: z.string().min(1),
  glyphToken: z.string().min(1),
  manifestationKind: z.enum([
    "GEOMETRIC_PATTERN",
    "ARITHMETIC_OPERATOR",
    "CIRCUIT_NODE",
    "CHROMATIC_WAVE",
    "SOUND_WAVE",
    "CONSTELLATION",
    "ETHICAL_SCALE",
  ]),
  minFormTierToCarry: FormTierSchema,
  requiredCompetencyIds: z.array(PermanentIdSchema).min(1),
});

export const SylzeiCharacterSchema = z.object({
  id: PermanentIdSchema,
  name: z.string().min(2),
  characterNature: CharacterNatureSchema,
  specialtyIds: z.array(PermanentIdSchema).min(1),
  playableScope: PlayableScopeSchema,
  baselineIdentityTraits: z.array(z.string()).min(1),
  forms: z.array(FormVisualSpecSchema).min(1),
  capabilities: z.array(CapabilitySchema).min(1),
  manifestations: z.array(KnowledgeManifestationSchema).default([]),
});

export const ActivityFamilySchema = z.enum(["F1", "F2", "F3", "F4", "F5", "F6", "F7"]);

export const CompetencySchema = z.object({
  id: PermanentIdSchema,
  definitionVersion: SemVerSchema,
  title: z.string().min(3),
  primarySpecialtyId: PermanentIdSchema,
  transversalSpecialtyIds: z.array(PermanentIdSchema).default([]),
  corePrinciple: z.string().min(5),
  allowedActivityFamilies: z.array(ActivityFamilySchema).min(1),
  masteryPolicyId: PermanentIdSchema,
});

export type KnowledgeFamily = z.infer<typeof KnowledgeFamilySchema>;
export type Specialty = z.infer<typeof SpecialtySchema>;
export type SylzeiCharacter = z.infer<typeof SylzeiCharacterSchema>;
export type Capability = z.infer<typeof CapabilitySchema>;
export type KnowledgeManifestation = z.infer<typeof KnowledgeManifestationSchema>;
export type Competency = z.infer<typeof CompetencySchema>;
