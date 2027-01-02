import { TEACH_FEATURES, TeachCaseSchema, type TeachCase, type TeachFeature, type TeachPlace } from "@sylzei/content-schemas";
import { checkGenerationInput, type ChallengeFamily } from "../challenge-family.js";
import { TEACH_LEVELS, generateTeach, pairsApart } from "./teach-levels.js";
import { homeTray, ideasLeft, learned, predict, teachSolutions, type TeachSorted } from "./teach-machine.js";

export type TeachAction =
  | { readonly kind: "place"; readonly piece: number; readonly place: TeachPlace }
  | { readonly kind: "remove"; readonly piece: number }
  | { readonly kind: "check" }
  | { readonly kind: "hint" };

export interface TeachState {
  readonly placed: readonly { readonly piece: number; readonly place: TeachPlace }[];
  readonly won: boolean;
  readonly hintLevel: 1 | 2;
}

type Mode<M> = Extract<TeachCase, { mode: M }>;
const seenBy = (c: Mode<"PREDICT">): TeachSorted[] => [...c.examples, ...c.shown];
/** Lo que cabe en una bandeja: con dos ejemplos, uno; con tres, dos. */
const room = (c: Mode<"TEACH">) => c.slots - 1;
const wrongPiece = (c: Mode<"SPOT">) => c.pieces.findIndex((p, i) => c.trays[i] !== homeTray(p, c.target));

function parseCase(raw: unknown): TeachCase {
  const c = TeachCaseSchema.parse(raw), no = (why: string): never => { throw new RangeError(`teach.${why}`); };
  const all = [...c.pieces, ...(c.mode === "PREDICT" ? seenBy(c).map((s) => s.piece) : [])];
  if (!c.features.includes(c.target)) no("target-not-declared");
  if (all.some((p) => p[c.target] > 1)) no("third-value");
  if (new Set(all.map((p) => TEACH_FEATURES.map((f) => p[f]).join())).size !== all.length) no("repeated-piece");
  if (TEACH_FEATURES.some((f) => !c.features.includes(f) && new Set(all.map((p) => p[f])).size > 1)) no("undeclared-feature");
  const trays = c.mode === "SPOT" ? c.pieces.map((p) => homeTray(p, c.target)) : c.mode === "PREDICT" ? c.examples.map((e) => e.tray) : ["LEFT", "RIGHT"];
  if (new Set(trays).size < 2) no("one-tray");
  if (c.mode === "TEACH" && !teachSolutions(c).length) no("no-solution");
  if (c.mode === "SPOT" && (c.trays.length !== c.pieces.length || c.pieces.filter((p, i) => c.trays[i] !== homeTray(p, c.target)).length !== 1)) no("one-wrong");
  if (c.mode === "PREDICT") {
    if (c.examples.some((e) => e.tray !== homeTray(e.piece, c.target))) no("bad-example");
    const ideas = ideasLeft(c.features, seenBy(c));
    // Alguna idea viva tiene que explicar por sí sola todo lo que la máquina ya ha colocado.
    if (!ideas.some((f) => c.shown.every((s) => c.examples.some((e) => e.tray === s.tray && e.piece[f] === s.piece[f])))) no("no-idea");
    if (c.pieces.every((p) => predict(c.features, seenBy(c), p) === "UNSURE")) no("all-unsure");
    if (!c.unsure && c.pieces.some((p) => predict(c.features, seenBy(c), p) === "UNSURE")) no("unsure-not-offered");
  }
  return c;
}

const PLACES: readonly TeachPlace[] = ["LEFT", "RIGHT", "UNSURE"];
/** Todas las jugadas de un caso, en un orden fijo: primero poner, después quitar, y al final comprobar. */
function everyAction(c: TeachCase): Exclude<TeachAction, { kind: "hint" }>[] {
  return [
    ...c.pieces.flatMap((_, piece) => PLACES.map((place) => ({ kind: "place" as const, piece, place }))),
    ...c.pieces.map((_, piece) => ({ kind: "remove" as const, piece })),
    { kind: "check" as const },
  ];
}
const position = (s: TeachState) => JSON.stringify([s.placed, s.won]);

