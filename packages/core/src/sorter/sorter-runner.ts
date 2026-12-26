import { FEATURES, SORTER_MISSES, SORTER_SLOTS, SORTER_TESTS, SorterStateSchema } from "@sylzei/content-schemas";
import type { AssistanceLevel, Award, Feature, FormTier, Hero, JourneyEvent, Line, Piece, SorterLevel, SorterScript, SorterState } from "@sylzei/content-schemas";
import { abilityOf } from "../journey/ability.js";
import { seededRandom } from "../songs/song-engine.js";

export type SorterInput =
  | { type: "NEXT" }
  | { type: "PICK"; option: number }
  /** Usar la habilidad del héroe en la máquina. */
  | { type: "USE" }
  | { type: "TEST"; piece: number }
  | { type: "NAME"; feature: Feature }
  /** Pone la pieza, o la quita si ya estaba. */
  | { type: "PLACE"; piece: number }
  | { type: "CHECK" }
  | { type: "HINT" };

export type Tray = "LEFT" | "RIGHT";
/** Lo que la pantalla debe contar, en orden y después de guardar. */
export type SorterEffect =
  | { type: "SAY"; line: Line }
  | { type: "RULED_OUT"; feature: Feature }
  /** La pieza `tests[piece]` cae en esa bandeja. */
  | { type: "SORTED"; piece: number; tray: Tray; splits: boolean }
  /** Pieza ya probada que desmiente la idea elegida. */
  | { type: "CONTRADICTED"; piece: number }
  | { type: "ONE_TRAY" }
  /** Vuelve a enseñar la pareja buena del ejemplo. */
  | { type: "REMIND" }
  /** Lo que ha entendido mal, y una pieza que por eso acaba en la bandeja que no es. */
  | { type: "LEARNED_WRONG"; feature: Feature; piece: Piece; tray: Tray }
  | { type: "TAUGHT"; pieces: readonly Piece[] }
  | { type: "AWARD"; award: Award; assistance: AssistanceLevel }
  | { type: "LEAVE" };
export interface SorterStep { state: SorterState; effects: SorterEffect[] }

export interface Machine {
  /** Rasgos que cambian de una pieza a otra. */
  features: readonly Feature[];
  /** En qué se fija ahora, qué necesita el taller y qué descartan ya los ejemplos. */
  hidden: Feature; target: Feature; ruledOut: Feature;
  /** Valor de cada rasgo que va a la bandeja izquierda. */
  left: Piece;
  examples: readonly Piece[];
  tests: readonly Piece[];
  lessons: readonly Piece[];
  /** El ejemplo hecho: una pareja que cambia en todo y otra que cambia en una cosa, nunca la que hace falta. */
  demo: { bad: readonly [Piece, Piece]; good: readonly [Piece, Piece] };
  /** Las que pasan al final, cuando ya ha aprendido. */
  fresh: readonly Piece[];
}

/** Bandeja a la que iría la pieza si la máquina mirase ese rasgo. */
export const trayFor = (machine: Pick<Machine, "left">, feature: Feature, piece: Piece): Tray => (piece[feature] === machine.left[feature] ? "LEFT" : "RIGHT");
const differences = (features: readonly Feature[], a: Piece, b: Piece) => features.filter((f) => a[f] !== b[f]);

/** Parejas de `lessons` que enseñan bien: iguales en todo menos en lo que necesita el taller. */
export function twinLessons({ features, target, lessons }: Pick<Machine, "features" | "target" | "lessons">): [number, number][] {
  return lessons.flatMap((a, i) => lessons.slice(i + 1).flatMap((b, k): [number, number][] => (differences(features, a, b).join() === target ? [[i, i + 1 + k]] : [])));
}

