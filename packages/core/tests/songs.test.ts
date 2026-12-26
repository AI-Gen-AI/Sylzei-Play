import { describe, expect, it } from "vitest";
import type { Song } from "@sylzei/content-schemas";
import { firstWrongStone, freshSong, isFairSong, playRule, possibleEndings, songNotes } from "../src/index.js";

const song = (rule: Song["rule"], length = 12, visible = 8): Song => ({ id: "s.test", level: 2, length, visible, rule });

describe("canciones de piedras", () => {
  it.each([
    ["1,3,2,1,3,2", { kind: "REPEAT", group: [1, 3, 2] }],
    ["1,2,2,3,3,3", { kind: "COUNT_UP", start: 1 }],
    ["1,4,2,2,4,1", { kind: "MIRROR", half: [1, 4, 2] }],
    ["1,1,2,1,2,3", { kind: "REFRAIN" }],
    ["1,6,2,5,3,4", { kind: "INTERLEAVE", a: 1, stepA: 1, b: 6, stepB: -1 }],
    ["2,5,1,5,1,2", { kind: "ROTATE", group: [2, 5, 1] }],
    ["1,2,2,3,3,4", { kind: "SELF_COUNT" }],
    ["1,1,2,3,5,2", { kind: "SUM_WRAP", a: 1, b: 1 }],
    ["1,2,4,1,5,4", { kind: "GROWING_JUMP", start: 1, jump: 1 }],
  ] as [string, Song["rule"]][])("%s sale de su regla", (notes, rule) => expect(playRule(rule, 6)?.join()).toBe(notes));

  it("la canción que se cuenta a sí misma se cumple de verdad", () => {
    const n = playRule({ kind: "SELF_COUNT" }, 12)!;
    for (const k of [1, 2, 3, 4]) expect(n.filter((x) => x === k).length).toBe(n[k - 1]);
  });
  it("rechaza una regla que se sale de seis ramas", () => {
    expect(playRule({ kind: "STEP", start: 5, step: 1 }, 6)).toBeNull();
    expect(isFairSong(song({ kind: "COUNT_UP", start: 5 }, 12, 8))).toBe(false);
    expect(() => songNotes(song({ kind: "STEP", start: 5, step: 1 }))).toThrow();
  });
  it("detecta el comienzo con dos finales razonables", () => {
    // Era el nivel 1 de la maqueta: ¿vuelve a empezar o el estribillo crece?
    expect(isFairSong(song({ kind: "REPEAT", group: [1, 1, 2] }, 6, 4))).toBe(false);
    expect(isFairSong(song({ kind: "REPEAT", group: [1, 1, 2] }, 9, 6))).toBe(true);
  });
  it("con tres piedras aún no se puede saber la regla", () => {
    expect(possibleEndings([1, 2, 3], 6)).toEqual([]);
    expect(isFairSong(song({ kind: "REPEAT", group: [1, 2, 3] }, 6, 3))).toBe(false);
  });
  it("señala la primera piedra equivocada o que falta", () => {
    const s = song({ kind: "REPEAT", group: [1, 3, 2] }, 6, 4);
    expect(firstWrongStone(s, [1, 3, 2, 1, 3, 2])).toBeNull();
    expect(firstWrongStone(s, [1, 3, 2, 1, 2, 2])).toBe(4);
    expect(firstWrongStone(s, [1, 3, 2, 1, 3, null])).toBe(5);
  });
  it.each([
    { kind: "REPEAT", group: [1, 3, 2] }, { kind: "MIRROR", half: [1, 4, 2, 3, 5, 2] },
    { kind: "INTERLEAVE", a: 1, stepA: 1, b: 6, stepB: -1 }, { kind: "ROTATE", group: [2, 5, 1] },
    { kind: "SUM_WRAP", a: 1, b: 1 }, { kind: "GROWING_JUMP", start: 1, jump: 1 },
  ] as Song["rule"][])("$kind tiene versiones nuevas, justas y repetibles", (rule) => {
    const base = song(rule), made = Array.from({ length: 40 }, (_, seed) => freshSong(base, seed)!);
    for (const s of made) {
      expect(s).not.toBeNull();
      expect(isFairSong(s)).toBe(true);
      expect(s.rule.kind).toBe(rule.kind);
      expect(songNotes(s)).not.toEqual(songNotes(base));
    }
    expect(new Set(made.map((s) => songNotes(s).join())).size).toBeGreaterThan(2);
    expect(freshSong(base, 7)).toEqual(freshSong(base, 7));
  });
  it("una versión nueva nunca se puede acabar también repitiéndola desde el principio", () => {
    const espejo = song({ kind: "MIRROR", half: [1, 2, 3, 4, 5, 6] }, 12, 8);
    // 1 4 6 2 4 1 · 1 4: el espejo sigue 2 6 4 1, pero volver a empezar (6 2 4 1) es igual de razonable.
    expect(isFairSong(song({ kind: "MIRROR", half: [1, 4, 6, 2, 4, 1] }, 12, 8))).toBe(false);
    for (let seed = 0; seed < 1500; seed++) {
      const made = freshSong(espejo, seed)!, notes = songNotes(made), heard = notes.slice(0, made.visible);
      for (let period = 2; period <= made.visible - 2; period++) {
        const again = notes.map((_, i) => heard[i % period]!);
        if (heard.every((n, i) => n === again[i])) expect(again, `semilla ${seed}, cada ${period}`).toEqual(notes);
      }
    }
  });
  it("no inventa versiones de una regla sin parámetros", () => expect(freshSong(song({ kind: "SELF_COUNT" }), 1)).toBeNull());
});