/**
 * AC-193: gestos minimos hasta ganar desde cada posicion del caso. Se calcula una vez por caso y se
 * guarda: la pista elige siempre una jugada que deja el caso un gesto mas cerca.
 */
const distances = new WeakMap<TeachCase, Map<string, number>>();
function winDistance(c: TeachCase): Map<string, number> {
  const kept = distances.get(c);
  if (kept) return kept;
  const start = teachFamily.start(c), states = new Map<string, TeachState>([[position(start), start]]);
  const forward = new Map<string, Set<string>>();
  let frontier = [start];
  while (frontier.length) {
    const next: TeachState[] = [];
    for (const s of frontier) {
      const from = position(s);
      let out = forward.get(from);
      if (!out) forward.set(from, out = new Set());
      for (const action of everyAction(c)) {
        const t = teachFamily.step(c, { ...s, hintLevel: 2 }, action).state, key = position(t);
        out.add(key);
        if (!states.has(key)) { states.set(key, t); next.push(t); }
      }
    }
    frontier = next;
  }
  const back = new Map<string, Set<string>>();
  for (const [from, tos] of forward) for (const to of tos) {
    let set = back.get(to);
    if (!set) back.set(to, set = new Set());
    set.add(from);
  }
  const dist = new Map<string, number>(), queue: string[] = [];
  for (const [key, s] of states) if (s.won) { dist.set(key, 0); queue.push(key); }
  for (let q = 0; q < queue.length; q++) {
    const to = queue[q]!, cost = dist.get(to)! + 1;
    for (const from of back.get(to) ?? []) if ((dist.get(from) ?? Infinity) > cost) { dist.set(from, cost); queue.push(from); }
  }
  distances.set(c, dist);
  return dist;
}

/** Pieza que hay que tocar ahora: la que sobra (`remove:`), la que falta o, si todo esta bien, el boton. */
function nextTouch(c: TeachCase, s: TeachState): string {
  if (c.mode === "SPOT") return `piece:${wrongPiece(c)}`;
  if (c.mode === "PREDICT") {
    const i = c.pieces.findIndex((p, piece) => s.placed.find((x) => x.piece === piece)?.place !== predict(c.features, seenBy(c), p));
    return i < 0 ? "check" : `piece:${i}`;
  }
  if (goodEnough(c, s)) return "check";
  // AC-193: la jugada que deja el caso mas cerca de ganar; a igualdad, la primera en el orden fijo.
  const dist = winDistance(c), here = dist.get(position(s)) ?? Infinity;
  for (const action of everyAction(c)) {
    // Una pieza que ya esta puesta no se vuelve a poner: la pista solo toca lo que falta.
    if (action.kind === "place" && s.placed.some((x) => x.piece === action.piece)) continue;
    const after = teachFamily.step(c, { ...s, hintLevel: 2 }, action).state;
    if ((dist.get(position(after)) ?? Infinity) !== here - 1) continue;
    if (action.kind === "check") return "check";
    if (action.kind === "remove") return `remove:piece:${action.piece}`;
    return `piece:${action.piece}`;
  }
  return "check";
}

/** En la mesa, todo colocado y bien: lo unico que falta es comprobar. */
function goodEnough(c: Mode<"TEACH">, s: TeachState): boolean {
  if (s.placed.length < c.slots) return false;
  return learned(c, s.placed.map((x) => ({ piece: c.pieces[x.piece]!, tray: homeTray(c.pieces[x.piece]!, c.target) }))) === c.target;
}

