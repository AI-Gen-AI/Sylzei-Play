import { describe, expect, it } from "vitest";
import type { Song } from "@sylzei/content-schemas";
import { TORRE_SONGS } from "../src/content/torre/canciones.js";
import { createSongFamily } from "../../../packages/core/src/challenges/songs/song-family.js";
import { songInspection } from "../../../packages/core/tests/challenges/song-inspection.js";
import { verifyFamily } from "../../../packages/core/tests/challenges/verify-family.js";

const songCases = TORRE_SONGS.map(({ song }) => song);
const songs = createSongFamily(songCases);

describe("AC-156: canciones de la Torre con su motor existente", () => {
  it("resuelve los diez casos publicados y comprueba 10.000 semillas por nivel", () => {
    expect(verifyFamily(songs, songInspection, { seedsPerLevel: 10_000, examples: songCases })).toEqual({
      cases: 100_000, checkedExampleGraphs: 20,
    });
  }, 60_000);

  it("rechaza canciones sin un único final y estructuras inválidas", () => {
    expect(() => songs.parseCase({})).toThrow();
    expect(() => songs.parseCase({ ...songCases[0], length: 6, visible: 4 })).toThrow();
    expect(() => songs.generate(0, 0)).toThrow();
    expect(() => songs.generate(1.5, 2)).toThrow();
    expect(() => createSongFamily([...songCases, songCases[0]!] as Song[])).toThrow();
  });

  it("conserva lo acertado tras una entrega equivocada y permite recuperar la casilla", () => {
    const c = songCases[0]!;
    const [first] = songs.solve(c);
    let state = songs.step(c, songs.start(c), first!).state;
    state = songs.step(c, state, { kind: "place", index: 1, stone: 6 }).state;
    const mistake = songs.step(c, state, { kind: "submit" });
    expect(mistake.effects).toEqual(["wrong:slot:1"]);
    expect(mistake.state.slots).toEqual([1, 6, null]);
    expect(songs.step(c, mistake.state, { kind: "clear", index: 1 }).state.slots).toEqual([1, null, null]);
  });
});
