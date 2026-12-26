import { z } from "zod";

/** Una piedra suena con 1 a 6 ramas. */
export const StoneSchema = z.number().int().min(1).max(6);
export type Stone = z.infer<typeof StoneSchema>;

/** Regla escondida de una canción. Los parámetros bastan para reconstruirla entera. */
export const SongRuleSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("REPEAT"), group: z.array(StoneSchema).min(2).max(4) }),
  z.object({ kind: z.literal("STEP"), start: StoneSchema, step: z.number().int().min(-2).max(2) }),
  z.object({ kind: z.literal("COUNT_UP"), start: StoneSchema }),
  z.object({ kind: z.literal("MIRROR"), half: z.array(StoneSchema).min(3).max(6) }),
  z.object({ kind: z.literal("REFRAIN") }),
  z.object({
    kind: z.literal("INTERLEAVE"),
    a: StoneSchema, stepA: z.number().int().min(-2).max(2),
    b: StoneSchema, stepB: z.number().int().min(-2).max(2),
  }),
  z.object({ kind: z.literal("ROTATE"), group: z.array(StoneSchema).length(3) }),
  z.object({ kind: z.literal("SELF_COUNT") }),
  z.object({ kind: z.literal("SUM_WRAP"), a: StoneSchema, b: StoneSchema }),
  z.object({ kind: z.literal("GROWING_JUMP"), start: StoneSchema, jump: z.number().int().min(1).max(3) }),
]);
export type SongRule = z.infer<typeof SongRuleSchema>;

export const SongSchema = z.object({
  id: z.string().min(3),
  level: z.number().int().min(1).max(10),
  length: z.number().int().min(6).max(12),
  /** Piedras que ya suenan; el resto las pone quien juega. */
  visible: z.number().int().min(3).max(11),
  rule: SongRuleSchema,
}).refine((s) => s.visible < s.length, "Debe faltar al menos una piedra.");
export type Song = z.infer<typeof SongSchema>;

/**
 * HEARD suena desde el principio. COVERED está tapada y se puede destapar. MISSING la pone quien juega.
 * BROKEN no suena ni se destapa.
 */
export const IdeaSpotSchema = z.enum(["HEARD", "COVERED", "MISSING", "BROKEN"]);
export type IdeaSpot = z.infer<typeof IdeaSpotSchema>;

/** Niveles 11 a 30: las ideas están a la vista, en tarjetas, y se comparan entre ellas. */
export const SongIdeasSchema = z.strictObject({
  level: z.number().int().min(11).max(30),
  cards: z.array(SongRuleSchema).min(2).max(3),
  /** Tarjeta de la canción que suena de verdad. */
  truth: z.number().int().min(0).max(2),
  /** Una por piedra de la canción. */
  spots: z.array(IdeaSpotSchema).min(6).max(12),
  /** Al saber cuál es, hay que poner las piedras tapadas que queden. */
  finish: z.boolean(),
  /** Se ofrece «no se puede saber». */
  unknowable: z.boolean(),
});
export type SongIdeas = z.infer<typeof SongIdeasSchema>;
