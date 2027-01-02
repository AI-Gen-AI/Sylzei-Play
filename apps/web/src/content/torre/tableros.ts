/** Where the stones are in each board picture, in % of the picture (1920 × 1072). From the approved mock-up. */
export interface BoardArt { frame: readonly [number, number, number, number]; x: readonly number[]; w: number; heard: readonly [number, number]; ours: readonly [number, number] }
export const BOARDS = {
  /** One row: what is heard and what the child places are the same stones. */
  baldosas: { frame: [18, 27, 83, 72], x: [20.2, 30.4, 40.6, 51, 61.2, 71.5], w: 9, heard: [31.5, 37], ours: [31.5, 37] },
  /** Above, the song of the table; below, the row the child builds. */
  mesa: { frame: [10, 18, 92, 81], x: [13.7, 26.7, 39.9, 52.9, 66, 79], w: 8.6, heard: [25.3, 17.5], ours: [56.2, 17] },
} as const satisfies Record<string, BoardArt>;
export type BoardId = keyof typeof BOARDS;
export const isBoard = (place: string): place is BoardId => Object.hasOwn(BOARDS, place);
export const BOARD_RATIO = 1920 / 1072;
