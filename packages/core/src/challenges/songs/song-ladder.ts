import type { Song, SongIdeas } from "@sylzei/content-schemas";
import { checkGenerationInput, type ChallengeFamily } from "../challenge-family.js";
import { ideaFamily, type IdeaAction, type IdeaState } from "./idea-family.js";
import { IDEA_LEVELS } from "./idea-levels.js";
import { createSongFamily, type SongAction, type SongState } from "./song-family.js";

export type LadderCase = Song | SongIdeas;
export type LadderState = SongState | IdeaState;
export type LadderAction = SongAction | IdeaAction;
type Any = ChallengeFamily<LadderCase, LadderState, LadderAction>;

/** Los diez niveles de siempre y, detrás, los de las tarjetas: una sola familia de treinta. */
export function createSongLadder(catalog: readonly Song[]): Any {
  const songs = createSongFamily(catalog) as unknown as Any, ideas = ideaFamily as unknown as Any;
  const of = (c: LadderCase) => ("cards" in c ? ideas : songs), levels = 10 + IDEA_LEVELS;
  return {
    id: "songs",
    levels,
    parseCase: (raw) => (typeof raw === "object" && raw !== null && "cards" in raw ? ideas : songs).parseCase(raw),
    generate(seed, level) {
      checkGenerationInput(seed, level, levels);
      return level <= 10 ? songs.generate(seed, level) : ideas.generate(seed, level - 10);
    },
    start: (c) => of(c).start(c),
    step: (c, s, a) => of(c).step(c, s, a),
    solve: (c) => of(c).solve(c),
    hint: (c, s) => of(c).hint(c, s),
  };
}