/** Reparte una máquina. Sale entera de sus cuatro números: la misma partida ve siempre la misma. */
export function dealMachine({ seed, dealt, level, swapped = 0 }: Pick<SorterState, "seed" | "dealt" | "level"> & { swapped?: number }): Machine {
  const stream = (n: number) => seededRandom(Math.imul(seed + 1, 0x9e3779b1) + Math.imul(dealt * 8 + level, 0x85ebca6b) + Math.imul(n, 0xc2b2ae35));
  const rnd = stream(0);
  const mix = <T>(xs: readonly T[], r = rnd): T[] => {
    const out = [...xs];
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j]!, out[i]!]; }
    return out;
  };
  const bit = (): 0 | 1 => (rnd() < 0.5 ? 0 : 1);
  const some: Piece = { shape: bit(), color: bit(), mark: 0, size: 0 }, left: Piece = { shape: 0, color: bit(), mark: bit(), size: bit() };
  // La bandeja izquierda es redonda y la derecha cuadrada: por eso la primera máquina pide la forma, que se ve sola.
  const mixed = mix(FEATURES), order: Feature[] = level === 1 ? mixed.filter((f) => f !== "shape") : mixed;
  if (level === 1) order.splice(1, 0, "shape");
  const roles = order.slice(0, level === 1 ? 3 : 4), [hidden, target, ruledOut] = roles as [Feature, Feature, Feature];
  const features = FEATURES.filter((f) => roles.includes(f)), alive = features.filter((f) => f !== ruledOut);
  // Todas las piezas posibles; el rasgo que no cambia en esta máquina se queda fijo.
  const all = features.reduce<Piece[]>((ps, f) => ps.flatMap((p) => [{ ...p, [f]: 0 }, { ...p, [f]: 1 }]), [some]);
  const agree = (p: Piece) => new Set(alive.map((f) => trayFor({ left }, f, p))).size === 1;
  const until = (count: number, from: readonly Piece[], r: () => number, fits: (ps: Piece[]) => boolean): Piece[] => {
    for (;;) { const ps = mix(from, r).slice(0, count); if (fits(ps)) return ps; }
  };

  // Piezas en las que las ideas vivas coinciden: dos por bandeja, con el rasgo descartado de las dos maneras.
  const examples = mix(all.filter(agree));
  const flip = (p: Piece, fs: readonly Feature[]): Piece => fs.reduce((q, f) => ({ ...q, [f]: 1 - q[f] }), p), one = examples[0]!;
  const splits = (f: Feature, ps: readonly Piece[]) => ps.some((p) => trayFor({ left }, f, p) !== trayFor({ left }, hidden, p));
  return {
    features, hidden, target, ruledOut, left, examples,
    demo: { bad: [one, flip(one, features)], good: [one, flip(one, [ruledOut])] },
    tests: until(SORTER_TESTS, all, stream(1), (ps) => ps.filter(agree).length >= 2 && alive.every((f) => f === hidden || splits(f, ps))),
    lessons: until(level === 1 ? 6 : 8, all, stream(2 + swapped), (ps) => twinLessons({ features, target, lessons: ps }).length === (level === 3 ? 1 : 2)),
    fresh: until(4, all.filter((p) => !examples.includes(p)), rnd, (ps) => splits(target, ps) && new Set(ps.map((p) => trayFor({ left }, target, p))).size === 2),
  };
}

const agrees = (m: Machine, feature: Feature, piece: number) => trayFor(m, feature, m.tests[piece]!) === trayFor(m, m.hidden, m.tests[piece]!);
const ideasAfter = (m: Machine, tested: readonly number[]) => m.features.filter((f) => f !== m.ruledOut && tested.every((i) => agrees(m, f, i)));
const splitsNow = (m: Machine, tested: readonly number[], piece: number) => ideasAfter(m, tested).some((f) => !agrees(m, f, piece));

/** Ideas que siguen encajando con todo lo visto. */
export const liveIdeas = (state: SorterState): Feature[] => ideasAfter(dealMachine(state), state.tested);
/** Ideas que ya se pueden tachar. Cuando solo queda una posible no se tacha la última: eso lo dice el niño. */
export function crossedIdeas(state: SorterState): Feature[] {
  const m = dealMachine(state);
  let live = ideasAfter(m, []);
  for (let n = 1; n <= state.tested.length; n++) { const next = ideasAfter(m, state.tested.slice(0, n)); if (next.length < 2) break; live = next; }
  return m.features.filter((f) => f !== m.ruledOut && !live.includes(f));
}
/** Piezas sin probar en las que las ideas que quedan no están de acuerdo. */
export function splittingPieces(state: SorterState): number[] {
  const m = dealMachine(state);
  return m.tests.flatMap((_, i) => (!state.tested.includes(i) && splitsNow(m, state.tested, i) ? [i] : []));
}
/** Las que brillan para orientar, tras dos pruebas que no separaban nada. */
export function glowingPieces(state: SorterState): number[] {
  if (state.phase !== "TEST") return [];
  const m = dealMachine(state), dull = state.tested.filter((piece, n) => !splitsNow(m, state.tested.slice(0, n), piece)).length;
  return dull >= 2 ? splittingPieces(state) : [];
}

