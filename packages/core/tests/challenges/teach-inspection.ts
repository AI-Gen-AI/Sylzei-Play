import type { TeachCase, TeachFeature, TeachPiece, TeachPlace } from "@sylzei/content-schemas";
import { teachFamily, type TeachAction, type TeachState } from "../../src/challenges/teach/teach-family.js";
import type { FamilyInspection } from "./verify-family.js";


// Verificador escrito aparte: no usa ninguna función del motor.
export const FS: TeachFeature[] = ["shape", "color", "hole", "size", "mark"];
type Put = { p: TeachPiece; t: string };
/** Una idea queda descartada si dos piezas con el mismo valor han ido a bandejas distintas. */
export const ideas = (c: TeachCase, seen: Put[]) => c.features.filter((f) => !seen.some((a) => seen.some((b) => a.t !== b.t && a.p[f] === b.p[f])));
export const known = (c: TeachCase): Put[] => (c.mode === "PREDICT" ? [...c.examples, ...c.shown].map((e) => ({ p: e.piece, t: e.tray })) : []);
export const answer = (c: TeachCase, p: TeachPiece): TeachPlace => {
  const seen = known(c), says = new Set(ideas(c, seen).map((f) => seen.find((x) => x.p[f] === p[f])?.t ?? "UNSURE"));
  return says.size === 1 ? ([...says][0] as TeachPlace) : "UNSURE";
};
export const home = (c: TeachCase, p: TeachPiece) => (p[c.target] ? "RIGHT" : "LEFT");
export const good = (c: TeachCase, s: TeachState): boolean => {
  const at = s.placed.map(({ piece, place }) => ({ p: c.pieces[piece]!, t: place }));
  if (c.mode === "TEACH") return at.length === c.slots && at.every((x) => x.t === home(c, x.p)) && ideas(c, at).join() === c.target;
  return c.mode === "PREDICT" && at.length === c.pieces.length && at.every((x) => x.t === answer(c, x.p));
};
export const PLACES: TeachPlace[] = ["LEFT", "RIGHT", "UNSURE"];
export const all = <T,>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
export const shuffled = (n: number, r: () => number) => all(n, (i) => ({ i, k: r() })).sort((a, b) => a.k - b.k).map((x) => x.i);

export const teachInspection: FamilyInspection<TeachCase, TeachState, TeachAction> = {
  actions: (c) => [...c.pieces.flatMap((_, piece) => [...PLACES.map((place): TeachAction => ({ kind: "place", piece, place })), { kind: "remove", piece } as const]), { kind: "check" }],
  key: (_c, s) => JSON.stringify([s.placed, s.won, s.hintLevel]),
  positionKey: (_c, s) => JSON.stringify([s.placed, s.won]),
  won: (_c, s) => s.won,
  validCompletion: (c, s, a) => {
    if (c.mode === "SPOT") return a.kind === "place" && c.trays[a.piece] !== home(c, c.pieces[a.piece]!) && a.place === home(c, c.pieces[a.piece]!);
    return a.kind === "check" && good(c, s);
  },
  // Quien juega al azar entiende el gesto y la regla de las bandejas, pero no piensa qué piezas elegir.
  firstAttempt: (c, r) => {
    const order = shuffled(c.pieces.length, r);
    if (c.mode === "SPOT") return [{ kind: "place", piece: order[0]!, place: c.trays[order[0]!] === "LEFT" ? "RIGHT" : "LEFT" }];
    if (c.mode === "PREDICT") return [...order.map((piece): TeachAction => ({ kind: "place", piece, place: PLACES[Math.floor(r() * (c.unsure ? 3 : 2))]! })), { kind: "check" }];
    return [...order.map((piece): TeachAction => ({ kind: "place", piece, place: home(c, c.pieces[piece]!) as TeachPlace })), { kind: "check" }];
  },
  check: {kind: "check"},
  hintAction: { kind: "hint" },
  follow: (c, _s, target) => {
    if (target === "check") return [{ kind: "check" }];
    const parts = target.split(":"), what = parts[0], piece = Number(parts[parts.length - 1]);
    if (what === "remove") return [{ kind: "remove", piece }];
    if (what !== "piece" || !Number.isInteger(piece) || !c.pieces[piece]) return [];
    const place = c.mode === "PREDICT" ? answer(c, c.pieces[piece]!) : home(c, c.pieces[piece]!);
    return [{ kind: "place", piece, place }];
  },
  hintTarget: (c, s, level) => {
    if (level === 1) return c.mode === "PREDICT" ? "examples" : `feature:${c.target}`;
    if (c.mode === "SPOT") return `piece:${c.trays.findIndex((t, i) => t !== home(c, c.pieces[i]!))}`;
    if (good(c, s)) return "check";
    if (c.mode === "PREDICT") return `piece:${c.pieces.findIndex((p, i) => s.placed.find((x) => x.piece === i)?.place !== answer(c, p))}`;
    // Aquí valen varias; que lleve al final se comprueba aparte. Solo se exige que sea una jugada que cambie algo.
    const t = teachFamily.hint(c, { ...s, hintLevel: 2 })!.target, n = Number(t.split(":").pop()), on = s.placed.some((x) => x.piece === n);
    return t === (on ? `remove:piece:${n}` : `piece:${n}`) ? t : "ayuda imposible";
  },
};
