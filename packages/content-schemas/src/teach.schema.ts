import { z } from "zod";

/** Rasgos de una pieza del reto «Enseñar a la máquina». El dibujo de cada valor lo pone la pantalla. */
export const TEACH_FEATURES = ["shape", "color", "hole", "size", "mark"] as const;
export const TeachFeatureSchema = z.enum(TEACH_FEATURES);
export type TeachFeature = z.infer<typeof TeachFeatureSchema>;

const Two = z.union([z.literal(0), z.literal(1)]), Three = z.union([z.literal(0), z.literal(1), z.literal(2)]);
export const TeachPieceSchema = z.strictObject({ shape: Three, color: Three, hole: Two, size: Two, mark: Two });
export type TeachPiece = z.infer<typeof TeachPieceSchema>;

export const TeachTraySchema = z.enum(["LEFT", "RIGHT"]);
export type TeachTray = z.infer<typeof TeachTraySchema>;
/** `UNSURE`: con lo visto no se puede saber. */
export const TeachPlaceSchema = z.enum(["LEFT", "RIGHT", "UNSURE"]);
export type TeachPlace = z.infer<typeof TeachPlaceSchema>;

const Sorted = z.strictObject({ piece: TeachPieceSchema, tray: TeachTraySchema });
const Features = z.array(TeachFeatureSchema).min(2).max(5).refine((fs) => new Set(fs).size === fs.length, "Rasgos repetidos.");
const base = {
  /** Lo que el taller necesita: el valor 0 va a la izquierda y el 1 a la derecha. */
  target: TeachFeatureSchema,
  /** Rasgos que cambian en este caso, por el orden en que la máquina se fija en ellos. */
  features: Features,
  /** Piezas de la caja. */
  pieces: z.array(TeachPieceSchema).min(3).max(8),
};
export const TeachCaseSchema = z.discriminatedUnion("mode", [
  /** Elegir `slots` ejemplos que solo dejen una idea. */
  z.strictObject({ mode: z.literal("TEACH"), ...base, slots: z.union([z.literal(2), z.literal(3)]) }),
  /** `trays[i]` es la bandeja donde está ya `pieces[i]`. Una está mal. */
  z.strictObject({ mode: z.literal("SPOT"), ...base, trays: z.array(TeachTraySchema) }),
  /** Decir dónde pondrá la máquina cada pieza, con los ejemplos que tuvo y lo que ya ha colocado delante. */
  z.strictObject({ mode: z.literal("PREDICT"), ...base, examples: z.array(Sorted).min(2).max(4), shown: z.array(Sorted).max(2), unsure: z.boolean() }),
]);
export type TeachCase = z.infer<typeof TeachCaseSchema>;
