import { z } from "zod";
import { PermanentIdSchema, SemVerSchema } from "./ids.js";
import { JourneyKindSchema } from "./journey.schema.js";
import { StoneSchema } from "./song.schema.js";

export const HeroSchema = z.enum(["max", "nova"]);
export type Hero = z.infer<typeof HeroSchema>;

/** `hero` es quien eligió el niño y `buddy` el otro; el resto son papeles fijos. */
export const SpeakerSchema = z.enum(["hero", "buddy", "max", "nova", "pixel", "static", "nulls"]);
export type Speaker = z.infer<typeof SpeakerSchema>;

const VoiceIdSchema = z.string().regex(/^(max_m|nova_n|pixel_p|static_l|nulls_n)\d{3}$/);
export const words = (text: string): number => text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;

export const LineSchema = z.object({
  who: SpeakerSchema,
  /** Lo que se lee. Máximo 16 palabras: debe caber en un globo y en una respiración. */
  text: z.string().min(1).refine((t) => words(t) <= 16, "La frase es demasiado larga para un globo."),
  voice: z.union([VoiceIdSchema, z.object({ max: VoiceIdSchema, nova: VoiceIdSchema })]),
  /** Solo se dice si se juega con ese héroe. */
  onlyFor: HeroSchema.optional(),
  /** Solo se dice si la piedra destapada tiene estas ramas. */
  onNote: StoneSchema.optional(),
  /** Canción que se enseña sobre las piedras mientras habla. */
  show: z.array(StoneSchema).min(4).max(12).optional(),
}).superRefine((l, ctx) => {
  const swaps = l.who === "hero" || l.who === "buddy";
  if (swaps && typeof l.voice === "string" && !l.onlyFor)
    ctx.addIssue({ code: "custom", path: ["voice"], message: "Quien juega puede ser Max o Nova: hacen falta las dos voces." });
  if (!swaps && typeof l.voice !== "string")
    ctx.addIssue({ code: "custom", path: ["voice"], message: "Un papel fijo tiene una sola voz." });
});
export type Line = z.infer<typeof LineSchema>;

export const AwardSchema = z.object({ kind: JourneyKindSchema.exclude(["SONG", "GREAT_TRIAL"]), meritKey: PermanentIdSchema });
export type Award = z.infer<typeof AwardSchema>;

/** Personajes que hablan de verdad en unas líneas, según el héroe elegido. */
export function speakersFor(lines: readonly Line[], hero: Hero): string[] {
  const cast: Partial<Record<Speaker, string>> = { hero, buddy: hero === "max" ? "nova" : "max" };
  return [...new Set(lines.filter((l) => !l.onlyFor || l.onlyFor === hero).map((l) => cast[l.who] ?? l.who))];
}
/** Todas las frases que hay dentro de algo, estén donde estén. */
export function linesIn(node: unknown): Line[] {
  if (!node || typeof node !== "object") return [];
  if ("who" in node && "voice" in node) return [node as Line];
  return Object.values(node).flatMap(linesIn);
}

const BeatId = z.string().regex(/^[a-z][a-z0-9-]*$/);
const Point = z.tuple([z.number().min(0).max(100), z.number().min(0).max(100)]);
const Notes = z.array(StoneSchema).min(4).max(12);

export const SpotSchema = z.object({
  id: BeatId,
  label: z.string().min(2).max(32),
  at: Point,
  /** Dónde se para el héroe para mirarlo. */
  stand: Point,
  /** Lo que dice el héroe para llevar hasta aquí. */
  goal: LineSchema.optional(),
  lines: z.array(LineSchema).default([]),
  award: AwardSchema.optional(),
  /** Abre un juego aparte y vuelve al mismo punto. `TRIAL` es la puerta: lo que dice depende de los puntos (`knockDoor`). */
  activity: z.enum(["SONGS", "TRIAL"]).optional(),
  /** Si está, llegar aquí hace avanzar la historia. */
  next: BeatId.optional(),
  /** Se puede pasar de largo. */
  optional: z.boolean().default(false),
});
export type Spot = z.infer<typeof SpotSchema>;

const base = { id: BeatId, place: BeatId, opens: z.array(BeatId).default([]) };
const goal = LineSchema.optional();