const taughtMerit = (level: number) => `merit.techdomo.maquina_${level}.ensenar`;
const nextLevel = (level: SorterLevel): SorterLevel => (level === 1 ? 2 : 3);
/** Por qué máquina toca empezar: la siguiente a la más difícil que este héroe ya ha enseñado. */
export function nextMachineLevel(events: readonly Pick<JourneyEvent, "characterId" | "meritKey">[], hero: Hero): SorterLevel {
  const done = (level: SorterLevel) => events.some((e) => e.characterId === `char.${hero}` && e.meritKey === taughtMerit(level));
  return done(2) || done(3) ? 3 : done(1) ? 2 : 1;
}

export interface SorterStart {
  seed: number;
  level: SorterLevel;
  /** Ya explicó una vez por qué fallaba la máquina. */
  explained: boolean;
}
/** Null si el héroe todavía no tiene la habilidad que abre este sitio. */
export function startSorter(script: SorterScript, hero: Hero, formTier: FormTier, { seed, level, explained }: SorterStart): SorterStep | null {
  if (!abilityOf(hero, formTier)?.opens.includes(script.place)) return null;
  const whole = Math.abs(Math.trunc(seed));
  return { state: { sorterId: script.id, hero, phase: "MEET", seed: Number.isSafeInteger(whole) ? whole : 0, dealt: 0, level, swapped: 0, tested: [], placed: [], misses: 0, hints: 0, helped: false, explained }, effects: [] };
}

/** Un guardado dañado no debe enseñar algo imposible ni dejar sin salida. */
function makesSense(s: SorterState): boolean {
  const within = (xs: readonly number[], size: number) => new Set(xs).size === xs.length && xs.every((i) => i < size);
  if (!within(s.tested, SORTER_TESTS)) return false;
  if (s.hints && !s.helped) return false;
  if (["MEET", "WATCH", "SCAN"].includes(s.phase)) return !s.tested.length && !s.placed.length && !s.misses && !s.helped;
  if (s.phase === "TEST") return !s.placed.length && !s.misses && s.hints <= 1;
  if (s.phase === "SHOW" && (s.level !== 1 || s.placed.length || s.misses || s.helped)) return false;
  return within(s.placed, dealMachine(s).lessons.length) && liveIdeas(s).length === 1;
}
/** Retoma lo guardado, o empieza si no se puede. Null si el sitio está cerrado. */
export function resumeSorter(script: SorterScript, saved: unknown, hero: Hero, formTier: FormTier, start: SorterStart): SorterStep | null {
  const fresh = startSorter(script, hero, formTier, start), read = SorterStateSchema.safeParse(saved);
  if (!fresh || !read.success || read.data.sorterId !== script.id || read.data.hero !== hero || !makesSense(read.data)) return fresh;
  return { state: read.data, effects: [] };
}

/** Lo que se dice al entrar en este momento, también al volver. */
export function sorterScene(script: SorterScript, state: SorterState): { lines: Line[] } {
  const { say, scenes } = script;
  if (state.phase === "TEST") return { lines: [[say.decided, say.twoIdeas, say.threeIdeas][liveIdeas(state).length - 1]!] };
  return { lines: state.phase === "TEACH" ? [say.needed[dealMachine(state).target], ...scenes.TEACH] : scenes[state.phase] };
}

const say = (...lines: Line[]): SorterEffect[] => lines.map((line) => ({ type: "SAY", line }));

/**
 * Única puerta de la máquina: estado + acción → estado nuevo + lo que hay que contar. Una acción
 * fuera de lugar no cambia nada, así que un doble toque no salta un paso ni cobra dos veces.
 */
