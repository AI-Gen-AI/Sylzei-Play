import { TEACH_FEATURES, type TeachCase, type TeachFeature, type TeachPiece } from "@sylzei/content-schemas";
import { seededRandom } from "../../songs/song-engine.js";
import { homeTray, ideasLeft, predict, teachSolutions, type TeachSorted } from "./teach-machine.js";

type Range = readonly [min: number, max: number];
interface Common {
  readonly target: readonly TeachFeature[];
  /** Cuántos valores tiene cada rasgo que cambia. */
  readonly values: Partial<Record<TeachFeature, 2 | 3>>;
  readonly n: number;
}
interface Teach extends Common {
  readonly mode: "TEACH";
  readonly slots: 2 | 3;
  /** Parejas que solo se diferencian en lo que importa. */
  readonly twins: Range;
  /** Parejas que se diferencian en eso y en otra cosa más. */
  readonly traps?: Range;
  readonly solutions: Range;
}
interface Predict extends Common {
  readonly mode: "PREDICT";
  readonly examples: 2 | 3;
  readonly shown: 0 | 1 | 2;
  /** Ideas que dejan los ejemplos, e ideas que quedan tras ver las piezas ya colocadas. */
  readonly first: Range;
  readonly last: Range;
  /** Piezas de las que no se puede saber nada. */
  readonly unknown: Range;
  /** La máquina aprendió mal, y se nota en alguna pieza. */
  readonly wrong: boolean;
  readonly newColor?: boolean;
}
type Recipe = Teach | Predict | (Common & { readonly mode: "SPOT" });

const four = { shape: 2, color: 2, hole: 2, size: 2 } as const, five = { ...four, mark: 2 } as const;
const ANY: readonly TeachFeature[] = ["shape", "color", "hole", "size"], one: Range = [1, 1], none: Range = [0, 0];
const teach = (o: Omit<Teach, "mode">): Teach => ({ mode: "TEACH", ...o });
const guess = (o: Omit<Predict, "mode">): Predict => ({ mode: "PREDICT", ...o });

