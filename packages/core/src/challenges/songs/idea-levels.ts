import type { IdeaSpot, SongIdeas, SongRule, Stone } from "@sylzei/content-schemas";
import { playRule, seededRandom } from "../../songs/song-engine.js";
import { bestStones, cardsLeft } from "./idea-engine.js";

interface Common {
  readonly cards: 2 | 3;
  readonly lengths: readonly number[];
  /** Piedras del principio que comparten todas las tarjetas, como mínimo. */
  readonly shared: 2 | 3 | 4;
  /** Solo canciones que se siguen de oído, sin contar ni sumar. */
  readonly plain?: boolean;
  readonly fits?: (songs: readonly Pooled[]) => boolean;
}
interface Discard extends Common {
  readonly missing: number;
  readonly heardFits?: (heard: number, against: readonly number[]) => boolean;
}
interface Refute extends Common {
  /** Cuántas tapadas dan una, dos o tres respuestas distintas. Se elige una de las mezclas. */
  readonly covered: readonly (readonly [same: number, two: number, three: number])[];
  readonly broken: readonly number[];
  readonly finish?: boolean;
  readonly unknowable?: boolean;
  readonly firstIsUseless?: boolean;
  /** Pueden hacer falta dos: depende de cuál sea la buena, para que nada la delate. */
  readonly twice?: boolean;
}
interface Pooled { readonly rule: SongRule; readonly notes: readonly Stone[]; readonly type: string }

const splitAt = (a: readonly Stone[], b: readonly Stone[]) => a.findIndex((n, i) => n !== b[i]);
const agree = (a: readonly Stone[], b: readonly Stone[]) => a.filter((n, i) => n === b[i]).length;
const uses = (kind: SongRule["kind"]) => (songs: readonly Pooled[]) => songs.some((s) => s.rule.kind === kind);
const two = { cards: 2, lengths: [8, 9, 10] } as const, three = { cards: 3, lengths: [8, 9, 10] } as const;

/** Niveles 11 a 20 y 21 a 30 de «Canciones de piedras» (docs/specs/v0.7/niveles.md). */
const DISCARD: readonly Discard[] = [
  { ...two, plain: true, shared: 2, missing: 2, fits: ([a, b]) => splitAt(a!.notes, b!.notes) === 2 },
  { ...two, plain: true, shared: 4, missing: 2 },
  { ...two, shared: 3, missing: 2, fits: ([a, b]) => a!.rule.kind === "REPEAT" && b!.rule.kind === "REPEAT" && a!.type !== b!.type },
  { ...three, plain: true, shared: 2, missing: 2 },
  { ...two, shared: 3, missing: 3, fits: ([a, b]) => agree(a!.notes, b!.notes) * 2 > a!.notes.length },
  { ...two, shared: 3, missing: 3, fits: uses("GROWING_JUMP") },
  { ...two, shared: 3, missing: 3, fits: uses("INTERLEAVE") },
  { ...three, shared: 4, missing: 3 },
  { ...three, shared: 2, missing: 3, heardFits: (heard, against) => Math.max(...against) === heard - 1 && Math.min(...against) < heard - 1 },
  { ...three, lengths: [9, 10], shared: 3, missing: 4 },
];
const REFUTE: readonly Refute[] = [
  { ...two, plain: true, lengths: [8], shared: 3, covered: [[1, 4, 0], [0, 5, 0]], broken: [0] },
  { ...two, plain: true, lengths: [7, 8, 9, 10], shared: 3, covered: [[2, 2, 0], [3, 3, 0]], broken: [0] },
  { ...two, shared: 3, covered: [[3, 1, 0]], broken: [1, 2, 3] },
  { ...two, shared: 3, covered: [[4, 1, 0]], broken: [0, 1, 2], firstIsUseless: true },
  { ...three, shared: 3, covered: [[3, 1, 1], [2, 1, 1]], broken: [0, 1, 2, 3] },
  { ...three, shared: 3, covered: [[3, 2, 0], [2, 3, 0]], broken: [0, 1, 2, 3], twice: true },
  { ...two, shared: 3, covered: [[3, 1, 0], [3, 1, 0], [2, 2, 0]], broken: [0, 1, 2, 3], finish: true },
  { ...two, shared: 3, covered: [[4, 0, 0], [3, 1, 0], [3, 1, 0], [3, 1, 0]], broken: [1, 2, 3], unknowable: true },
  { ...three, shared: 3, covered: [[4, 0, 1], [3, 0, 1]], broken: [0, 1, 2, 3] },
  { ...three, shared: 3, covered: [[3, 2, 0], [2, 3, 0]], broken: [0, 1, 2, 3], twice: true, finish: true },
];
export const IDEA_LEVELS = DISCARD.length + REFUTE.length;

