import { vi } from "vitest";
import { seededRandom } from "../../src/songs/song-engine.js";
import { levelsOf, type ChallengeFamily } from "../../src/challenges/challenge-family.js";

/** The family test supplies independent legal moves and an oracle, not the UI or solver. */
export interface FamilyInspection<C, S, A> {
  actions(c: C, s: S): readonly A[];
  key(c: C, s: S): string;
  /** Position with help-only metadata removed. Asking for help cannot play a move. */
  positionKey(c: C, s: S): string;
  won(c: C, s: S): boolean;
  validCompletion(c: C, s: S, a: A): boolean;
  firstAttempt(c: C, random: () => number): readonly A[];
  hintAction: A;
  hintTarget(c: C, s: S, level: 1 | 2): string;
  /** La jugada de comprobar de esta familia. AC-191: sin tocar nada, comprobar nunca gana. */
  check?: A;
}

const data = (v: unknown) => JSON.stringify(v);
const fail = (check: string, at: string): never => { throw new Error(`${check}: ${at}`); };

export function verifyFamily<C, S, A>(
  f: ChallengeFamily<C, S, A>, i: FamilyInspection<C, S, A>,
  options: {
    seedsPerLevel: number; examples: readonly C[];
    /** Niveles que solo presentan un gesto nuevo: acertar al azar ahí es fácil a propósito. */ gentle?: readonly number[];
    /**
     * Estados que cierran el intento: la familia cambia de caso al fallar (por ejemplo, predecir, donde
     * el caso ya enseñó la respuesta). Se cuentan, pero no se les exige camino a una victoria porque el
     * juego no deja seguir jugando el mismo caso.
     */
    endsAttempt?: (c: C, s: S) => boolean;
  },
): { cases: number; checkedExampleGraphs: number } {
  if (!Number.isSafeInteger(options.seedsPerLevel) || options.seedsPerLevel < 1) throw new RangeError("seedsPerLevel");
  const replay = (c: C, actions: readonly A[]) => {
    let s = f.start(c);
    for (const a of actions) s = f.step(c, s, a).state;
    return s;
  };

  function graph(c: C, at: string) {
    const start = f.start(c);
    const states = [start], keys = new Set([i.key(c, start)]), back = new Map<string, Set<string>>();
    const closed = new Set<string>();
    const wins = new Set<string>();
    const requested = (s: S) => f.step(c, s, i.hintAction).state;
    for (const s of states) {
      const from = i.key(c, s);
      if (i.won(c, s)) { wins.add(from); continue; }
      if (options.endsAttempt?.(c, s)) { closed.add(from); continue; }
      let hinting = s;
      const firstLevel = f.hint(c, s)?.level;
      if (firstLevel !== 1 && firstLevel !== 2) fail("hint", `${at}/${from}`);
      if (s === start && firstLevel !== 1) fail("hint", `${at}/start`);
      for (const level of (firstLevel === 1 ? [1, 2] : [2]) as (1 | 2)[]) {
        const hint = f.hint(c, hinting);
        if (hint?.level !== level || hint.target !== i.hintTarget(c, hinting, level)) fail("hint", `${at}/${from}/${level}`);
        hinting = requested(hinting);
        if (i.won(c, hinting) || i.positionKey(c, hinting) !== i.positionKey(c, s)) {
          fail("hint", `${at}/${from}/request`);
        }
      }
      for (const a of i.actions(c, s)) {
        const next = f.step(c, s, a).state;
        const to = i.key(c, next);
        if (i.won(c, next) !== i.validCompletion(c, s, a)) fail("fairness", `${at}/${from}/${data(a)}`);
        let sources = back.get(to);
        if (!sources) back.set(to, sources = new Set());
        sources.add(from);
        if (!keys.has(to)) {
          if (keys.size >= 50_000) fail("recovery proof state budget", at);
          keys.add(to);
          states.push(next);
        }
      }
    }
    // Backward reachability from every completion checks every state in the inspected graph.
    if (!wins.size) fail("recovery", `${at}/no end`);
    const canWin = new Set(wins);
    for (const next of canWin) for (const from of back.get(next) ?? []) canWin.add(from);
    // Un intento cerrado no se exige que vuelva a ganar, pero sí que sea de verdad un final: sin salida.
    for (const key of closed) if (canWin.has(key)) fail("attempt", `${at}/${key}`);
    const open = [...keys].filter((key) => !closed.has(key));
    const missing = open.filter((key) => !canWin.has(key));
    if (missing.length) fail("recovery", `${at}/${missing.length} unreachable completions`);
  }

  function trace(seed: number, level: number, clock: number) {
    vi.useFakeTimers();
    try {
      vi.setSystemTime(clock);
      const raw = f.generate(seed, level), c = f.parseCase(raw), moves = f.solve(c);
      let s = f.start(c);
      const outcomes = moves.map((a) => {
        const hint = f.hint(c, s);
        const next = f.step(c, s, a);
        s = next.state;
        return { hint, next };
      });
      return data({ raw, c, moves, outcomes });
    } finally { vi.useRealTimers(); }
  }

  let cases = 0, checkedExampleGraphs = 0;
  for (let level = 1; level <= levelsOf(f); level++) {
    let randomWins = 0;
    const rnd = seededRandom(0x574253 + level);
    for (let seed = 0; seed < options.seedsPerLevel; seed++) {
      const at = `level=${level};seed=${seed}`;
      const raw = f.generate(seed, level);
      if (data(raw) !== data(f.generate(seed, level))) fail("determinism", at);
      const c = f.parseCase(raw);
      if (!i.won(c, replay(c, f.solve(c)))) fail("solvability", at);
      // AC-191: pulsar comprobar sin haber tocado nada no puede ganar, en ningún nivel ni con ninguna semilla.
      if (i.check !== undefined && i.won(c, replay(c, [i.check]))) fail("no-touch", at);
      if (level >= 3 && i.won(c, replay(c, i.firstAttempt(c, rnd)))) randomWins++;
      cases++;
    }
    // The threshold is strict for every level, not averaged across levels.
    if (level >= 3 && !options.gentle?.includes(level) && randomWins * 5 >= options.seedsPerLevel) fail("random", `level=${level};wins=${randomWins}`);
    const sample = f.parseCase(f.generate(0, level));
    graph(sample, `level=${level};graph`);
    checkedExampleGraphs++;
    if (trace(0, level, 0) !== trace(0, level, 1_700_000_000_000)) fail("time", `level=${level}`);
  }
  for (const [index, raw] of options.examples.entries()) {
    graph(f.parseCase(raw), `example=${index}`);
    checkedExampleGraphs++;
  }
  return { cases, checkedExampleGraphs };
}
