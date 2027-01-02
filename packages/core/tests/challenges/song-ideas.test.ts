import type { Song, SongIdeas, SongRule, Stone } from "@sylzei/content-schemas";
import { describe, expect, it } from "vitest";
import { createSongFamily } from "../../src/challenges/songs/song-family.js";
import { createSongLadder, type LadderAction, type LadderCase, type LadderState } from "../../src/challenges/songs/song-ladder.js";
import { ideaFamily, type IdeaAction, type IdeaState } from "../../src/challenges/songs/idea-family.js";
import { songInspection } from "./song-inspection.js";
import { verifyFamily, type FamilyInspection } from "./verify-family.js";

import {alive, all, at, done, ideaInspection as inspection, known, pickFrom, play, songs, toFill, turn, useful, voices} from "./idea-inspection.js";

const make = (level: number, n = 300) => all(n, (seed) => ideaFamily.generate(seed, level - 10));
/** Primera piedra en la que dos canciones dejan de coincidir. */
const splits = (a: number[], b: number[]) => a.findIndex((n, i) => n !== b[i]);
const against = (c: SongIdeas) => songs(c).flatMap((n, k) => (k === c.truth ? [] : [splits(n, songs(c)[c.truth]!)]));
const firstSplit = (c: SongIdeas) => Math.min(...songs(c).flatMap((a, i, ns) => ns.slice(i + 1).map((b) => splits(a, b))));
const has = (c: SongIdeas, kind: SongRule["kind"]) => c.cards.some((r) => r.kind === kind);
const count = (c: SongIdeas, spot: string) => at(c, spot).length;
const sameStones = (c: SongIdeas) => songs(c)[0]!.filter((n, i) => n === songs(c)[1]![i]).length;
const split = (c: SongIdeas) => at(c, "COVERED").map((i) => voices(c, i));

/** Sea cual sea la canción de verdad, se acaba sabiendo; y con alguna hacen falta dos piedras. */
const canNeedTwo = (c: SongIdeas) => c.cards.map((_, truth) => ({ ...c, truth })).map((t) => useful(t).map((i) => {
  const heard = [...known(t), i];
  return alive(t, heard).length === 1 ? 1 : useful(t, heard).length ? 2 : 3;
})).every((ways, _, every) => !ways.includes(3) && every.some((w) => w.every((n) => n === 2)));
/** Reglas que piden contar o sumar mientras se escucha. */
const HARD = ["SUM_WRAP", "GROWING_JUMP", "SELF_COUNT", "INTERLEAVE"];

/** La novedad de cada fila de «Canciones de piedras, niveles 11 a 30». */
const novelty: Record<number, (c: SongIdeas) => boolean> = {
  11: (c) => c.cards.length === 2 && firstSplit(c) === 2 && count(c, "MISSING") === 2,
  12: (c) => c.cards.length === 2 && firstSplit(c) >= 4,
  13: (c) => c.cards.every((r) => r.kind === "REPEAT") && new Set(c.cards.map((r) => (r.kind === "REPEAT" ? r.group.length : 0))).size === 2 && firstSplit(c) >= 3,
  14: (c) => c.cards.length === 3,
  15: (c) => c.cards.length === 2 && sameStones(c) * 2 > c.spots.length && count(c, "MISSING") === 3,
  16: (c) => has(c, "GROWING_JUMP") && firstSplit(c) >= 3,
  17: (c) => has(c, "INTERLEAVE") && firstSplit(c) >= 3,
  18: (c) => c.cards.length === 3 && firstSplit(c) >= 4,
  19: (c) => c.cards.length === 3 && Math.max(...against(c)) === count(c, "HEARD") - 1 && Math.min(...against(c)) < count(c, "HEARD") - 1,
  20: (c) => c.cards.length === 3 && count(c, "MISSING") === 4 && firstSplit(c) >= 3,
  21: (c) => c.cards.length === 2 && split(c).filter((n) => n === 2).length >= 0.8 * split(c).length,
  22: (c) => split(c).filter((n) => n === 2).length * 2 === split(c).length,
  23: (c) => count(c, "BROKEN") > 0 && split(c).filter((n) => n > 1).length === 1 && split(c).length === 4,
  24: (c) => split(c).length === 5 && split(c).filter((n) => n > 1).length === 1 && split(c)[0] === 1,
  25: (c) => c.cards.length === 3 && split(c).filter((n) => n === 3).length === 1 && split(c).includes(2),
  26: (c) => c.cards.length === 3 && !split(c).includes(3) && split(c).includes(1) && split(c).includes(2) && canNeedTwo(c),
  27: (c) => c.finish && c.cards.length === 2 && split(c).length === 4,
  28: (c) => c.unknowable && c.cards.length === 2 && count(c, "BROKEN") > 0,
  29: (c) => c.cards.length === 3 && split(c).length >= 4 && split(c).filter((n) => n > 1).join() === "3",
  30: (c) => c.finish && c.cards.length === 3 && split(c).length === 5 && !split(c).includes(3) && canNeedTwo(c),
};