const NUMS: readonly Stone[] = [1, 2, 3, 4, 5, 6], STEPS = [-2, -1, 0, 1, 2] as const;
const groups = (n: number): Stone[][] => (n ? groups(n - 1).flatMap((g) => NUMS.map((s) => [...g, s])) : [[]]);

/** Todas las canciones que caben en una tarjeta. Las sencillas van antes: si dos suenan igual, se queda la primera. */
function* rules(length: number): Generator<SongRule> {
  for (const n of [2, 3, 4]) for (const group of groups(n)) yield { kind: "REPEAT", group };
  for (const start of NUMS) for (const step of STEPS) yield { kind: "STEP", start, step };
  for (const start of NUMS) yield { kind: "COUNT_UP", start };
  yield { kind: "REFRAIN" };
  yield { kind: "SELF_COUNT" };
  for (const group of groups(3)) if (new Set(group).size === 3) yield { kind: "ROTATE", group };
  for (const start of NUMS) for (const jump of [1, 2, 3]) yield { kind: "GROWING_JUMP", start, jump };
  for (const a of NUMS) for (const b of NUMS) yield { kind: "SUM_WRAP", a, b };
  for (const a of NUMS) for (const b of NUMS) for (const stepA of STEPS) for (const stepB of STEPS) yield { kind: "INTERLEAVE", a, stepA, b, stepB };
  if (length === 8) for (const half of groups(4)) if (new Set(half).size >= 3) yield { kind: "MIRROR", half };
}

const HARD: ReadonlySet<string> = new Set<SongRule["kind"]>(["SUM_WRAP", "GROWING_JUMP", "SELF_COUNT", "INTERLEAVE"]);

type Pool = ReadonlyMap<string, readonly Pooled[]>;
const byType = (songs: readonly Pooled[]): Pool => {
  const out = new Map<string, Pooled[]>();
  for (const s of songs) (out.get(s.type) ?? out.set(s.type, []).get(s.type)!).push(s);
  return out;
};
const pools = new Map<number, { all: Pool; starts: Map<string, Pool> }>();
/** Se calcula una vez por longitud: siempre da lo mismo. */
function poolOf(length: number) {
  let pool = pools.get(length);
  if (!pool) {
    const seen = new Map<string, Pooled>();
    for (const rule of rules(length)) {
      const notes = playRule(rule, length);
      if (!notes || new Set(notes).size < 2 || seen.has(notes.join(""))) continue;
      seen.set(notes.join(""), { rule, notes, type: rule.kind === "REPEAT" ? `REPEAT${rule.group.length}` : rule.kind });
    }
    const songs = [...seen.values()], starts = new Map<string, Pooled[]>();
    for (const s of songs) for (const n of [2, 3, 4]) {
      const start = s.notes.slice(0, n).join("");
      (starts.get(start) ?? starts.set(start, []).get(start)!).push(s);
    }
    pools.set(length, pool = { all: byType(songs), starts: new Map([...starts].map(([k, v]) => [k, byType(v)])) });
  }
  return pool;
}

/** Se acaba sabiendo sea cual sea la buena, y con alguna de ellas no basta una piedra. */
function mayNeedTwo(c: SongIdeas): boolean {
  const after = c.cards.map((_, truth) => ({ ...c, truth })).map((t) => bestStones(t, []).map((i) => ({ left: cardsLeft(t, [i]).length, more: bestStones(t, [i]).length })));
  return after.every((ways) => ways.every((w) => w.left === 1 || w.more > 0)) && after.some((ways) => ways.every((w) => w.left === 2));
}