export const teachFamily: ChallengeFamily<TeachCase, TeachState, TeachAction> = {
  id: "teach",
  levels: TEACH_LEVELS,
  parseCase,
  generate(seed, level) {
    checkGenerationInput(seed, level, TEACH_LEVELS);
    return generateTeach(seed, level);
  },
  start: () => ({ placed: [], won: false, hintLevel: 1 }),
  step(c, state, action) {
    const same = (...effects: string[]) => ({ state, effects });
    const win = { state: { ...state, won: true }, effects: ["completed"] };
    if (state.won) return same();
    if (action.kind === "hint") return { state: { ...state, hintLevel: 2 }, effects: [] };
    if (action.kind === "check") {
      if (c.mode === "SPOT") return same();
      if (c.mode === "PREDICT") {
        if (state.placed.length < c.pieces.length) return same("missing");
        const wrong = state.placed.filter((x) => x.place !== predict(c.features, seenBy(c), c.pieces[x.piece]!)).map((x) => x.piece).sort((a, b) => a - b);
        return wrong.length ? same(...wrong.map((i) => `wrong:piece:${i}`)) : win;
      }
      if (state.placed.length < c.slots) return same("missing");
      const mind = learned(c, state.placed.map((x) => ({ piece: c.pieces[x.piece]!, tray: homeTray(c.pieces[x.piece]!, c.target) })));
      return mind === c.target ? win : same(`learned:${mind}`);
    }
    const piece = c.pieces[action.piece];
    if (!piece) return same();
    const others = state.placed.filter((x) => x.piece !== action.piece);
    if (action.kind === "remove") return others.length === state.placed.length ? same() : { state: { ...state, placed: others }, effects: [] };
    const { place } = action;
    if (c.mode === "SPOT") {
      if (place === "UNSURE" || place === c.trays[action.piece]) return same();
      return action.piece === wrongPiece(c) ? win : same(`was-right:piece:${action.piece}`);
    }
    if (c.mode === "PREDICT") return place === "UNSURE" && !c.unsure ? same() : { state: { ...state, placed: [...others, { piece: action.piece, place }] }, effects: [] };
    if (place === "UNSURE") return same();
    if (place !== homeTray(piece, c.target)) return same(`wrong-tray:piece:${action.piece}`);
    // Sin sitio, vuelve a la caja la que lleva más tiempo puesta: primero en la misma bandeja.
    const there = others.filter((x) => x.place === place);
    const back = there.length >= room(c) ? there[0] : others.length >= c.slots ? others[0] : undefined;
    return {
      state: { ...state, placed: [...others.filter((x) => x !== back), { piece: action.piece, place }] },
      effects: back ? [`returned:piece:${back.piece}`] : [],
    };
  },
  solve(c) {
    const place = (piece: number, where: TeachPlace): TeachAction => ({ kind: "place", piece, place: where });
    if (c.mode === "SPOT") return [place(wrongPiece(c), homeTray(c.pieces[wrongPiece(c)]!, c.target))];
    if (c.mode === "PREDICT") return [...c.pieces.map((p, i) => place(i, predict(c.features, seenBy(c), p))), { kind: "check" }];
    return [...teachSolutions(c)[0]!.map((i) => place(i, homeTray(c.pieces[i]!, c.target))), { kind: "check" }];
  },
  hint(c, state) {
    if (state.won) return null;
    if (state.hintLevel === 2) return { level: 2, target: nextTouch(c, state) };
    return { level: 1, target: c.mode === "PREDICT" ? "examples" : `feature:${c.target}` };
  },
};

/** Lo que hay que pensar, en bits de elección más ideas que descartar. Sirve para comparar niveles, no para puntuar a nadie. */
export function teachEffort(c: TeachCase): number {
  const rivals = c.features.length - 1;
  if (c.mode === "SPOT") return Math.log2(c.pieces.length);
  if (c.mode === "PREDICT") {
    const alive = (seen: readonly TeachSorted[]): readonly TeachFeature[] => ideasLeft(c.features, seen);
    return c.pieces.length * Math.log2(c.unsure ? 3 : 2) + alive(c.examples).length + alive(seenBy(c)).length + c.shown.length + rivals / 2;
  }
  const left = c.pieces.filter((p) => p[c.target] === 0).length, right = c.pieces.length - left;
  const groups = c.slots === 2 ? left * right : (left * right * (left + right - 2)) / 2;
  return Math.log2(groups / teachSolutions(c).length) + rivals * (c.slots - 1) * 0.5 + (c.slots === 2 ? pairsApart(c.pieces, c.target, 2) / 4 : 0);
}
