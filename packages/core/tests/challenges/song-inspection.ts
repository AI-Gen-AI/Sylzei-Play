import type { Song } from "@sylzei/content-schemas";
import { firstWrongStone, songNotes } from "../../src/songs/song-engine.js";
import type { SongAction, SongState } from "../../src/challenges/songs/song-family.js";
import type { FamilyInspection } from "./verify-family.js";

const stones = [1, 2, 3, 4, 5, 6] as const;
export const songInspection: FamilyInspection<Song, SongState, SongAction> = {
  actions: (_c, s) => [
    { kind: "submit" }, { kind: "hint" },
    ...s.slots.flatMap((_, index): SongAction[] => [
      ...stones.map((stone) => ({ kind: "place", index, stone } as const)), { kind: "clear", index },
    ]),
  ],
  key: (_c, s) => `${s.slots.map((stone) => stone ?? 0).join("")}:${s.hintLevel}:${s.won}`,
  positionKey: (_c, s) => s.slots.map((stone) => stone ?? 0).join(""),
  won: (_c, s) => s.won,
  validCompletion: (c, s, a) => a.kind === "submit" && firstWrongStone(c, [...songNotes(c).slice(0, c.visible), ...s.slots]) === null,
  firstAttempt: (c, random) => [
    ...Array.from({ length: c.length - c.visible }, (_, index) => ({ kind: "place", index, stone: stones[Math.floor(random() * 6)]! } as const)),
    { kind: "submit" },
  ],
  check: {kind: "submit"},
  hintAction: { kind: "hint" },
  hintTarget: (c, s, level) => {
    if (level === 1) return "heard";
    const firstWrong = firstWrongStone(c, [...songNotes(c).slice(0, c.visible), ...s.slots]);
    return firstWrong === null ? "submit" : `slot:${firstWrong - c.visible}`;
  },
};