/** La tabla de docs/specs/v0.7/niveles.md, nivel a nivel. */
const RECIPES: readonly Recipe[] = [
  teach({ target: ["shape"], values: { shape: 2, color: 2 }, n: 4, slots: 2, twins: [2, 2], solutions: [2, 2] }),
  teach({ target: ["shape"], values: { shape: 2, color: 2, hole: 2 }, n: 6, slots: 2, twins: [2, 2], solutions: [2, 2] }),
  teach({ target: ["shape"], values: four, n: 6, slots: 2, twins: one, traps: [2, 2], solutions: one }),
  teach({ target: ["shape"], values: four, n: 6, slots: 2, twins: one, traps: [3, 3], solutions: one }),
  teach({ target: ["hole"], values: four, n: 6, slots: 2, twins: one, traps: [4, 4], solutions: one }),
  teach({ target: ["size"], values: four, n: 6, slots: 2, twins: one, traps: [5, 5], solutions: one }),
  { mode: "SPOT", target: ANY, values: four, n: 6 },
  teach({ target: ["shape"], values: four, n: 6, slots: 3, twins: none, solutions: [2, 2] }),
  teach({ target: ["color"], values: four, n: 7, slots: 3, twins: none, solutions: [3, 3] }),
  teach({ target: ANY, values: four, n: 7, slots: 3, twins: none, solutions: [3, 3] }),

  teach({ target: ["shape", "hole", "size"], values: { shape: 2, color: 3, hole: 2, size: 2 }, n: 6, slots: 2, twins: one, solutions: one }),
  teach({ target: ["shape", "hole"], values: { shape: 2, color: 3, hole: 2, mark: 2 }, n: 6, slots: 2, twins: one, traps: [2, 5], solutions: one }),
  teach({ target: ["mark"], values: { shape: 2, color: 3, size: 2, mark: 2 }, n: 6, slots: 2, twins: one, traps: [2, 5], solutions: one }),
  teach({ target: ["shape", "hole", "size", "mark"], values: { ...five, color: 3 }, n: 8, slots: 2, twins: one, traps: [0, 3], solutions: one }),
  teach({ target: ["shape", "hole", "size", "mark"], values: { ...five, color: 3 }, n: 8, slots: 2, twins: one, traps: [4, 4], solutions: one }),
  teach({ target: ["hole", "size", "mark"], values: { ...five, shape: 3, color: 3 }, n: 8, slots: 2, twins: one, traps: [4, 7], solutions: one }),
  teach({ target: ["shape", "hole", "size"], values: { shape: 2, color: 3, hole: 2, size: 2 }, n: 8, slots: 3, twins: none, solutions: [1, 3] }),
  teach({ target: [...ANY, "mark"], values: five, n: 8, slots: 3, twins: none, solutions: [2, 4] }),
  teach({ target: ["shape", "hole", "size", "mark"], values: { ...five, color: 3 }, n: 8, slots: 3, twins: none, solutions: [2, 2] }),
  teach({ target: ["shape", "hole", "size", "mark"], values: { ...five, color: 3 }, n: 8, slots: 3, twins: none, solutions: one }),

  guess({ target: ["shape", "color"], values: { shape: 2, color: 2, hole: 2 }, n: 3, examples: 2, shown: 0, first: one, last: one, unknown: none, wrong: false }),
  guess({ target: ["shape", "color"], values: { shape: 2, color: 2, hole: 2 }, n: 3, examples: 2, shown: 1, first: [2, 2], last: one, unknown: none, wrong: true }),
  guess({ target: ANY, values: four, n: 3, examples: 2, shown: 1, first: [2, 2], last: one, unknown: none, wrong: true }),
  guess({ target: ANY, values: four, n: 3, examples: 2, shown: 1, first: [3, 3], last: one, unknown: none, wrong: true }),
  guess({ target: ANY, values: four, n: 3, examples: 2, shown: 2, first: [3, 4], last: one, unknown: none, wrong: true }),
  guess({ target: ANY, values: four, n: 3, examples: 2, shown: 1, first: [3, 4], last: [2, 2], unknown: [1, 2], wrong: false }),
  guess({ target: ["shape", "hole", "size"], values: { shape: 2, color: 3, hole: 2, size: 2 }, n: 3, examples: 2, shown: 1, first: [3, 4], last: [1, 3], unknown: [1, 2], wrong: false, newColor: true }),
  guess({ target: ANY, values: four, n: 4, examples: 2, shown: 1, first: [3, 4], last: [2, 2], unknown: [1, 2], wrong: false }),
  guess({ target: [...ANY, "mark"], values: five, n: 4, examples: 2, shown: 1, first: [4, 5], last: [2, 3], unknown: [1, 3], wrong: false }),
  guess({ target: ["shape", "hole", "size", "mark"], values: { ...five, color: 3 }, n: 4, examples: 2, shown: 2, first: [5, 5], last: [2, 3], unknown: [1, 2], wrong: true }),
];
export const TEACH_LEVELS = RECIPES.length;

const inside = (n: number, [min, max]: Range) => n >= min && n <= max;
const key = (p: TeachPiece) => TEACH_FEATURES.map((f) => p[f]).join("");
const differences = (a: TeachPiece, b: TeachPiece) => TEACH_FEATURES.filter((f) => a[f] !== b[f]).length;
export const pairsApart = (pieces: readonly TeachPiece[], target: TeachFeature, by: number) =>
  pieces.reduce((n, a) => n + (a[target] === 0 ? pieces.filter((b) => b[target] !== 0 && differences(a, b) === by).length : 0), 0);

