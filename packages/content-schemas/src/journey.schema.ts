import { z } from "zod";
import { AssistanceLevelSchema, FormTierSchema, PermanentIdSchema, SemVerSchema, SlotIdSchema } from "./ids.js";

/**
 * Syl = conocimiento, Zei = creatividad, Syn = vínculo entre quien juega y su Sylzei.
 * Los tres suman para evolucionar; Syn nunca es obligatorio.
 */
export const SparksSchema = z.object({
  syl: z.number().int().nonnegative(),
  zei: z.number().int().nonnegative(),
  syn: z.number().int().nonnegative(),
});
export type Sparks = z.infer<typeof SparksSchema>;

export const JourneyKindSchema = z.enum([
  "DISCOVER", "RECOGNIZE", "BUILD", "REPAIR", "JOINT_MISSION", "SONG", "TEACH", "BRING_HOME", "GREAT_TRIAL",
]);
export type JourneyKind = z.infer<typeof JourneyKindSchema>;

export const JourneyEventSchema = z.object({
  eventId: z.string().min(6),
  slotId: SlotIdSchema,
  /** El héroe que lo vivió. Lo aprendido no se reparte entre héroes. */
  characterId: PermanentIdSchema,
  kind: JourneyKindSchema,
  /** Lo que se puntúa una sola vez: la misma clave repetida no paga dos veces. */
  meritKey: PermanentIdSchema,
  assistance: AssistanceLevelSchema,
  /** Solo en canciones. */
  level: z.number().int().min(1).max(10).optional(),
  /** Solo en la gran prueba: forma a la que da paso. */
  toFormTier: FormTierSchema.optional(),
  timestampIso: z.string().datetime({ offset: true }),
  /** Día del calendario local (AAAA-MM-DD); permite saber si se repitió otro día. */
  localDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
}).superRefine((e, ctx) => {
  if ((e.kind === "SONG") !== (e.level !== undefined))
    ctx.addIssue({ code: "custom", path: ["level"], message: "El nivel es propio de las canciones." });
  if ((e.kind === "GREAT_TRIAL") !== (e.toFormTier !== undefined))
    ctx.addIssue({ code: "custom", path: ["toFormTier"], message: "La gran prueba debe indicar la forma." });
});
export type JourneyEvent = z.infer<typeof JourneyEventSchema>;

export const JourneyPolicySchema = z.object({
  id: PermanentIdSchema,
  policyVersion: SemVerSchema,
  status: z.enum(["PROVISIONAL", "TESTED_WITH_CHILDREN"]),
  award: z.record(JourneyKindSchema.exclude(["SONG", "GREAT_TRIAL"]), SparksSchema),
  song: z.object({ syl: z.number().int().positive(), sylHard: z.number().int().positive(), hardFrom: z.number().int(), zeiBase: z.number().int(), zeiPerLevel: z.number().int() }),
  /** Parte del premio según la ayuda. Nunca es cero: ayudarse no se castiga. */
  share: z.object({ A0: z.literal(1), A1: z.number().gt(0).lt(1), A2: z.number().gt(0).lt(1) }),
  forms: z.array(z.object({
    toFormTier: FormTierSchema,
    minSyl: z.number().int().nonnegative(),
    minZei: z.number().int().nonnegative(),
    minTotal: z.number().int().positive(),
  })).refine((fs) => fs.every((f, i) => f.toFormTier === i + 2), "Las formas van en orden, desde la II."),
});
export type JourneyPolicy = z.infer<typeof JourneyPolicySchema>;

/** Nombres aprobados por Presidencia el 24/12/2026. */
export const FORM_NAMES = {
  "char.max": ["Explorador", "Aprendiz", "Erudito", "Maestro", "Axiom"],
  "char.nova": ["Exploradora", "Aprendiz", "Descubridora", "Guía", "Aurora"],
} as const;
