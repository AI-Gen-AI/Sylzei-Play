import { SongIdeasSchema, StoneSchema, type SongIdeas, type Stone } from "@sylzei/content-schemas";
import { checkGenerationInput, type ChallengeFamily } from "../challenge-family.js";
import { bestStones, cardsLeft, coveredStones, ideaSongs, missingStones, stonesToPlace, voicesAt } from "./idea-engine.js";
import { IDEA_LEVELS, generateIdeas } from "./idea-levels.js";

export type IdeaAction =
  | { readonly kind: "strike" | "unstrike"; readonly card: number }
  | { readonly kind: "open"; readonly index: number }
  | { readonly kind: "place"; readonly index: number; readonly stone: Stone }
  | { readonly kind: "clear"; readonly index: number }
  | { readonly kind: "cannot-know" | "submit" | "hint" };

export interface IdeaState {
  /** Tarjetas apartadas, de menor a mayor. */
  readonly struck: readonly number[];
  readonly opened: readonly number[];
  /** Una casilla por piedra de la canción. */
  readonly slots: readonly (Stone | null)[];
  readonly won: boolean;
  readonly hintLevel: 1 | 2;
}

function parseCase(raw: unknown): SongIdeas {
  const c = SongIdeasSchema.parse(raw), no = (why: string): never => { throw new RangeError(`idea.${why}`); };
  if (c.truth >= c.cards.length) no("truth");
  if (new Set(ideaSongs(c).map((notes) => notes.join())).size < c.cards.length) no("same-song");
  const covered = coveredStones(c).length, missing = missingStones(c).length;
  if (!covered && !missing) no("nothing-to-do");
  if (covered && missing) no("two-games");
  if (!covered && (c.finish || c.unknowable)) no("nothing-covered");
  if (covered && cardsLeft(c, []).length < c.cards.length) no("already-decided");
  // Por cualquier buen camino se llega a una sola tarjeta, salvo que se ofrezca «no se puede saber».
  const decided = (opened: readonly number[]): boolean => {
    if (cardsLeft(c, opened).length === 1) return true;
    const next = bestStones(c, opened);
    return next.length ? next.every((i) => decided([...opened, i])) : c.unknowable;
  };
  if (!decided([])) no("not-decided");
  return c;
}

/** Lo primero que falla, o null si está terminado. */
function wrong(c: SongIdeas, s: IdeaState): string | null {
  const card = c.cards.findIndex((_, i) => s.struck.includes(i) === (i === c.truth));
  if (card >= 0) return `card:${card}`;
  const real = ideaSongs(c)[c.truth]!, stone = stonesToPlace(c, s.opened).find((i) => s.slots[i] !== real[i]);
  return stone === undefined ? null : `stone:${stone}`;
}

export const ideaFamily: ChallengeFamily<SongIdeas, IdeaState, IdeaAction> = {
  id: "song-ideas",
  levels: IDEA_LEVELS,
  parseCase,
  /** El nivel 1 de esta familia es el 11 de la escalera. */
  generate(seed, level) {
    checkGenerationInput(seed, level, IDEA_LEVELS);
    return generateIdeas(seed, level - 1);
  },
  start: (c) => ({ struck: [], opened: [], slots: c.spots.map(() => null), won: false, hintLevel: 1 }),
  step(c, state, action) {
    const same = (...effects: string[]) => ({ state, effects });
    const to = (patch: Partial<IdeaState>, ...effects: string[]) => ({ state: { ...state, ...patch }, effects });
    if (state.won) return same();
    switch (action.kind) {
      case "hint": return to({ hintLevel: 2 });
      case "strike": {
        if (!Object.hasOwn(c.cards, action.card) || typeof action.card !== "number" || state.struck.includes(action.card)) return same();
        if (state.struck.length === c.cards.length - 1) return same("last-card");
        return to({ struck: [...state.struck, action.card].sort((a, b) => a - b) });
      }
      case "unstrike": return state.struck.includes(action.card) ? to({ struck: state.struck.filter((i) => i !== action.card) }) : same();
      case "open": {
        const { index } = action;
        if (typeof index !== "number" || c.spots[index] !== "COVERED" || state.opened.includes(index) || cardsLeft(c, state.opened).length === 1) return same();
        // Una que no separa se oye y cierra el caso: probarlas todas no es pensar.
        if (voicesAt(c, state.opened, index) === 1) return same(`same:stone:${index}`, "new-case");
        return to({ opened: [...state.opened, index] }, `opened:stone:${index}`);
      }
      case "place":
      case "clear": {
        if (!stonesToPlace(c, state.opened).includes(action.index)) return same();
        if (action.kind === "place" && !StoneSchema.safeParse(action.stone).success) return same();
        const slots = state.slots.slice();
        slots[action.index] = action.kind === "clear" ? null : action.stone;
        return to({ slots });
      }
      case "cannot-know": {
        if (!c.unknowable) return same();
        const open = cardsLeft(c, state.opened).length > 1 && !bestStones(c, state.opened).length;
        return open ? to({ won: true }, "completed") : same("can-know", "new-case");
      }
      case "submit": {
        if (cardsLeft(c, state.opened).length > 1) return same("not-sure-yet");
        // Decir cuál sobra sin que el niño elija sería darle la respuesta.
        if (state.struck.length < c.cards.length - 1) return same("cards-left");
        if (state.struck.includes(c.truth)) return same(`wrong:card:${c.truth}`, ...(c.spots.includes("COVERED") ? ["new-case"] : []));
        const at = wrong(c, state);
        return at ? same(`wrong:${at}`) : to({ won: true }, "completed");
      }
      default: return same();
    }
  },
  solve(c) {
    const out: IdeaAction[] = [], opened: number[] = [];
    while (cardsLeft(c, opened).length > 1) {
      const index = bestStones(c, opened)[0];
      if (index === undefined) return [...out, { kind: "cannot-know" }];
      opened.push(index);
      out.push({ kind: "open", index });
    }
    const real = ideaSongs(c)[c.truth]!;
    return [
      ...out,
      ...c.cards.flatMap((_, card): IdeaAction[] => (card === c.truth ? [] : [{ kind: "strike", card }])),
      ...stonesToPlace(c, opened).map((index): IdeaAction => ({ kind: "place", index, stone: real[index]! })),
      { kind: "submit" },
    ];
  },
  hint(c, state) {
    if (state.won) return null;
    if (state.hintLevel === 1) return { level: 1, target: "cards" };
    if (cardsLeft(c, state.opened).length > 1) {
      const next = bestStones(c, state.opened)[0];
      return { level: 2, target: next === undefined ? "cannot-know" : `open:stone:${next}` };
    }
    if (state.struck.includes(c.truth)) return { level: 2, target: `unstrike:card:${c.truth}` };
    const at = wrong(c, state);
    return { level: 2, target: !at ? "submit" : at.startsWith("card") ? `strike:${at}` : `slot:${at}` };
  },
};
