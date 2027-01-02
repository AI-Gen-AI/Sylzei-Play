import { z } from "zod";
import { PermanentIdSchema, SemVerSchema } from "./ids.js";
import { HeroSchema, LineSchema, linesIn, speakersFor } from "./story.schema.js";

/** Rasgos de una pieza. Cada uno tiene dos valores: el 0 y el 1 los pone la pantalla (redonda o cuadrada, azul o ámbar…). */
export const FEATURES = ["shape", "color", "mark", "size"] as const;
export const FeatureSchema = z.enum(FEATURES);
export type Feature = z.infer<typeof FeatureSchema>;
export type Piece = Readonly<Record<Feature, 0 | 1>>;

export const SorterLevelSchema = z.union([z.literal(1), z.literal(2), z.literal(3)]);
export type SorterLevel = z.infer<typeof SorterLevelSchema>;
/** Piezas para probar, piezas que caben al enseñar y fallos que las cambian. */
export const SORTER_TESTS = 6, SORTER_SLOTS = 2, SORTER_MISSES = 3;

export const SorterPhaseSchema = z.enum([
  "MEET",
  /** Pasan los cuatro ejemplos, y la habilidad descarta un rasgo. */
  "WATCH", "SCAN",
  /** Probar piezas y decir en qué se fija. */
  "TEST",
  /** Un ejemplo hecho, solo en la primera máquina; y enseñarle con dos piezas. */
  "SHOW", "TEACH",
  /** Solo la primera vez. */
  "EXPLAIN", "AGAIN",
]);
export type SorterPhase = z.infer<typeof SorterPhaseSchema>;

const Lines = z.array(LineSchema).min(1).max(5);
const PerFeature = z.strictObject({ shape: LineSchema, color: LineSchema, mark: LineSchema, size: LineSchema });
const Button = z.string().min(2).max(24);
export const SorterScriptSchema = z.strictObject({
  id: PermanentIdSchema,
  contentVersion: SemVerSchema,
  title: z.string().min(3),
  /** Sitio del mapa. La habilidad del héroe tiene que abrirlo. */
  place: z.string().min(2),
  /** Lo que se dice al entrar en cada momento, también al volver. En `TEST` se dice cuántas ideas quedan, y en `TEACH` va delante `say.needed`. */
  scenes: z.strictObject({ MEET: Lines, WATCH: Lines, SCAN: Lines, SHOW: z.tuple([LineSchema, LineSchema]), TEACH: Lines, EXPLAIN: Lines, AGAIN: Lines }),
  buttons: z.strictObject({ MEET: z.tuple([Button, Button]), AGAIN: z.tuple([Button, Button]), hint: Button, check: Button }),
  /** Texto de las tarjetas de ideas y de los dos valores de cada rasgo. */
  ideas: z.record(FeatureSchema, z.strictObject({ name: z.string().min(2).max(16), values: z.tuple([z.string(), z.string()]) })),
  say: z.strictObject({
    ruledOut: Lines, twoIdeas: LineSchema, threeIdeas: LineSchema, dull: LineSchema, splits: LineSchema, decided: LineSchema, notYet: LineSchema, contradicted: LineSchema, testHint: LineSchema,
    found: PerFeature, needed: PerFeature,
    oneTray: LineSchema, learnedWrong: LineSchema, teachHints: z.tuple([LineSchema, LineSchema]), swapped: LineSchema, taught: LineSchema, explained: LineSchema,
  }),
  why: z.strictObject({ options: z.array(z.strictObject({ text: z.string().min(2).max(60), reply: LineSchema.optional() })).min(2).max(3), answer: z.number().int().min(0) }),
}).superRefine((s, ctx) => {
  const bad = (message: string) => ctx.addIssue({ code: "custom", message });
  for (const hero of HeroSchema.options) if (speakersFor(linesIn(s), hero).length > 2) bad(`Hablan más de dos personajes con ${hero}.`);
  if (!s.why.options[s.why.answer]) bad("Falta la razón correcta entre las opciones.");
  s.why.options.forEach((o, i) => { if ((i === s.why.answer) === !!o.reply) bad("Cada razón equivocada necesita su respuesta, y la buena no."); });
});
export type SorterScript = z.infer<typeof SorterScriptSchema>;

const Count = z.number().int().nonnegative().safe();
/** Punto guardado. La máquina entera sale de `seed`, `dealt`, `level` y `swapped`: cerrar y volver no la cambia. */
export const SorterStateSchema = z.strictObject({
  sorterId: PermanentIdSchema,
  hero: HeroSchema,
  phase: SorterPhaseSchema,
  seed: Count,
  /** Máquinas vistas hasta ahora. */
  dealt: Count,
  level: SorterLevelSchema,
  /** Veces que se han cambiado las piezas de enseñar de esta máquina. */
  swapped: Count,
  /** Posiciones de las piezas probadas, en orden. */
  tested: z.array(Count).max(SORTER_TESTS),
  /** Posiciones de las piezas puestas para enseñar. */
  placed: z.array(Count).max(SORTER_SLOTS),
  misses: z.number().int().min(0).max(SORTER_MISSES - 1),
  /** Pistas pedidas en el paso que toca. */
  hints: z.number().int().min(0).max(2),
  /** Ya ha tenido ayuda en este paso, pedida o no. */
  helped: z.boolean(),
  explained: z.boolean(),
});
export type SorterState = z.infer<typeof SorterStateSchema>;