export function stepSorter(script: SorterScript, state: SorterState, input: SorterInput): SorterStep {
  const stay: SorterStep = { state, effects: [] };
  const to = (patch: Partial<SorterState>, ...effects: SorterEffect[]): SorterStep => ({ state: { ...state, ...patch }, effects });
  const pay = (kind: Award["kind"], meritKey: string): SorterEffect => ({ type: "AWARD", award: { kind, meritKey }, assistance: state.helped ? "A1" : "A0" });
  const option = input.type === "PICK" ? input.option : null;

  switch (state.phase) {
    case "MEET":
      return option === 0 ? to({ phase: "WATCH" }) : option === 1 ? to({}, { type: "LEAVE" }) : stay;
    case "WATCH":
      return input.type === "NEXT" ? to({ phase: "SCAN" }) : stay;
    case "SCAN":
      return input.type === "USE" ? to({ phase: "TEST" }, { type: "RULED_OUT", feature: dealMachine(state).ruledOut }, ...say(...script.say.ruledOut)) : stay;
    case "TEST": {
      if (input.type === "HINT") return state.hints ? stay : to({ hints: 1, helped: true }, ...say(script.say.testHint));
      const m = dealMachine(state), live = ideasAfter(m, state.tested);
      if (input.type === "TEST") {
        const { piece } = input, shown = m.tests[piece];
        if (!shown || state.tested.includes(piece)) return stay;
        const tested = [...state.tested, piece], splits = splitsNow(m, state.tested, piece);
        const line = !splits ? script.say.dull : ideasAfter(m, tested).length > 1 ? script.say.splits : script.say.decided;
        // Con una sola idea posible ya no hay nada que separar: la pieza se prueba y no se dice que falte nada.
        return to({ tested }, { type: "SORTED", piece, tray: trayFor(m, m.hidden, shown), splits }, ...say(live.length === 1 ? script.say.decided : line));
      }
      if (input.type !== "NAME" || !m.features.includes(input.feature) || input.feature === m.ruledOut) return stay;
      const against = state.tested.find((i) => !agrees(m, input.feature, i));
      if (against !== undefined) return to({ helped: true }, { type: "CONTRADICTED", piece: against }, ...say(script.say.contradicted));
      if (live.length > 1) return to({}, ...say(script.say.notYet));
      return to({ phase: state.level === 1 ? "SHOW" : "TEACH", hints: 0, helped: false }, pay("RECOGNIZE", `merit.techdomo.maquina_${state.level}.averiguar`), ...say(script.say.found[m.hidden]));
    }
    case "SHOW":
      return input.type === "NEXT" ? to({ phase: "TEACH" }) : stay;
    case "TEACH":
      return teach(script, state, input, to, pay);
    case "EXPLAIN": {
      const why = option === null ? undefined : script.why.options[option];
      if (!why) return stay;
      return why.reply ? to({ helped: true }, ...say(why.reply)) : to({ phase: "AGAIN", explained: true, helped: false }, pay("TEACH", "merit.techdomo.explicar"), ...say(script.say.explained));
    }
    case "AGAIN":
      if (option === 1) return to({}, { type: "LEAVE" });
      return option === 0 ? to({ phase: "WATCH", level: nextLevel(state.level), dealt: state.dealt + 1, swapped: 0, tested: [], placed: [], misses: 0, hints: 0, helped: false }) : stay;
  }
}

function teach(
  script: SorterScript, state: SorterState, input: SorterInput,
  to: (patch: Partial<SorterState>, ...effects: SorterEffect[]) => SorterStep, pay: (kind: Award["kind"], meritKey: string) => SorterEffect,
): SorterStep {
  const { placed } = state, m = dealMachine(state);
  if (input.type === "PLACE") {
    const { piece } = input;
    if (placed.includes(piece)) return to({ placed: placed.filter((i) => i !== piece) });
    return m.lessons[piece] && placed.length < SORTER_SLOTS ? to({ placed: [...placed, piece] }) : to({});
  }
  if (input.type === "HINT") {
    const hint = script.say.teachHints[state.hints];
    return hint ? to({ hints: state.hints + 1, helped: true }, ...say(hint)) : to({});
  }
  if (input.type !== "CHECK" || placed.length < SORTER_SLOTS) return to({});

  const [a, b] = [m.lessons[placed[0]!]!, m.lessons[placed[1]!]!], other = differences(m.features, a, b).filter((f) => f !== m.target);
  if (a[m.target] !== b[m.target] && !other.length)
    return to({ phase: state.explained ? "AGAIN" : "EXPLAIN", helped: false }, { type: "TAUGHT", pieces: m.fresh }, pay("BUILD", taughtMerit(state.level)), ...say(script.say.taught));

  const wrong = other.includes(m.hidden) ? m.hidden : other.find((f) => f !== m.ruledOut) ?? m.ruledOut;
  const why: SorterEffect[] = a[m.target] === b[m.target] ? [{ type: "ONE_TRAY" }, ...say(script.say.oneTray)] : [
    // Se parece a `a` en lo que ha mirado y no en lo que importa: la manda con `a`, y no es ahí.
    { type: "LEARNED_WRONG", feature: wrong, piece: { ...a, [m.target]: b[m.target] }, tray: trayFor(m, m.target, a) }, ...say(script.say.learnedWrong),
  ];
  const misses = state.misses + 1, out = misses >= SORTER_MISSES;
  // Al segundo fallo la ayuda llega sola; al tercero, otras piezas.
  if (misses === 2) return to({ placed: [], misses, helped: true }, ...why, { type: "REMIND" }, ...say(script.say.teachHints[1]));
  return to({ placed: [], misses: out ? 0 : misses, swapped: state.swapped + (out ? 1 : 0) }, ...why, ...(out ? say(script.say.swapped) : []));
}