/** Cada momento rechaza lo que no conoce: un premio mal puesto se perdería sin avisar. */
export const BeatSchema = z.discriminatedUnion("kind", [
  z.strictObject({ ...base, kind: z.literal("TALK"), lines: z.array(LineSchema).min(1).max(5), award: AwardSchema.optional(), next: BeatId }),
  z.strictObject({ ...base, kind: z.literal("WALK"), spots: z.array(SpotSchema).min(1).max(5) }),
  /** Un ejemplo resuelto entre los dos, antes del primer reto. Se puede saltar. */
  z.strictObject({ ...base, kind: z.literal("EXAMPLE"), song: z.object({ notes: Notes, heard: z.number().int().min(2) }), say: z.object({
      offer: LineSchema, listen: LineSchema, question: LineSchema, ideaA: LineSchema, ideaB: LineSchema,
      look: LineSchema, answer: LineSchema, miss: LineSchema, summary: LineSchema, onwards: LineSchema,
    }), next: BeatId }),
  /** Dos ideas explican lo que se ve: hay que destapar la piedra que las separa. */
  z.strictObject({
    ...base, kind: z.literal("IDEAS"), goal,
    notes: Notes, heard: z.number().int().min(2),
    ideas: z.tuple([z.object({ line: LineSchema, notes: Notes }), z.object({ line: LineSchema, notes: Notes })]),
    say: z.object({ agreeHeard: LineSchema, seen: LineSchema, predict: LineSchema, retry: z.array(LineSchema).min(1) }),
    done: z.array(LineSchema).min(1),
    award: AwardSchema, next: BeatId,
  }),
  z.strictObject({
    ...base, kind: z.literal("BUILD"), goal,
    notes: Notes, heard: z.number().int().min(2),
    firstMiss: LineSchema, hints: z.array(LineSchema).min(1).max(2),
    done: z.array(LineSchema).default([]),
    award: AwardSchema, next: BeatId,
  }),
  /**
   * Un reto de una familia jugable (`biblioteca.md`, pieza CHALLENGE ratificada el 27/12).
   * La historia dice qué se cuenta alrededor; la familia dice qué se juega y qué cuenta como llegar.
   */
  z.strictObject({
    ...base, kind: z.literal("CHALLENGE"), goal,
    familyId: z.string().regex(/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/, "Usa un identificador de familia estable."),
    caseId: z.string().regex(/^[a-z][a-z0-9]*(?:[._-][a-z0-9]+)*$/, "Usa un identificador de caso estable."),
    /** Lo que se dice al empezar; el reto en sí lo lleva la familia. */
    miss: LineSchema,
    hints: z.array(LineSchema).min(1).max(2),
    done: z.array(LineSchema).min(1).max(3),
    award: AwardSchema.optional(), next: BeatId,
  }),
  z.strictObject({
    ...base, kind: z.literal("CHOICE"), ask: LineSchema,
    options: z.array(z.object({ text: z.string().min(2).max(48), lines: z.array(LineSchema).default([]), award: AwardSchema.optional(), tempting: z.boolean().default(false), next: BeatId })).min(2).max(3),
  }),
  /** El niño le explica el porqué a su Sylzei. De aquí nace Syn. */
  z.strictObject({
    ...base, kind: z.literal("TEACH"), ask: LineSchema,
    options: z.array(z.object({ text: z.string().min(2).max(60), reply: LineSchema.optional() })).min(2).max(3),
    /** Posición de la razón correcta en `options`; la pantalla baraja el orden. */
    answer: z.number().int().min(0),
    done: z.array(LineSchema).min(1), award: AwardSchema, next: BeatId,
  }),
  z.strictObject({ ...base, kind: z.literal("END"), hook: LineSchema }),
]);
export type Beat = z.infer<typeof BeatSchema>;

