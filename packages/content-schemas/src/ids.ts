import { z } from "zod";

const VERSION_TOKEN_REGEX = /(?:^|[._-])v\d+(?:[._-]|$)/i;

export const PermanentIdSchema = z
  .string()
  .min(4)
  .regex(
    /^[a-z]+(?:\.[a-z0-9_]+)+$/,
    "El identificador permanente debe usar segmentos en minúscula separados por punto."
  )
  .refine(
    (val) => !VERSION_TOKEN_REGEX.test(val),
    "INV-01: Los identificadores permanentes no pueden incluir sufijos ni tokens de versión (.v1, _v2)."
  );

export const SemVerSchema = z
  .string()
  .regex(/^\d+\.\d+\.\d+$/, "Debe seguir formato SemVer X.Y.Z");

export const SlotIdSchema = z.enum(["slot_1", "slot_2", "slot_3"]);
export type SlotId = z.infer<typeof SlotIdSchema>;

export const AssistanceLevelSchema = z.enum(["A0", "A1", "A2"]);
export type AssistanceLevel = z.infer<typeof AssistanceLevelSchema>;

export const FormTierSchema = z.number().int().min(1).max(5);
export type FormTier = z.infer<typeof FormTierSchema>;

export const ActivationStateSchema = z.enum([
  "REPOSO",
  "CURIOSIDAD",
  "RAZONAMIENTO",
  "DESCUBRIMIENTO",
  "INTEGRACION",
]);
export type ActivationState = z.infer<typeof ActivationStateSchema>;

export const CompetencyStageSchema = z.enum([
  "NONE",
  "COMPREHENDED",
  "APPLIED",
  "CONSOLIDATED",
]);
export type CompetencyStage = z.infer<typeof CompetencyStageSchema>;
