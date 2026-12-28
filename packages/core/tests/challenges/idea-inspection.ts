import type { SongIdeas, SongRule, Stone } from "@sylzei/content-schemas";
import { ideaFamily, type IdeaAction, type IdeaState } from "../../src/challenges/songs/idea-family.js";
import type { FamilyInspection } from "./verify-family.js";

export const all = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));


// Comprobador escrito aparte: toca cada regla a su manera y no usa ninguna función del motor.
export const turn = (n: number) => ((n + 599) % 6) + 1;
export function play(r: SongRule, L: number): number[] {
  const out: number[] = [];
  if (r.kind === "MIRROR") return [...r.half, ...r.half.slice().reverse()];
  if (r.kind === "SELF_COUNT") return [1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6].slice(0, L);
  if (r.kind === "REFRAIN") return [1, 1, 2, 1, 2, 3, 1, 2, 3, 4, 1, 2].slice(0, L);
  if (r.kind === "COUNT_UP") { for (let n = r.start; out.length < L; n++) out.push(...Array<number>(n).fill(n)); return out.slice(0, L); }
  for (let i = 0; i < L; i++) {
    if (r.kind === "REPEAT") out.push(r.group[i % r.group.length]!);
    if (r.kind === "STEP") out.push(i ? out[i - 1]! + r.step : r.start);
    if (r.kind === "ROTATE") out.push([...r.group, r.group[1], r.group[2], r.group[0], r.group[2], r.group[0], r.group[1]][i % 9]!);
    if (r.kind === "INTERLEAVE") out.push(i > 1 ? out[i - 2]! + (i % 2 ? r.stepB : r.stepA) : i ? r.b : r.a);
    if (r.kind === "SUM_WRAP") out.push(i > 1 ? turn(out[i - 1]! + out[i - 2]!) : i ? r.b : r.a);
    if (r.kind === "GROWING_JUMP") out.push(i ? turn(out[i - 1]! + r.jump + i - 1) : r.start);
  }
  return out;
}
export const songs = (c: SongIdeas) => c.cards.map((r) => play(r, c.spots.length));
export const at = (c: SongIdeas, spot: string) => c.spots.flatMap((s, i) => (s === spot ? [i] : []));
export const alive = (c: SongIdeas, heard: readonly number[]) => {
  const ns = songs(c);
  return ns.flatMap((n, k) => (heard.every((i) => n[i] === ns[c.truth]![i]) ? [k] : []));
};
export const known = (c: SongIdeas, s?: IdeaState) => [...at(c, "HEARD"), ...(s?.opened ?? [])];
/** Cuántas voces distintas darían en esa piedra las tarjetas que siguen valiendo. */
export const voices = (c: SongIdeas, i: number, heard = known(c)) => new Set(alive(c, heard).map((k) => songs(c)[k]![i])).size;
export const useful = (c: SongIdeas, heard = known(c)) => {
  const v = at(c, "COVERED").filter((i) => !heard.includes(i)).map((i) => ({ i, n: voices(c, i, heard) }));
  const top = Math.max(1, ...v.map((x) => x.n));
  return top === 1 ? [] : v.filter((x) => x.n === top).map((x) => x.i);
};
export const toFill = (c: SongIdeas, s: IdeaState) => (c.finish || !at(c, "COVERED").length ? c.spots.flatMap((k, i) => (k === "MISSING" || (k === "COVERED" && !s.opened.includes(i)) ? [i] : [])) : []);
export const done = (c: SongIdeas, s: IdeaState) => alive(c, known(c, s)).join() === String(c.truth)
  && s.struck.slice().sort().join() === c.cards.flatMap((_, k) => (k === c.truth ? [] : [k])).join()
  && toFill(c, s).every((i) => s.slots[i] === songs(c)[c.truth]![i]);

