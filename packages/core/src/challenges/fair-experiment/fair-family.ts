import { checkGenerationInput, type ChallengeFamily, type ChallengeHint } from "../challenge-family.js";
import { compareConditions, type ExperimentCondition, type ExperimentSettings } from "./compare-conditions.js";
import { ROWS, type FairRow } from "./fair-rows.js";

export const FAIR_CONDITIONS: readonly ExperimentCondition[] = [
  { id: "agua", options: ["poco", "mucho"] },
  { id: "luz", options: ["sombra", "sol"] },
  { id: "maceta", options: ["roja", "azul"] },
  { id: "sitio", options: ["ventana", "estante"] },
];

/** Lo que influye y hacia dónde empuja, como dato del caso y no escondido en el código. */
export type WorldRule = Readonly<{ influential: readonly string[]; grows: Readonly<Record<string, string>> }>;
export const WORLD_RULE: WorldRule = { influential: ["agua", "luz"], grows: { agua: "mucho", luz: "sol" } };

export const CLAIMS = ["A", "B", "iguales", "no se sabe"] as const;
export type Claim = (typeof CLAIMS)[number];
export type Conclusion = Readonly<{ growth: Claim; attribution: string | "nada" | "no se sabe" }>;

export type FairAsk = Readonly<{ changed: readonly string[]; conclusion: Conclusion; why: boolean }>;
export type FairRound = Readonly<{ open: Readonly<{ a: ExperimentSettings; b: ExperimentSettings }>; ask: FairAsk }>;
export type FairCase = Readonly<{ level: number; available: readonly string[]; predict: boolean; rounds: readonly FairRound[] }>;
export type FairState = Readonly<{
  round: number;
  a: ExperimentSettings;
  b: ExperimentSettings;
  claim: Claim | null;
  why: string | null;
  ran: boolean;
  done: boolean;
  help: 0 | 1 | 2;
}>;
export type FairAction =
  | { kind: "set"; pot: "a" | "b"; id: string; value: string }
  | { kind: "claim"; claim: Claim; why?: string }
  | { kind: "run" } | { kind: "hint" };

/** Qué se puede concluir del par, con la regla del mundo del caso. Sin magnitudes, dos causas opuestas no se resuelven. */
export function conclude(rule: WorldRule, a: ExperimentSettings, b: ExperimentSettings): Conclusion {
  const pushes = new Set<"A" | "B">();
  const causes: string[] = [];
  for (const id of rule.influential) {
    if (a[id] === b[id]) continue;
    causes.push(id);
    pushes.add(b[id] === rule.grows[id] ? "B" : "A");
  }
  const growth: Claim = pushes.size === 0 ? "iguales" : pushes.size === 1 ? [...pushes][0]! : "no se sabe";
  const attribution = causes.length === 0 ? "nada" : causes.length === 1 ? causes[0]! : "no se sabe";
  return { growth, attribution };
}

const sameConclusion = (x: Conclusion, y: Conclusion) => x.growth === y.growth && x.attribution === y.attribution;
const clone = (s: ExperimentSettings): ExperimentSettings => ({ ...s });
const roundOf = (c: FairCase, s: FairState): FairRound => c.rounds[s.round]!;
const kindOf = (changed: readonly string[]) => (changed.length === 0 ? "unchanged" : changed.length === 1 ? "one-difference" : "confounded");

/** La ronda está resuelta: el par cumple lo que se pide y, en predecir, la respuesta es la que se defiende. */
export function roundMeets(c: FairCase, round: FairRound, a: ExperimentSettings, b: ExperimentSettings, claim: Claim | null, why: string | null = null): boolean {
  const comparison = compareConditions(FAIR_CONDITIONS, a, b);
  const conclusion = conclude(WORLD_RULE, a, b);
  const structural = comparison.kind === kindOf(round.ask.changed) && [...comparison.changed].join() === round.ask.changed.join();
  if (!structural || !sameConclusion(conclusion, round.ask.conclusion)) return false;
  if (!c.predict) return true;
  if (claim !== round.ask.conclusion.growth) return false;
  return round.ask.why ? why === round.ask.conclusion.attribution : true;
}

