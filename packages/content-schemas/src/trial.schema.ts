import { z } from "zod";
import { FormTierSchema, PermanentIdSchema, SemVerSchema } from "./ids.js";
import { StoneSchema } from "./song.schema.js";
import { HeroSchema, LineSchema, linesIn, speakersFor } from "./story.schema.js";

/** Qué regla va primero. Las dos valen siempre; el orden es lo que hay que descubrir. */
export const TrialOrderSchema = z.enum(["MIRROR_FIRST", "REPEAT_FIRST"]);
export type TrialOrder = z.infer<typeof TrialOrderSchema>;

/** Luces en las que los dos órdenes dicen números distintos, contando desde cero. */
export const DECIDING_STONES = [3, 5, 6, 8] as const;
/** Luces de una fila, luces que se ven de entrada y fallos que la apagan. */
export const TRIAL_LENGTH = 12, TRIAL_HEARD = 3, TRIAL_MISSES = 3;

export const TrialPhaseSchema = z.enum([
  /** Delante de la puerta: empezar o dejarlo. */
  "MEET", "EXAMPLE",
  /** Primera hoja: elegir idea, destapar la luz que decide y encender el resto. */
  "DEFEND", "REVEAL", "TOGETHER",
  /** Segunda hoja, sin las ideas delante. `OFFER` es la respuesta fácil. */
  "ALONE", "OFFER",
  /** La fila se apagó. */
  "OUT",
  /** Desde aquí la forma ya está ganada y guardada. */
  "EXPLAIN", "ROOM", "EYES", "DONE",
]);
export type TrialPhase = z.infer<typeof TrialPhaseSchema>;

/** Lo que enseña la pantalla en cada paso de la sala, según las cuatro fases del Libro I. */
export const RoomCueSchema = z.enum(["ENTER", "RESONANCE", "MEMORIES", "ATTUNE", "REST", "EMERGE", "BOND"]);
const BOOK_PHASES = ["RESONANCE", "ATTUNE", "REST", "EMERGE"] as const;

const Lines = z.array(LineSchema).min(1).max(5);
export const TrialScriptSchema = z.strictObject({
  id: PermanentIdSchema,
  contentVersion: SemVerSchema,
  title: z.string().min(3),
  toFormTier: FormTierSchema,
  /** Antes de empezar: al mirarla cerrada y cuando ya canta. */
  door: z.strictObject({ first: LineSchema, closed: LineSchema, sings: LineSchema, goal: LineSchema }),
  /** Lo que se dice al entrar en cada momento, también al volver. */
  scenes: z.strictObject({
    MEET: Lines, EXAMPLE: Lines, DEFEND: Lines, REVEAL: Lines, TOGETHER: Lines, ALONE: Lines, OFFER: Lines, OUT: Lines, EXPLAIN: Lines, EYES: Lines,
  }),
  /** Textos de los botones, en el orden de `PICK`. */
  buttons: z.strictObject({
    MEET: z.tuple([z.string(), z.string()]), DEFEND: z.tuple([z.string(), z.string()]),
    OFFER: z.tuple([z.string(), z.string()]), offerNote: z.string(), check: z.string(), hint: z.string(), OUT: z.tuple([z.string(), z.string(), z.string()]),
  }),
  say: z.strictObject({
    agree: LineSchema, yours: LineSchema, mine: LineSchema, miss: LineSchema,
    hintsTogether: Lines, hintsAlone: Lines, firstLeaf: Lines, answerShown: Lines, noThanks: LineSchema, explained: LineSchema, ability: Lines,
  }),
  why: z.strictObject({ options: z.array(z.strictObject({ text: z.string().min(2).max(60), reply: LineSchema.optional() })).min(2).max(3), answer: z.number().int().min(0) }),
  room: z.array(z.strictObject({ cue: RoomCueSchema, line: LineSchema.optional(), caption: z.string().optional() })).min(4),
  opens: z.array(z.string()).min(1),
}).superRefine((s, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: "custom", message });
  const { scenes, say, why } = s;
  // Lo que se puede oír seguido, sin salir de un mismo momento.
  const together = [
    scenes.MEET, scenes.EXAMPLE, [...scenes.DEFEND, ...scenes.REVEAL, ...scenes.TOGETHER, say.agree, say.yours, say.mine, say.miss, ...say.hintsTogether, ...say.firstLeaf],
    [...scenes.ALONE, ...scenes.OFFER, ...scenes.OUT, say.miss, ...say.hintsAlone, ...say.answerShown, say.noThanks],
    [...scenes.EXPLAIN, ...linesIn(why), say.explained], linesIn(s.room), [...scenes.EYES, ...say.ability],
  ];
  for (const lines of together) for (const hero of HeroSchema.options)
    if (speakersFor(lines, hero).length > 2) bad(`Hablan más de dos personajes a la vez con ${hero}.`);
  if (!why.options[why.answer]) bad("Falta la razón correcta entre las opciones.");
  why.options.forEach((o, i) => { if ((i === why.answer) === !!o.reply) bad("Cada razón equivocada necesita su respuesta, y la buena no."); });
  const seen = [...new Set(s.room.map((r) => r.cue))].filter((c) => (BOOK_PHASES as readonly string[]).includes(c));
  if (seen.join() !== BOOK_PHASES.join()) bad("La sala debe pasar por las cuatro fases del Libro I, en orden.");
  for (const r of s.room) if (!r.line && !r.caption) bad("Cada paso de la sala necesita una frase o un texto.");
});
export type TrialScript = z.infer<typeof TrialScriptSchema>;

const Trio = z.tuple([StoneSchema, StoneSchema, StoneSchema]).refine((t) => new Set(t).size === 3, "Tres números distintos.");
const Light = z.number().int().min(0).max(TRIAL_LENGTH - 1);

/** Punto guardado de la prueba. Es todo lo que hace falta para seguir donde se dejó. */
export const TrialStateSchema = z.strictObject({
  trialId: PermanentIdSchema,
  hero: HeroSchema,
  phase: TrialPhaseSchema,
  /** De aquí salen todas las filas: cerrar y volver no cambia la que toca. */
  seed: z.number().int().nonnegative().safe(),
  /** Filas repartidas hasta ahora. */
  dealt: z.number().int().nonnegative().safe(),
  leaf: z.union([z.literal(1), z.literal(2)]),
  /** `loose` es la luz suelta de la segunda hoja. */
  row: z.strictObject({ trio: Trio, order: TrialOrderSchema, loose: Light.nullable() }).nullable(),
  board: z.strictObject({
    placed: z.array(StoneSchema.nullable()).length(TRIAL_LENGTH),
    revealed: z.array(Light),
    misses: z.number().int().min(0).max(TRIAL_MISSES),
    hints: z.number().int().min(0),
  }).nullable(),
  /** Idea que eligió quien juega. */
  defended: TrialOrderSchema.nullable(),
  /** La respuesta fácil se ofrece una vez en toda la prueba. */
  offered: z.boolean(),
  /** Se usó alguna pista en una fila que abrió una hoja. */
  helped: z.boolean(),
});
export type TrialState = z.infer<typeof TrialStateSchema>;