/** Un caso del nivel. Prueba combinaciones hasta dar con una que cumpla la receta: siempre las mismas para la misma semilla. */
export function generateTeach(seed: number, level: number): TeachCase {
  const recipe = RECIPES[level - 1]!, random = seededRandom((seed ^ Math.imul(level, 0x9e3779b1)) >>> 0);
  const below = (n: number) => Math.floor(random() * n);
  const pick = <T>(xs: readonly T[]) => xs[below(xs.length)]!;
  const shuffle = <T>(xs: readonly T[]) => {
    const out = xs.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = below(i + 1); [out[i], out[j]] = [out[j]!, out[i]!]; }
    return out;
  };
  const varied = TEACH_FEATURES.filter((f) => recipe.values[f]);
  const target = pick(recipe.target);
  // Revueltos: si la regla fuera siempre la última, la pantalla la delataría.
  const features = shuffle(varied);
  const base = { target, features };
  const piece = (fixed: Partial<TeachPiece> = {}) =>
    ({ ...Object.fromEntries(TEACH_FEATURES.map((f) => [f, recipe.values[f] ? below(recipe.values[f]!) : 0])), ...fixed }) as TeachPiece;
  const fresh = (n: number, used: Set<string>, make: (i: number) => TeachPiece) => {
    const out: TeachPiece[] = [];
    for (let i = 0; out.length < n; ) {
      const p = make(i);
      if (used.has(key(p))) continue;
      used.add(key(p)); out.push(p); i++;
    }
    return out;
  };
  const allVary = (ps: readonly TeachPiece[]) => varied.every((f) => new Set(ps.map((p) => p[f])).size === recipe.values[f]);

  for (let attempt = 0; attempt < 200_000; attempt++) {
    if (recipe.mode !== "PREDICT") {
      const pieces = shuffle(fresh(recipe.n, new Set(), (i) => piece({ [target]: i % 2 })));
      if (!allVary(pieces)) continue;
      if (recipe.mode === "SPOT") {
        const bad = below(pieces.length);
        return { mode: "SPOT", ...base, pieces, trays: pieces.map((p, i) => ((p[target] === 0) !== (i === bad) ? "LEFT" : "RIGHT")) };
      }
      if (!inside(pairsApart(pieces, target, 1), recipe.twins)) continue;
      if (recipe.traps && !inside(pairsApart(pieces, target, 2), recipe.traps)) continue;
      const c = { mode: "TEACH", ...base, pieces, slots: recipe.slots } as const;
      if (inside(teachSolutions(c).length, recipe.solutions)) return c;
      continue;
    }
    const used = new Set<string>();
    // Los dos primeros ejemplos se diferencian justo en las ideas que tienen que quedar vivas.
    const alive = recipe.first[0] + below(Math.min(recipe.first[1], features.length) - recipe.first[0] + 1);
    const rivals = features.filter((f) => f !== target), apart = new Set<TeachFeature>([target, ...shuffle(rivals).slice(0, alive - 1)]);
    const a = piece({ [target]: 0 });
    const b = Object.fromEntries(TEACH_FEATURES.map((f) => [f, !apart.has(f) ? a[f] : f === target ? 1 : (a[f] + 1 + below(recipe.values[f]! - 1)) % recipe.values[f]!])) as TeachPiece;
    used.add(key(a)); used.add(key(b));
    const examples: TeachSorted[] = [a, b, ...fresh(recipe.examples - 2, used, () => piece())].map((p) => ({ piece: p, tray: homeTray(p, target) }));
    const ideas = ideasLeft(features, examples);
    if (!inside(ideas.length, recipe.first)) continue;
    const mind = recipe.wrong ? pick(ideas.filter((f) => f !== target)) : pick(ideas);
    if (!mind) continue;
    const shown = fresh(recipe.shown, used, () => piece()).map((p) => ({ piece: p, tray: examples.find((e) => e.piece[mind] === p[mind])?.tray }));
    if (shown.some((s) => !s.tray)) continue;
    const seen = [...examples, ...(shown as TeachSorted[])];
    if (!inside(ideasLeft(features, seen).length, recipe.last)) continue;
    const pieces = fresh(recipe.n, used, () => piece()), answers = pieces.map((p) => predict(features, seen, p));
    // Con dos piezas de muestra, ninguna basta por sí sola para acertarlo todo.
    if (shown.length === 2 && shown.some((s) => pieces.every((p, i) => predict(features, [...examples, s as TeachSorted], p) === answers[i]))) continue;
    const unknown = answers.filter((x) => x === "UNSURE").length, sure = answers.filter((x) => x !== "UNSURE");
    if (!inside(unknown, recipe.unknown) || (sure.length > 1 && new Set(sure).size === 1)) continue;
    if (recipe.wrong !== pieces.some((p, i) => answers[i] !== "UNSURE" && answers[i] !== homeTray(p, target))) continue;
    if (!allVary([...seen.map((s) => s.piece), ...pieces])) continue;
    if (recipe.newColor && !pieces.some((p, i) => !seen.some((s) => s.piece.color === p.color) && answers[i] === "UNSURE" && predict(features.filter((f) => f !== "color"), seen, p) !== "UNSURE")) continue;
    return { mode: "PREDICT", ...base, pieces, examples, shown: shown as TeachSorted[], unsure: recipe.unknown[1] > 0 };
  }
  throw new Error(`teach.no-case: level=${level};seed=${seed}`);
}