function parseSettings(value: unknown): ExperimentSettings {
  if (!value || typeof value !== "object") throw new TypeError("fair-experiment.settings");
  const settings = value as Record<string, unknown>;
  for (const condition of FAIR_CONDITIONS) {
    const option = settings[condition.id];
    if (typeof option !== "string" || !condition.options.includes(option)) throw new TypeError("fair-experiment.settings");
  }
  return settings as ExperimentSettings;
}

function parseCase(raw: unknown): FairCase {
  if (!raw || typeof raw !== "object") throw new TypeError("fair-experiment.case");
  const { level, available, predict, rounds } = raw as Record<string, unknown>;
  if (typeof level !== "number" || !Number.isSafeInteger(level) || level < 1 || level > 100) throw new TypeError("fair-experiment.level");
  if (typeof predict !== "boolean") throw new TypeError("fair-experiment.predict");
  if (!Array.isArray(available) || !available.every((id) => FAIR_CONDITIONS.some((c) => c.id === id))) throw new TypeError("fair-experiment.available");
  if (!Array.isArray(rounds) || rounds.length === 0 || rounds.length > 3) throw new TypeError("fair-experiment.rounds");
  const parsed: FairRound[] = rounds.map((rawRound) => {
    if (!rawRound || typeof rawRound !== "object") throw new TypeError("fair-experiment.round");
    const { open, ask } = rawRound as Record<string, unknown>;
    if (!open || typeof open !== "object" || !ask || typeof ask !== "object") throw new TypeError("fair-experiment.round");
    const opening = open as Record<string, unknown>;
    const wanted = ask as Record<string, unknown>;
    const { changed, conclusion, why } = wanted;
    if (!Array.isArray(changed) || !changed.every((id) => typeof id === "string")) throw new TypeError("fair-experiment.ask");
    if (!conclusion || typeof conclusion !== "object" || typeof why !== "boolean") throw new TypeError("fair-experiment.ask");
    const said = conclusion as Record<string, unknown>;
    if (!CLAIMS.includes(said.growth as Claim) || typeof said.attribution !== "string") throw new TypeError("fair-experiment.ask");
    return {
      open: { a: parseSettings(opening.a), b: parseSettings(opening.b) },
      ask: { changed, conclusion: { growth: said.growth as Claim, attribution: said.attribution }, why },
    };
  });
  return { level, available, predict, rounds: parsed };
}

/** Semilla determinista y pequeña: el generador no usa reloj ni azar global. */
function pick(seed: number, level: number, salt: number): number {
  let value = (seed ^ (level * 0x9e3779b1) ^ (salt * 0x85ebca6b)) >>> 0;
  value ^= value >>> 15;
  value = Math.imul(value, 0x2545f491) >>> 0;
  value ^= value >>> 13;
  return value >>> 0;
}

