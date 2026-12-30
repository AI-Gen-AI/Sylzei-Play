import { JourneyEventSchema, type AssistanceLevel, type Hero, type JourneyEvent, type SlotId } from "@sylzei/content-schemas";
import type { LocalLevelProgress, SylzeiPlayDatabase } from "./db.js";

/** Ten levels to a stretch; the tenth of each stretch is its special. */
export const LEVELS_PER_STRETCH = 10;
/** The ladder is built up to a hundred levels per family. */
export const LEVELS_PER_FAMILY = 100;

/** How one level of one family stands for one hero. Repeating a level never takes anything away. */
export type LevelRow = LocalLevelProgress;

export interface LevelProgress {
  readonly rows: readonly LevelRow[];
  /** Stretches the child may play: the first, and each one whose previous special is passed. */
  readonly openStretches: number;
}

const HELP_ORDER: Record<AssistanceLevel, number> = { A0: 0, A1: 1, A2: 2 };

export const stretchOf = (level: number) => Math.ceil(level / LEVELS_PER_STRETCH);
export const isSpecial = (level: number) => level % LEVELS_PER_STRETCH === 0;

/** The least help wins: passing again with more help never lowers what was already done. */
export function bestAssistance(a: AssistanceLevel, b: AssistanceLevel): AssistanceLevel {
  return HELP_ORDER[a] <= HELP_ORDER[b] ? a : b;
}

/**
 * A special opens the stretch that follows it, even with levels missing in between; nothing else opens one.
 * The first stretch is always open, so a child never meets a locked ladder.
 */
export function openStretchesOf(rows: readonly LevelRow[], total = LEVELS_PER_FAMILY): number {
  const passed = new Set(rows.filter(row => row.done).map(row => row.level));
  let open = 1;
  while (open < Math.ceil(total / LEVELS_PER_STRETCH) && passed.has(open * LEVELS_PER_STRETCH)) open += 1;
  return open;
}

const progressOf = (rows: readonly LevelRow[]): LevelProgress => ({ rows: [...rows].sort((a, b) => a.level - b.level), openStretches: openStretchesOf(rows) });

export async function readLevelProgress(db: SylzeiPlayDatabase, slotId: SlotId, hero: Hero, familyId: string): Promise<LevelProgress> {
  return progressOf(await db.levelProgress.where("[slotId+hero+familyId]").equals([slotId, hero, familyId]).toArray());
}

export interface LevelResult {
  readonly slotId: SlotId;
  readonly hero: Hero;
  readonly familyId: string;
  readonly level: number;
  /** Passing is what records a level; failing only counts the try and takes nothing away. */
  readonly passed: boolean;
  readonly assistance: AssistanceLevel;
  readonly nowIso: string;
}

/** Records one try. A failed try never removes a passed level and never lowers the help it was passed with. */
export async function recordLevelResult(db: SylzeiPlayDatabase, result: LevelResult): Promise<LevelProgress> {
  if (!Number.isInteger(result.level) || result.level < 1 || result.level > LEVELS_PER_FAMILY) throw new RangeError("level-progress.level");
  await db.transaction("rw", db.levelProgress, async () => {
    const key = [result.slotId, result.hero, result.familyId, result.level] as const;
    const before = await db.levelProgress.get(key);
    // La ayuda guardada es la del intento que pasa: un fallo no la fija, y pasar de nuevo
    // con más ayuda no empeora la que ya tenía.
    const assistance = result.passed
      ? before?.done ? bestAssistance(before.assistance, result.assistance) : result.assistance
      : before?.assistance ?? result.assistance;
    const row: LevelRow = {
      slotId: result.slotId, hero: result.hero, familyId: result.familyId, level: result.level,
      done: before?.done || result.passed,
      assistance,
      attempts: (before?.attempts ?? 0) + 1,
      doneIso: before?.doneIso ?? (result.passed ? result.nowIso : undefined),
    };
    await db.levelProgress.put(row);
  });
  return readLevelProgress(db, result.slotId, result.hero, result.familyId);
}

/** Lo que paga un tramo cerrado: un mérito que se cobra una sola vez por héroe, familia y tramo. */
const idSegment = (value: string) => value.toLowerCase().replace(/[^a-z0-9_]/g, "_");
export const stretchMeritKey = (familyId: string, stretch: number) => `merit.tramo.${idSegment(familyId)}.${stretch}`;

/** Los tramos cerrados son los que tienen su especial pasado, en orden. */
export function closedStretches(rows: readonly LevelRow[]): number[] {
  const passed = new Set(rows.filter(row => row.done).map(row => row.level));
  const closed: number[] = [];
  for (let stretch = 1; stretch <= LEVELS_PER_FAMILY / LEVELS_PER_STRETCH; stretch += 1) {
    if (passed.has(stretch * LEVELS_PER_STRETCH)) closed.push(stretch);
  }
  return closed;
}

export interface StretchPayment { readonly slotId: SlotId; readonly hero: Hero; readonly familyId: string; readonly nowIso: string }

/**
 * Paga cada tramo cerrado una sola vez, como un momento de descubrimiento con su mérito propio.
 * El importe es el que ya fija la política para un descubrimiento: no se inventan cantidades aquí.
 */
export async function payClosedStretches(db: SylzeiPlayDatabase, payment: StretchPayment): Promise<JourneyEvent[]> {
  const progress = await readLevelProgress(db, payment.slotId, payment.hero, payment.familyId);
  const closed = closedStretches(progress.rows);
  if (!closed.length) return [];
  const paid = new Set((await db.journeyEvents.where("slotId").equals(payment.slotId).toArray())
    .filter(event => event.characterId === `char.${payment.hero}`)
    .map(event => event.meritKey));
  const fresh: JourneyEvent[] = [];
  for (const stretch of closed) {
    const meritKey = stretchMeritKey(payment.familyId, stretch);
    if (paid.has(meritKey)) continue;
    fresh.push(JourneyEventSchema.parse({
      eventId: `tramo.${idSegment(payment.familyId)}.${stretch}`,
      slotId: payment.slotId, characterId: `char.${payment.hero}`, kind: "DISCOVER", meritKey,
      assistance: "A0", timestampIso: payment.nowIso, localDay: payment.nowIso.slice(0, 10),
    }));
  }
  if (fresh.length) await db.journeyEvents.bulkAdd(fresh);
  return fresh;
}
