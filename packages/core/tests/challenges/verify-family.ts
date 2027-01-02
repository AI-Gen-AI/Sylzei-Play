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
  /**
   * AC-193: la jugada que pide una pista de nivel 2, a partir de lo que señala (`target`).
   * Varias jugadas cuando la pista señala algo que pide más de un gesto.
   */
  follow?: (c: C, s: S, target: string) => readonly A[];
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
        if (hint?.level !== level || hint.target !== i.hintTarget(c, hinting, level)) fail("hint", `${at}/${from}/${level}/familia=${hint?.target}/esperado=${i.hintTarget(c, hinting, level)}/estado=${data(hinting)}`);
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
    // AC-193: desde cualquier posición, seguir la pista gana y no gasta más gestos que el mínimo.
    if (i.follow) {
      const follow = i.follow;
      const edges = new Map<string, Set<string>>();
      const endings = new Set<string>();
      for (const s of states) {
        // Se mide con `key`, no con `positionKey`: hay familias cuyo `positionKey` no guarda si se ha ganado.
        const from = i.key(c, s);
        if (i.won(c, s)) endings.add(from);
        for (const a of i.actions(c, s)) {
          // Pedir ayuda no es un gesto: no cuenta ni como camino.
          if (data(a) === data(i.hintAction)) continue;
          const to = i.key(c, f.step(c, s, a).state);
          let next = edges.get(from);
          if (!next) edges.set(from, next = new Set());
          next.add(to);
        }
      }
      const before = new Map<string, Set<string>>();
      for (const [from, tos] of edges) for (const to of tos) {
        let set = before.get(to);
        if (!set) before.set(to, set = new Set());
        set.add(from);
      }
      const min = new Map<string, number>(), queue: string[] = [];
      for (const end of endings) { min.set(end, 0); queue.push(end); }
      for (let q = 0; q < queue.length; q++) {
        const to = queue[q]!, cost = min.get(to)! + 1;
        for (const from of before.get(to) ?? []) if ((min.get(from) ?? Infinity) > cost) { min.set(from, cost); queue.push(from); }
      }
      // Un camino óptimo desde una posición también lo es desde cada posición por la que pasa.
      const done = new Set<string>();
      for (const s of states) {
        if (i.won(c, s) || done.has(i.positionKey(c, s))) continue;
        const best = min.get(i.key(c, s));
        if (best === undefined) continue; // Ya lo canta la prueba de recuperación.
        let cur = s, gestures = 0;
        for (let guard = 0; guard < 500 && !i.won(c, cur); guard++) {
          let helped = cur;
          for (let ask = 0; ask < 3 && f.hint(c, helped)?.level !== 2; ask++) helped = f.step(c, helped, i.hintAction).state;
          const hint = f.hint(c, helped);
          if (!hint || hint.level !== 2) throw new Error(`hint-follow: ${at}/${i.key(c, s)}/sin pista`);
          const todo = follow(c, helped, hint.target);
          if (!todo.length) fail("hint-follow", `${at}/${i.key(c, s)}/${hint.target}/sin jugada`);
          const was = i.positionKey(c, helped);
          for (const a of todo) { helped = f.step(c, helped, a).state; gestures++; }
          // Ganar también es avanzar: hay familias cuyo `positionKey` no guarda si se ha ganado.
          if (!i.won(c, helped) && i.positionKey(c, helped) === was) fail("hint-follow", `${at}/${i.key(c, s)}/${hint.target}/no cambia nada`);
          done.add(i.positionKey(c, cur));
          cur = helped;
        }
        if (!i.won(c, cur)) fail("hint-follow", `${at}/${i.key(c, s)}/no llega a ganar`);
        if (gestures !== best) fail("hint-follow", `${at}/${i.key(c, s)}/pista=${gestures};minimo=${best}`);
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
