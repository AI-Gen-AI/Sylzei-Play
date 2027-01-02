import { SongSchema, type Song, type Stone } from "@sylzei/content-schemas";
import { checkGenerationInput, type ChallengeFamily } from "../challenge-family.js";
import { freshSong, isFairSong, songNotes } from "../../songs/song-engine.js";

export type SongAction =
  | { readonly kind: "place"; readonly index: number; readonly stone: Stone }
  | { readonly kind: "clear"; readonly index: number }
  | { readonly kind: "submit" | "hint" };

export interface SongState {
  readonly slots: readonly (Stone | null)[];
  readonly won: boolean;
  readonly hintLevel: 1 | 2;
}

const stones: readonly Stone[] = [1, 2, 3, 4, 5, 6];
const slot = (index: number) => `slot:${index}`;
const ending = (song: Song): Stone[] => songNotes(song).slice(song.visible);

function parseCase(raw: unknown): Song {
  const song = SongSchema.parse(raw);
  if (!isFairSong(song)) throw new RangeError("song.no-unique-ending");
  return song;
}

/** Wraps the existing Tower engine. The caller owns the case catalog and localised help. */
export function createSongFamily(catalog: readonly Song[]): ChallengeFamily<Song, SongState, SongAction> {
  const levels = new Map<number, Song>();
  for (const raw of catalog) {
    const song = parseCase(raw);
    if (levels.has(song.level)) throw new RangeError("song.duplicate-level");
    levels.set(song.level, song);
  }
  if (levels.size !== 10) throw new RangeError("song.missing-level");

  return {
    id: "songs",
    parseCase,
    generate(seed, level) {
      checkGenerationInput(seed, level);
      const base = levels.get(level)!;
      // Some Tower rules have no variants; keep the approved mechanical case as fallback.
      return freshSong(base, seed) ?? SongSchema.parse(base);
    },
    start: (song) => ({ slots: Array<null>(song.length - song.visible).fill(null), hintLevel: 1, won: false }),
    step(song, state, action) {
      const unchanged = { state, effects: [] };
      if (state.won) return unchanged;
      switch (action.kind) {
        case "place":
        case "clear": {
          const i = action.index;
          if (!Number.isInteger(i) || i < 0 || i >= state.slots.length) return unchanged;
          if (action.kind === "place" && !stones.includes(action.stone)) return unchanged;
          const slots = state.slots.slice();
          slots[i] = action.kind === "clear" ? null : action.stone;
          return { state: { ...state, slots }, effects: [] };
        }
        case "submit": {
          const wrong = ending(song).findIndex((note, i) => note !== state.slots[i]);
          return wrong >= 0
            ? { state, effects: [`wrong:${slot(wrong)}`] }
            : { state: { ...state, won: true }, effects: ["completed"] };
        }
        case "hint":
          return { state: { ...state, hintLevel: 2 }, effects: [] };
      }
    },
    solve: (song) => [...ending(song).map((stone, index) => ({ kind: "place", index, stone } as const)), { kind: "submit" }],
    hint(song, state) {
      if (state.won) return null;
      if (state.hintLevel === 1) return { level: 1, target: "heard" };
      const i = ending(song).findIndex((note, index) => note !== state.slots[index]);
      return { level: 2, target: i < 0 ? "submit" : slot(i) };
    },
  };
}