/** Un caso del nivel 11 + `index`. Siempre el mismo para la misma semilla. */
export function generateIdeas(seed: number, index: number): SongIdeas {
  const level = index + 11, recipe: Discard | Refute = index < DISCARD.length ? DISCARD[index]! : REFUTE[index - DISCARD.length]!;
  const random = seededRandom((seed ^ Math.imul(level, 0x9e3779b1)) >>> 0);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(random() * xs.length)]!;
  const some = <T>(xs: readonly T[], n: number) => {
    const from = xs.slice(), out: T[] = [];
    while (out.length < n) out.push(from.splice(Math.floor(random() * from.length), 1)[0]!);
    return out;
  };
  // Primero el tipo y luego la canción: si no, casi todas serían grupos de cuatro que se repiten.
  const song = (pool: Pool) => pick(pool.get(pick([...pool.keys()].filter((type) => !recipe.plain || !HARD.has(type))))!);
  // Se decide antes de buscar: así las piedras rotas no delatan cuándo «no se puede saber».
  const fixed = "covered" in recipe && recipe.unknowable ? { mix: pick(recipe.covered), broken: pick(recipe.broken) } : null;
  // Las canciones se separan más por el centro y el final. Se sortea antes qué tapadas sirven:
  // así ninguna acierta más por el sitio que ocupa.
  const places = "covered" in recipe && !recipe.plain && !recipe.firstIsUseless ? some([0, 1, 2, 3, 4], 5) : null;
  const truth = Math.floor(random() * recipe.cards);

  for (let attempt = 0; attempt < 200_000; attempt++) {
    const length = pick(recipe.lengths), pool = poolOf(length), first = song(pool.all);
    const start = pool.starts.get(first.notes.slice(0, recipe.shared).join(""))!;
    const songs = [first];
    while (songs.length < recipe.cards) songs.push(song(start));
    if (new Set(songs).size < songs.length || recipe.fits?.(songs) === false) continue;
    const cards = some(songs, songs.length), real = cards[truth]!.notes;
    const base = { level, cards: cards.map((s) => s.rule), truth, finish: false, unknowable: false };

    if ("missing" in recipe) {
      const heard = length - recipe.missing, against = cards.filter((_, i) => i !== truth).map((s) => splitAt(s.notes, real));
      // Si lo que falta fuera igual en dos tarjetas, se terminaría sin haber descartado.
      if (cards.some((s, i) => i !== truth && s.notes.slice(heard).join() === real.slice(heard).join())) continue;
      if (Math.max(...against) >= heard || recipe.heardFits?.(heard, against) === false) continue;
      return { ...base, spots: real.map((_, i) => (i < heard ? "HEARD" : "MISSING")) };
    }

    const voices = real.map((_, i) => new Set(cards.map((s) => s.notes[i])).size);
    const giving = (n: number) => voices.flatMap((v, i) => (v === n && i > 0 ? [i] : []));
    const { mix, broken } = fixed ?? { mix: pick(recipe.covered), broken: pick(recipe.broken) };
    if (mix.some((n, i) => giving(i + 1).length < n)) continue;
    const alike = voices.filter((v) => v === 1).length;
    if (voices.length - alike - (mix[1]! + mix[2]!) !== broken || alike - mix[0]! < 3) continue;
    const drawn = () => mix.flatMap((n, i) => some(giving(i + 1), n)).sort((x, y) => x - y);
    const fair = (xs: readonly number[]) => !places || places.filter((p) => p < xs.length).slice(0, mix[1]! + mix[2]!).every((p) => voices[xs[p]!]! > 1);
    // Encontrar canciones cuesta más que repartir las tapadas: con las mismas se prueba varias veces.
    let covered = drawn();
    for (let i = 0; i < 20 && !fair(covered); i++) covered = drawn();
    if (!fair(covered) || (recipe.firstIsUseless && voices[covered[0]!]! > 1)) continue;
    const spots = voices.map((v, i): IdeaSpot => (covered.includes(i) ? "COVERED" : v === 1 ? "HEARD" : "BROKEN"));
    const c: SongIdeas = { ...base, spots, finish: !!recipe.finish, unknowable: !!recipe.unknowable };
    if (recipe.twice && !mayNeedTwo(c)) continue;
    return c;
  }
  throw new RangeError(`idea.no-case level=${level}`);
}