export const StoryScriptSchema = z.object({
  id: PermanentIdSchema,
  contentVersion: SemVerSchema,
  title: z.string().min(3),
  bookChapter: z.number().int().positive(),
  start: BeatId,
  beats: z.array(BeatSchema).min(2),
}).superRefine((s, ctx) => {
  const bad = (id: string, message: string) => ctx.addIssue({ code: "custom", path: ["beats", id], message: `${id}: ${message}` });
  const byId = new Map(s.beats.map((b) => [b.id, b]));
  if (byId.size !== s.beats.length) bad("beats", "hay momentos con el mismo nombre");
  const exits = (b: Beat): string[] => b.kind === "END" ? [] : b.kind === "WALK" ? b.spots.flatMap((p) => p.next ?? []) :
    b.kind === "CHOICE" ? b.options.map((o) => o.next) : [b.next];

  const keys: string[] = [], reached = new Set<string>(), queue = [s.start];
  while (queue.length) {
    const id = queue.pop()!, b = byId.get(id);
    if (!b) { bad(id, "se llega aquí, pero no existe"); continue; }
    if (reached.has(id)) continue;
    reached.add(id);
    queue.push(...exits(b));
  }
  for (const b of s.beats) {
    if (!reached.has(b.id)) bad(b.id, "no hay forma de llegar");
    if ("award" in b && b.award) keys.push(b.award.meritKey);
    if (b.kind === "WALK") {
      keys.push(...b.spots.flatMap((p) => p.award?.meritKey ?? []));
      if (b.spots.filter((p) => p.next).length !== 1) bad(b.id, "debe haber un solo sitio que haga avanzar");
      if (b.spots.some((p) => p.next && p.optional)) bad(b.id, "el sitio que hace avanzar no puede ser opcional");
      if (b.spots.some((p) => !p.optional && !p.goal)) bad(b.id, "cada sitio obligatorio necesita decir adónde ir");
      if (new Set(b.spots.map((p) => p.id)).size !== b.spots.length) bad(b.id, "hay sitios con el mismo nombre");
    }
    // En un paseo cada sitio es una conversación aparte.
    for (const scene of b.kind === "WALK" ? b.spots : [b]) for (const hero of HeroSchema.options)
      if (speakersFor(linesIn(scene), hero).length > 2) bad(b.id, `hablan más de dos personajes a la vez con ${hero}`);
    if (b.kind === "CHOICE") {
      keys.push(...b.options.flatMap((o) => o.award?.meritKey ?? []));
      if (b.options.every((o) => o.tempting)) bad(b.id, "tiene que haber una opción que no sea la fácil");
    }
    if (b.kind === "TEACH") {
      if (!b.options[b.answer]) bad(b.id, "la razón correcta no está entre las opciones");
      b.options.forEach((o, i) => { if ((i === b.answer) === !!o.reply) bad(b.id, "cada razón equivocada necesita su respuesta, y la buena no"); });
    }
    if (b.kind === "IDEAS") {
      const [p, q] = b.ideas;
      if ([p, q].some((i) => i.notes.length !== b.notes.length)) bad(b.id, "las ideas no miden lo mismo que la canción");
      for (let i = 0; i < b.heard; i++) if (p.notes[i] !== b.notes[i] || q.notes[i] !== b.notes[i]) bad(b.id, "una idea contradice lo que ya se oye");
      if (![p, q].some((i) => i.notes.join() === b.notes.join())) bad(b.id, "ninguna idea es la correcta");
      if (p.notes.join() === q.notes.join()) bad(b.id, "las dos ideas dicen lo mismo");
      b.notes.forEach((n, i) => {
        if (p.notes[i] !== q.notes[i] && !b.done.some((l) => l.onNote === undefined || l.onNote === n)) bad(b.id, `nadie comenta la piedra ${i + 1}`);
      });
    }
    const song = b.kind === "EXAMPLE" ? b.song : "heard" in b ? b : null;
    if (song && song.heard >= song.notes.length) bad(b.id, "no falta ninguna piedra");
  }
  if (new Set(keys).size !== keys.length) bad("premios", "dos momentos pagan el mismo mérito");
  // Desde cualquier momento se debe poder terminar.
  const ends = new Set(s.beats.filter((b) => b.kind === "END").map((b) => b.id));
  for (let grew = true; grew;) { grew = false; for (const b of s.beats) if (!ends.has(b.id) && exits(b).some((e) => ends.has(e))) { ends.add(b.id); grew = true; } }
  for (const b of s.beats) if (!ends.has(b.id)) bad(b.id, "desde aquí no se puede terminar");
});
export type StoryScript = z.infer<typeof StoryScriptSchema>;

/** Punto guardado. Es todo lo que hace falta para seguir donde se dejó. */
export const StoryStateSchema = z.object({
  scriptId: PermanentIdSchema,
  contentVersion: SemVerSchema,
  hero: HeroSchema,
  beatId: BeatId,
  /** Sitios ya mirados en este paseo. */
  visited: z.array(BeatId),
  board: z.object({
    placed: z.array(StoneSchema.nullable()),
    /** Piedras destapadas en el reto de las dos ideas. */
    revealed: z.array(z.number().int().min(0)),
    misses: z.number().int().nonnegative(),
    hints: z.number().int().nonnegative(),
  }).nullable(),
  opened: z.array(BeatId),
  finished: z.boolean(),
});
export type StoryState = z.infer<typeof StoryStateSchema>;