export const pickFrom = <T,>(xs: readonly T[], r: () => number) => xs[Math.floor(r() * xs.length)]!;
export const ideaInspection: FamilyInspection<SongIdeas, IdeaState, IdeaAction> = {
  actions: (c) => [
    ...c.cards.flatMap((_, card): IdeaAction[] => [{ kind: "strike", card }, { kind: "unstrike", card }]),
    ...c.spots.flatMap((k, index): IdeaAction[] => [
      { kind: "open", index }, ...(k === "HEARD" || k === "BROKEN" ? [] : [...all(6, (n): IdeaAction => ({ kind: "place", index, stone: (n + 1) as Stone })), { kind: "clear", index } as const]),
    ]),
    { kind: "cannot-know" }, { kind: "submit" },
  ],
  key: (_c, s) => `${s.struck}|${s.opened}|${s.slots.map((x) => x ?? 0).join("")}|${s.hintLevel}${s.won}`,
  positionKey: (_c, s) => `${s.struck}|${s.opened}|${s.slots.map((x) => x ?? 0).join("")}|${s.won}`,
  won: (_c, s) => s.won,
  validCompletion: (c, s, a) => (a.kind === "cannot-know" ? c.unknowable && alive(c, known(c, s)).length > 1 && !useful(c, known(c, s)).length : a.kind === "submit" && done(c, s)),
  // Al azar, pero entendiendo el gesto: destapa, deja una tarjeta y rellena.
  firstAttempt: (c, r) => {
    const covered = at(c, "COVERED"), keep = Math.floor(r() * c.cards.length), out: IdeaAction[] = [];
    if (c.unknowable && Math.floor(r() * (covered.length + 1)) === 0) return [{ kind: "cannot-know" }];
    if (covered.length) out.push({ kind: "open", index: pickFrom(covered, r) });
    if (c.level === 26 || c.level === 30) out.push({ kind: "open", index: pickFrom(covered, r) });
    out.push(...c.cards.flatMap((_, card): IdeaAction[] => (card === keep ? [] : [{ kind: "strike", card }])));
    if (c.finish || !covered.length) out.push(...c.spots.flatMap((k, index): IdeaAction[] => (k === "MISSING" || k === "COVERED" ? [{ kind: "place", index, stone: (Math.floor(r() * 6) + 1) as Stone }] : [])));
    return [...out, { kind: "submit" }];
  },
  check: {kind: "submit"},
  hintAction: { kind: "hint" },
  // AC-193: la pista de nivel 2 dice qué tocar; aquí se traduce a la jugada exacta.
  follow: (c, _s, target) => {
    if (target === "cannot-know") return [{ kind: "cannot-know" }];
    if (target === "submit") return [{ kind: "submit" }];
    const parts = target.split(":"), what = parts[0], index = Number(parts[parts.length - 1]);
    if (!Number.isInteger(index) || index < 0) return [];
    if (what === "open") return [{ kind: "open", index }];
    if (what === "strike") return [{ kind: "strike", card: index }];
    if (what === "unstrike") return [{ kind: "unstrike", card: index }];
    if (what === "slot") return [{ kind: "place", index, stone: songs(c)[c.truth]![index]! }];
    return [];
  },
  hintTarget: (c, s, level) => {
    if (level === 1) return "cards";
    const heard = known(c, s), left = alive(c, heard);
    if (left.length > 1) {
      const u = useful(c, heard);
      if (!u.length) return "cannot-know";
      const t = ideaFamily.hint(c, { ...s, hintLevel: 2 })!.target;
      return u.some((i) => t === `open:stone:${i}`) ? t : "ayuda imposible";
    }
    if (s.struck.includes(c.truth)) return `unstrike:card:${c.truth}`;
    const card = c.cards.findIndex((_, k) => k !== c.truth && !s.struck.includes(k));
    if (card >= 0) return `strike:card:${card}`;
    const stone = toFill(c, s).find((i) => s.slots[i] !== songs(c)[c.truth]![i]);
    return stone === undefined ? "submit" : `slot:stone:${stone}`;
  },
};