describe("AC-174 a AC-176: canciones 11 a 30", () => {
  it("pasan la batería común", () => {
    const seedsPerLevel = Math.max(200, Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.SONG_SEEDS ?? 200));
    expect(verifyFamily(ideaFamily, inspection, { seedsPerLevel, examples: [ideaFamily.generate(1, 20)], gentle: [11, 12] }).cases).toBe(20 * seedsPerLevel);
  }, 3_600_000);

  it.each(all(20, (i) => i + 11))("nivel %i: trae su novedad en todos los casos", (level) => {
    for (const [seed, c] of make(level).entries()) expect(c.level === level && novelty[level]!(c), `semilla ${seed}: ${JSON.stringify(c)}`).toBe(true);
  });
  it.each(all(20, (i) => i + 11))("nivel %i: varía de verdad y la tarjeta buena no está siempre en el mismo sitio", (level) => {
    const cs = make(level);
    expect(new Set(cs.map((c) => songs(c).map((n) => n.join("")).sort().join())).size).toBeGreaterThan(60);
    for (let k = 0; k < cs[0]!.cards.length; k++) expect(cs.filter((c) => c.truth === k).length).toBeGreaterThan(cs.length / cs[0]!.cards.length / 2);
    if (level !== 13) expect(new Set(cs.map((c) => c.cards.map((r) => r.kind).sort().join())).size).toBeGreaterThan(3);
  });
  it("los niveles que presentan un gesto usan solo tarjetas sencillas", () => {
    for (const level of [11, 12, 14, 21, 22]) for (const c of make(level)) expect(c.cards.filter((k) => HARD.includes(k.kind)), String(level)).toEqual([]);
  });
  it("con dos pruebas, la tarjeta distinta de las otras dos también puede ser la buena", () => {
    for (const level of [26, 30]) {
      const cs = make(level), odd = cs.filter((c) => useful(c).some((i) => alive(c, [...known(c), i]).length === 1)).length;
      expect(odd, String(level)).toBeGreaterThan(cs.length / 5);
      expect(odd, String(level)).toBeLessThan(cs.length * 0.75);
    }
  });
  it("AC-174: en 11–20 lo oído deja una sola tarjeta, y sin la última que separa quedaban al menos dos", () => {
    for (let level = 11; level <= 20; level++) for (const c of make(level)) {
      const heard = at(c, "HEARD"), last = Math.max(...against(c));
      expect(heard).toEqual(all(heard.length, (i) => i));
      expect(alive(c, heard)).toEqual([c.truth]);
      expect(alive(c, heard.filter((i) => i < last)).length).toBeGreaterThan(1);
    }
  });
  it("AC-175: en 21–30 todas las tarjetas encajan con lo oído y solo se abre una piedra que descarte alguna", () => {
    for (let level = 21; level <= 30; level++) for (const c of make(level, 100)) {
      expect(alive(c, known(c))).toHaveLength(c.cards.length);
      expect(count(c, "HEARD")).toBeGreaterThanOrEqual(3);
      const start = ideaFamily.start(c);
      for (const i of at(c, "COVERED")) {
        const r = ideaFamily.step(c, start, { kind: "open", index: i });
        if (voices(c, i) > 1) expect(r.state.opened).toEqual([i]);
        else expect(r).toEqual({ state: start, effects: [`same:stone:${i}`, "new-case"] });
      }
    }
  });
  it("el 28 a veces se puede saber y a veces no, sin que las piedras rotas lo delaten", () => {
    const cs = make(28), no = cs.filter((c) => !useful(c).length), yes = cs.filter((c) => useful(c).length);
    expect(no.length).toBeGreaterThan(cs.length * 0.17);
    expect(no.length).toBeLessThan(cs.length * 0.33);
    const mean = (xs: SongIdeas[]) => xs.reduce((n, c) => n + count(c, "BROKEN"), 0) / xs.length;
    expect(Math.abs(mean(no) - mean(yes))).toBeLessThan(0.5);
    expect(new Set(cs.map((c) => count(c, "COVERED"))).size).toBe(1);
  });
  it("25: con una piedra que solo descarta una tarjeta se puede seguir hasta el final", () => {
    for (const c of make(25, 100)) for (const i of at(c, "COVERED").filter((k) => voices(c, k) === 2)) {
      let s = ideaFamily.step(c, ideaFamily.start(c), { kind: "open", index: i }).state;
      if (alive(c, known(c, s)).length > 1) s = ideaFamily.step(c, s, { kind: "open", index: useful(c, known(c, s))[0]! }).state;
      expect(alive(c, known(c, s))).toEqual([c.truth]);
    }
  });
  it("28: decir que no se puede saber cuando sí se puede saca otro caso", () => {
    const c = make(28).find((x) => useful(x).length)!, s = ideaFamily.start(c);
    expect(ideaFamily.step(c, s, { kind: "cannot-know" })).toEqual({ state: s, effects: ["can-know", "new-case"] });
  });
  it("11–20: las piedras que faltan nunca son iguales en la tarjeta buena y en otra", () => {
    for (let level = 11; level <= 20; level++) for (const c of make(level)) {
      const rest = songs(c).map((n) => at(c, "MISSING").map((i) => n[i]).join());
      expect(rest.filter((r) => r === rest[c.truth]), `${level}`).toHaveLength(1);
    }
  });
  it("26 y 30: destapar siempre la última no es un atajo", () => {
    for (const level of [26, 30]) expect(make(level).filter((c) => useful(c).includes(at(c, "COVERED").at(-1)!)).length, String(level)).toBeLessThan(195);
  });
  it("23–30: tocar siempre el mismo sitio y la misma clase de tarjeta gana menos de uno de cada cinco", () => {
    const where: Record<string, (n: number) => number> = { primera: () => 0, centro: (n) => Math.floor((n - 1) / 2), centroAlto: (n) => Math.floor(n / 2), última: (n) => n - 1 };
    const odd = (c: SongIdeas) => {
      const n = songs(c), far = n.map((a) => n.reduce((sum, b) => sum + a.filter((x, i) => x !== b[i]).length, 0));
      return far.indexOf(Math.max(...far));
    };
    const which: Record<string, (c: SongIdeas, k: number) => number> = { primera: () => 0, última: (c) => c.cards.length - 1, turno: (c, k) => k % c.cards.length, rara: odd };
    const bad: string[] = [];
    for (let level = 23; level <= 30; level++) {
      const cs = make(level, 1000);
      for (const [w, stone] of Object.entries(where)) for (const [q, card] of Object.entries(which)) {
        const wins = cs.filter((c, k) => {
          let s = ideaFamily.start(c);
          for (let tries = 0; tries < 2 && alive(c, known(c, s)).length > 1; tries++) {
            const left = at(c, "COVERED").filter((i) => !s.opened.includes(i)), r = ideaFamily.step(c, s, { kind: "open", index: left[stone(left.length)]! });
            if (r.effects.includes("new-case")) return false;
            s = r.state;
          }
          return alive(c, known(c, s)).length === 1 && card(c, k) === c.truth;
        }).length;
        if (wins >= 200) bad.push(`${level} ${w}/${q} ${wins / 10}%`);
      }
    }
    expect(bad).toEqual([]);
  });
  it("lo imposible no cambia nada", () => {
    const c = make(11, 1)[0]!, d = make(21, 1)[0]!, s = ideaFamily.start(c);
    const same = (cs: SongIdeas, st: IdeaState, a: unknown) => expect(ideaFamily.step(cs, st, a as IdeaAction)).toEqual({ state: st, effects: [] });
    for (const stone of [0, 7, 99, 1.5]) same(c, s, { kind: "place", index: at(c, "MISSING")[0], stone });
    for (const card of ["length", "0", -1, 2, 0.5]) same(c, s, { kind: "strike", card });
    const [a, b] = at(d, "COVERED").filter((i) => voices(d, i) > 1);
    const sure = ideaFamily.step(d, ideaFamily.start(d), { kind: "open", index: a! }).state;
    same(d, sure, { kind: "open", index: b });
    for (const index of [String(a), -1, 99, 0.5]) same(d, ideaFamily.start(d), { kind: "open", index });
    same(c, s, { kind: "nada" });
  });
  it("acertar sin haber destapado no vale", () => {
    const c = make(21, 1)[0]!;
    let s = ideaFamily.start(c);
    for (const card of c.cards.keys()) if (card !== c.truth) s = ideaFamily.step(c, s, { kind: "strike", card }).state;
    expect(ideaFamily.step(c, s, { kind: "submit" })).toEqual({ state: s, effects: ["not-sure-yet"] });
  });
  it("dice qué falla: primero las tarjetas y luego la primera piedra", () => {
    const c = make(11, 1)[0]!, other = 1 - c.truth;
    const say = (s: IdeaState) => ideaFamily.step(c, s, { kind: "submit" }).effects;
    let s = ideaFamily.start(c);
    expect(say(s)).toEqual(["cards-left"]);
    expect(say(ideaFamily.step(c, s, { kind: "strike", card: c.truth }).state)).toEqual([`wrong:card:${c.truth}`]);
    s = ideaFamily.step(c, s, { kind: "strike", card: other }).state;
    expect(say(s)).toEqual([`wrong:stone:${at(c, "MISSING")[0]}`]);
  });
  it("21–30: comprobar no descubre la tarjeta, y apartar la buena saca otro caso", () => {
    for (let level = 21; level <= 30; level++) for (const c of make(level, 40)) {
      let s = ideaFamily.start(c);
      while (alive(c, known(c, s)).length > 1 && useful(c, known(c, s)).length) s = ideaFamily.step(c, s, { kind: "open", index: useful(c, known(c, s))[0]! }).state;
      if (alive(c, known(c, s)).length > 1) continue;
      expect(ideaFamily.step(c, s, { kind: "submit" }).effects).toEqual(["cards-left"]);
      for (const card of c.cards.keys()) if (card !== (c.truth + 1) % c.cards.length) s = ideaFamily.step(c, s, { kind: "strike", card }).state;
      expect(ideaFamily.step(c, s, { kind: "submit" })).toEqual({ state: s, effects: [`wrong:card:${c.truth}`, "new-case"] });
    }
  });
  it("no se pueden apartar todas las tarjetas", () => {
    const c = make(11, 1)[0]!, one = ideaFamily.step(c, ideaFamily.start(c), { kind: "strike", card: 0 }).state;
    expect(ideaFamily.step(c, one, { kind: "strike", card: 1 })).toEqual({ state: one, effects: ["last-card"] });
  });
  it("rechaza casos imposibles escritos a mano", () => {
    const c = make(12, 1)[0]!, bad = (patch: Partial<SongIdeas>) => () => ideaFamily.parseCase({ ...c, ...patch });
    expect(bad({})).not.toThrow();
    expect(bad({ truth: 2 })).toThrow(/truth/);
    expect(bad({ cards: [c.cards[0]!, c.cards[0]!] })).toThrow(/same-song/);
    expect(bad({ cards: [c.cards[0]!, { kind: "STEP", start: 6, step: 2 }] })).toThrow(/off-range/);
    expect(bad({ spots: c.spots.map((s, i) => (i > 2 ? "MISSING" : s)) })).toThrow(/not-decided/);
    expect(bad({ spots: c.spots.map((s, i) => (i > 2 ? "BROKEN" : s)) })).toThrow(/nothing-to-do/);
    const d = make(21, 1)[0]!;
    expect(() => ideaFamily.parseCase({ ...d, spots: d.spots.map(() => "HEARD") })).toThrow(/nothing-to-do|decided/);
    const covered = (n: number) => d.spots.map((s, i) => (i >= d.spots.length - n ? "MISSING" : s));
    expect(() => ideaFamily.parseCase({ ...d, spots: covered(1) })).toThrow(/two-games/);
    const known1 = at(d, "COVERED").find((i) => voices(d, i) > 1)!;
    expect(() => ideaFamily.parseCase({ ...d, spots: d.spots.map((s, i) => (i === known1 ? "HEARD" : s)) })).toThrow(/already-decided/);
    const e = make(28).find((x) => !useful(x).length)!;
    expect(() => ideaFamily.parseCase({ ...e, unknowable: false })).toThrow(/not-decided/);
  });
});

