import type { SongIdeas, Stone } from "@sylzei/content-schemas";
import { playRule } from "../../songs/song-engine.js";

/** Cada tarjeta, tocada entera. */
export function ideaSongs(c: Pick<SongIdeas, "cards" | "spots">): Stone[][] {
  return c.cards.map((rule) => {
    const notes = playRule(rule, c.spots.length);
    if (!notes) throw new RangeError("idea.off-range");
    return notes;
  });
}

const where = (c: Pick<SongIdeas, "spots">, spot: SongIdeas["spots"][number]) => c.spots.flatMap((s, i) => (s === spot ? [i] : []));
export const coveredStones = (c: Pick<SongIdeas, "spots">) => where(c, "COVERED");
export const missingStones = (c: Pick<SongIdeas, "spots">) => where(c, "MISSING");

/** Tarjetas que encajan con lo que ha sonado: lo de siempre más lo destapado. */
export function cardsLeft(c: SongIdeas, opened: readonly number[]): number[] {
  const songs = ideaSongs(c), real = songs[c.truth]!, heard = [...where(c, "HEARD"), ...opened];
  return songs.flatMap((notes, card) => (heard.every((i) => notes[i] === real[i]) ? [card] : []));
}

/** Cuántas respuestas distintas darían en esa piedra las tarjetas que quedan. Con una sola, destaparla no aporta nada. */
export function voicesAt(c: SongIdeas, opened: readonly number[], index: number): number {
  const songs = ideaSongs(c);
  return new Set(cardsLeft(c, opened).map((card) => songs[card]![index])).size;
}

/** Las tapadas que más separan. Vacío si ninguna separa. */
export function bestStones(c: SongIdeas, opened: readonly number[]): number[] {
  const voices = coveredStones(c).filter((i) => !opened.includes(i)).map((i) => ({ i, n: voicesAt(c, opened, i) }));
  const most = Math.max(1, ...voices.map((v) => v.n));
  return most === 1 ? [] : voices.filter((v) => v.n === most).map((v) => v.i);
}

/** Piedras que pone quien juega. Las tapadas, solo cuando ya se sabe qué canción es. */
export function stonesToPlace(c: SongIdeas, opened: readonly number[]): number[] {
  if (!c.finish) return missingStones(c);
  return cardsLeft(c, opened).length > 1 ? [] : coveredStones(c).filter((i) => !opened.includes(i));
}