const BASE: ExperimentSettings = { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" };
const other = (id: string, value: string) => FAIR_CONDITIONS.find((c) => c.id === id)!.options.find((o) => o !== value)!;
const jitter = (settings: ExperimentSettings, seed: number, level: number, salt: number): ExperimentSettings => ({
  ...settings,
  maceta: pick(seed, level, salt) % 2 === 0 ? "roja" : "azul",
  sitio: pick(seed, level, salt + 1) % 2 === 0 ? "ventana" : "estante",
});

/** El par que cumple la fila: los dos valores que pide, con las condiciones que no influyen como vengan. */
function targetOf(row: FairRow, seed: number, level: number, salt: number): { a: ExperimentSettings; b: ExperimentSettings } {
  const base = jitter(BASE, seed, level, salt);
  const a = { ...base }, b = { ...base };
  for (const id of row.ask.changed) {
    if (row.ask.growth === "A") { a[id] = FAIR_CONDITIONS.find((c) => c.id === id)!.options[1]!; b[id] = FAIR_CONDITIONS.find((c) => c.id === id)!.options[0]!; }
    else if (row.ask.growth === "B") { b[id] = FAIR_CONDITIONS.find((c) => c.id === id)!.options[1]!; a[id] = FAIR_CONDITIONS.find((c) => c.id === id)!.options[0]!; }
    else { a[id] = FAIR_CONDITIONS.find((c) => c.id === id)!.options[1]!; b[id] = FAIR_CONDITIONS.find((c) => c.id === id)!.options[1]!; }
  }
  return { a, b };
}

/** Abrir con una palanca mal puesta: el nivel nunca se abre resuelto (AC-191). */
function openFor(row: FairRow, target: { a: ExperimentSettings; b: ExperimentSettings }, seed: number, level: number, salt: number): { a: ExperimentSettings; b: ExperimentSettings } {
  if (row.ask.changed.length === 0) {
    // El encargo es «que sean iguales»: se abre con una diferencia que hay que quitar.
    const id = row.available[pick(seed, level, salt) % row.available.length]!;
    const pot = pick(seed, level, salt + 3) % 2 === 0 ? "a" : "b";
    const wrong = other(id, target[pot][id]!);
    return pot === "a" ? { a: { ...target.a, [id]: wrong }, b: { ...target.b } } : { a: { ...target.a }, b: { ...target.b, [id]: wrong } };
  }
  // El encargo pide una diferencia: se abre con las dos macetas iguales en esas palancas (AC-191).
  const a = { ...target.a }, b = { ...target.b };
  for (const id of row.ask.changed) { a[id] = target.a[id]!; b[id] = target.a[id]!; }
  return { a, b };
}

/** Un par de predecir con la conclusión pedida, para que las cuatro respuestas entren en el nivel. */
function predictPair(row: FairRow, growth: Claim, seed: number, level: number, salt: number): { a: ExperimentSettings; b: ExperimentSettings } {
  const base = jitter(BASE, seed, level, salt);
  if (growth === "iguales") return { a: { ...base }, b: { ...base } };
  if (growth === "no se sabe") return { a: { ...base, agua: "mucho" }, b: { ...base, luz: "sol" } };
  const id = row.ask.changed.find((x) => WORLD_RULE.influential.includes(x)) ?? "agua";
  const condition = FAIR_CONDITIONS.find((c) => c.id === id)!;
  const [low, high] = condition.options as [string, string];
  return growth === "A" ? { a: { ...base, [id]: high }, b: { ...base, [id]: low } } : { a: { ...base, [id]: low }, b: { ...base, [id]: high } };
}

const askFromPair = (pair: { a: ExperimentSettings; b: ExperimentSettings }, why: boolean): FairAsk => {
  const comparison = compareConditions(FAIR_CONDITIONS, pair.a, pair.b);
  return { changed: [...comparison.changed], conclusion: conclude(WORLD_RULE, pair.a, pair.b), why };
};

const askOf = (row: FairRow): FairAsk => ({
  changed: [...row.ask.changed],
  conclusion: { growth: row.ask.growth as Claim, attribution: row.ask.attribution },
  why: row.ask.why,
});

const roundsFor = (row: FairRow, seed: number, level: number): FairRound[] => {
  const rounds: FairRound[] = [];
  if (row.predict) {
    // Dos casos seguidos con respuestas distintas, y las cuatro respuestas repartidas.
    const order: Claim[] = ["A", "B", "iguales", "no se sabe"];
    const start = pick(seed, level, 7) % order.length;
    for (let index = 0; index < 2; index++) {
      const growth = order[(start + index) % order.length]!;
      const pair = predictPair(row, growth, seed, level, 40 + index);
      rounds.push({ open: pair, ask: askFromPair(pair, row.ask.why) });
    }
    return rounds;
  }
  // Tres casos seguidos: cada uno abre con una palanca mal puesta distinta.
  for (let index = 0; index < 3; index++) {
    const target = targetOf(row, seed, level, 50 + index);
    rounds.push({ open: openFor(row, target, seed, level, 60 + index), ask: askOf(row) });
  }
  return rounds;
};

export const fairExperimentFamily: ChallengeFamily<FairCase, FairState, FairAction> = {
  id: "fair-experiment",
  levels: 30,
  parseCase,
  generate(seed, level) {
    checkGenerationInput(seed, level, 30);
    const row = ROWS[level - 1]!;
    return { level, available: [...row.available], predict: row.predict, rounds: roundsFor(row, seed, level) };
  },
  start: (c) => ({ round: 0, a: clone(c.rounds[0]!.open.a), b: clone(c.rounds[0]!.open.b), claim: null, why: null, ran: false, done: false, help: 0 }),
  step(c, s, action) {
    if (s.done) return { state: s, effects: ["done"] };
    const current = roundOf(c, s);
    if (action.kind === "hint") return { state: { ...s, help: s.help === 0 ? 1 : 2 }, effects: ["hint"] };
    if (action.kind === "set") {
      if (c.predict || !c.available.includes(action.id)) return { state: s, effects: ["rejected"] };
      const condition = FAIR_CONDITIONS.find((x) => x.id === action.id)!;
      if (!condition.options.includes(action.value)) return { state: s, effects: ["rejected"] };
      return {
        state: { ...s, a: action.pot === "a" ? { ...s.a, [action.id]: action.value } : s.a, b: action.pot === "b" ? { ...s.b, [action.id]: action.value } : s.b, ran: false, help: 0 },
        effects: ["set"],
      };
    }
    if (action.kind === "claim") {
      if (!c.predict) return { state: s, effects: ["rejected"] };
      return { state: { ...s, claim: action.claim, why: action.why ?? null, help: 0 }, effects: ["claim"] };
    }
    if (!roundMeets(c, current, s.a, s.b, s.claim, s.why)) return { state: { ...s, ran: true, help: 0 }, effects: ["wrong"] };
    const next = s.round + 1;
    if (next >= c.rounds.length) return { state: { ...s, ran: true, done: true, help: 0 }, effects: ["won"] };
    const following = c.rounds[next]!;
    return { state: { round: next, a: clone(following.open.a), b: clone(following.open.b), claim: null, why: null, ran: false, done: false, help: 0 }, effects: ["next"] };
  },
  solve(c) {
    const actions: FairAction[] = [];
    for (const round of c.rounds) {
      if (c.predict) {
        actions.push({ kind: "claim", claim: round.ask.conclusion.growth, why: round.ask.conclusion.attribution });
      } else {
        const target = targetOfRow(c.level, round);
        for (const pot of ["a", "b"] as const) {
          for (const id of c.available) {
            if (round.open[pot][id] !== target[pot][id]) actions.push({ kind: "set", pot, id, value: target[pot][id]! });
          }
        }
      }
      actions.push({ kind: "run" });
    }
    return actions;
  },
  hint(c, s): ChallengeHint | null {
    if (s.done) return null;
    const current = roundOf(c, s);
    if (c.predict) {
      if (s.claim === null) return { level: s.help === 0 ? 1 : 2, target: s.help === 0 ? "responde" : current.ask.conclusion.growth };
      if (current.ask.why && s.why === null) return { level: s.help === 0 ? 1 : 2, target: s.help === 0 ? "di por qué" : current.ask.conclusion.attribution };
      return { level: s.help === 0 ? 1 : 2, target: "pasa los días" };
    }
    const target = targetOfRow(c.level, current);
    const pending = (["a", "b"] as const).flatMap((pot) => c.available.filter((id) => s[pot][id] !== target[pot][id]).map((id) => ({ pot, id })));
    if (!pending.length) return { level: s.help === 0 ? 1 : 2, target: "pasa los días" };
    const first = pending[0]!;
    return { level: s.help === 0 ? 1 : 2, target: s.help === 0 ? first.id : target[first.pot][first.id]! };
  },
};

/** El par que cumple la ronda: se busca entre los valores posibles, con la estructura de la fila. */
function targetOfRow(level: number, round: FairRound): { a: ExperimentSettings; b: ExperimentSettings } {
  const row = ROWS[level - 1]!;
  const values = FAIR_CONDITIONS.map((condition) => condition.options);
  const all = (index: number, acc: ExperimentSettings[]): ExperimentSettings[] =>
    index === FAIR_CONDITIONS.length ? acc : all(index + 1, acc.flatMap((settings) => values[index]!.map((value) => ({ ...settings, [FAIR_CONDITIONS[index]!.id]: value }))));
  const candidates = all(0, [{}]);
  const kind = kindOf(round.ask.changed);
  for (const a of candidates) for (const b of candidates) {
    const comparison = compareConditions(FAIR_CONDITIONS, a, b);
    const conclusion = conclude(WORLD_RULE, a, b);
    if (comparison.kind === kind && [...comparison.changed].join() === round.ask.changed.join() && sameConclusion(conclusion, round.ask.conclusion)) return { a, b };
  }
  throw new Error(`fair-experiment.unsolvable:${row.level}`);
}