const catalog = [
  { kind: "REPEAT", group: [1, 2] }, { kind: "REPEAT", group: [1, 2, 3] }, { kind: "REPEAT", group: [3, 1, 2] }, { kind: "REPEAT", group: [4, 2, 1] }, { kind: "REPEAT", group: [5, 3] },
  { kind: "MIRROR", half: [1, 2, 4, 3] }, { kind: "ROTATE", group: [1, 2, 3] }, { kind: "SUM_WRAP", a: 1, b: 2 }, { kind: "GROWING_JUMP", start: 1, jump: 1 }, { kind: "REPEAT", group: [6, 2, 5] },
].map((rule, i) => ({ id: `song.${i + 1}`, level: i + 1, length: 8, visible: 6, rule })) as Song[];

describe("AC-173: una sola escalera de treinta", () => {
  const ladder = createSongLadder(catalog), old = createSongFamily(catalog);
  it("del 1 al 10 da exactamente lo mismo que antes", () => {
    for (let level = 1; level <= 10; level++) for (let seed = 0; seed < 200; seed++) expect(ladder.generate(seed, level)).toEqual(old.generate(seed, level));
  });
  it("del 11 al 30 sigue con las tarjetas, y no hay 31", () => {
    expect(ladder.levels).toBe(30);
    expect(ladder.generate(5, 11)).toEqual(ideaFamily.generate(5, 1));
    expect(ladder.generate(5, 30)).toEqual(ideaFamily.generate(5, 20));
    expect(() => ladder.generate(0, 31)).toThrow(/level/);
  });
  it("pasa entera la batería común", () => {
    const isIdea = (c: LadderCase): c is SongIdeas => "cards" in c;
    const pick = (c: LadderCase) => (isIdea(c) ? inspection : songInspection) as unknown as FamilyInspection<LadderCase, LadderState, LadderAction>;
    const joined: FamilyInspection<LadderCase, LadderState, LadderAction> = {
      actions: (c, s) => pick(c).actions(c, s), key: (c, s) => pick(c).key(c, s), positionKey: (c, s) => pick(c).positionKey(c, s), won: (c, s) => pick(c).won(c, s),
      validCompletion: (c, s, a) => pick(c).validCompletion(c, s, a), firstAttempt: (c, r) => pick(c).firstAttempt(c, r), hintAction: { kind: "hint" }, hintTarget: (c, s, l) => pick(c).hintTarget(c, s, l),
      follow: (c, s, target) => pick(c).follow!(c, s, target),
    };
    expect(verifyFamily(ladder, joined, { seedsPerLevel: 200, examples: [], gentle: [21, 22] }).cases).toBe(6_000);
  }, 600_000);
});
