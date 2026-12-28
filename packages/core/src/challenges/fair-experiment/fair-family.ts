import { checkGenerationInput, type ChallengeFamily, type ChallengeHint } from "../challenge-family.js";
import { compareConditions, type ConditionComparison, type ExperimentCondition, type ExperimentSettings } from "./compare-conditions.js";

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

export type FairAsk = Readonly<{ kind: ConditionComparison["kind"]; changed: readonly string[]; conclusion: Conclusion }>;
export type FairRound = Readonly<{ open: Readonly<{ a: ExperimentSettings; b: ExperimentSettings }>; ask: FairAsk }>;

/** Un caso lleva las rondas que pide la regla: con dos respuestas, tres; con cuatro, dos. */
export type FairCase = Readonly<{ level: number; available: readonly string[]; predict: boolean; rounds: readonly FairRound[] }>;
export type FairState = Readonly<{
  round: number;
  a: ExperimentSettings;
  b: ExperimentSettings;
  claim: Claim | null;
  ran: boolean;
  done: boolean;
  help: 0 | 1 | 2;
}>;
export type FairAction = { kind: "set"; pot: "a" | "b"; id: string; value: string } | { kind: "claim"; claim: Claim }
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

/** La ronda está resuelta: el par cumple lo que se pide y, en predecir, la respuesta es la que se defiende. */
export function roundMeets(c: FairCase, round: FairRound, a: ExperimentSettings, b: ExperimentSettings, claim: Claim | null): boolean {
  const comparison = compareConditions(FAIR_CONDITIONS, a, b);
  const conclusion = conclude(WORLD_RULE, a, b);
  const structural = comparison.kind === round.ask.kind && [...comparison.changed].join() === round.ask.changed.join();
  if (!structural || !sameConclusion(conclusion, round.ask.conclusion)) return false;
  return c.predict ? claim === round.ask.conclusion.growth : true;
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
    const { kind, changed, conclusion } = wanted;
    if (kind !== "unchanged" && kind !== "one-difference" && kind !== "confounded") throw new TypeError("fair-experiment.ask");
    if (!Array.isArray(changed) || !changed.every((id) => typeof id === "string")) throw new TypeError("fair-experiment.ask");
    if (!conclusion || typeof conclusion !== "object") throw new TypeError("fair-experiment.ask");
    const said = conclusion as Record<string, unknown>;
    if (!CLAIMS.includes(said.growth as Claim) || typeof said.attribution !== "string") throw new TypeError("fair-experiment.ask");
    return {
      open: { a: parseSettings(opening.a), b: parseSettings(opening.b) },
      ask: { kind, changed, conclusion: { growth: said.growth as Claim, attribution: said.attribution } },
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
  return value;
}

const BASE: ExperimentSettings = { agua: "poco", luz: "sombra", maceta: "roja", sitio: "ventana" };

/** La estructura de cada nivel: qué palancas hay y qué se estrena. La respuesta la decide el caso. */
type LevelSpec = Readonly<{ available: readonly string[]; predict?: boolean; build: (side: "A" | "B", picker: (n: number) => number) => FairRound }>;

const pair = (winner: "A" | "B", influential: readonly string[], extra: Partial<ExperimentSettings> = {}): { a: ExperimentSettings; b: ExperimentSettings } => {
  const grown: Record<string, string> = Object.assign({}, BASE, extra);
  const other: Record<string, string> = Object.assign({}, BASE, extra);
  for (const id of influential) {
    const condition = FAIR_CONDITIONS.find((c) => c.id === id)!;
    const [low, high] = condition.options as [string, string];
    grown[id] = high;
    other[id] = low;
  }
  return winner === "A" ? { a: grown, b: other } : { a: other, b: grown };
};

const round = (a: ExperimentSettings, b: ExperimentSettings): FairRound => {
  const comparison = compareConditions(FAIR_CONDITIONS, a, b);
  return { open: { a, b }, ask: { kind: comparison.kind, changed: [...comparison.changed], conclusion: conclude(WORLD_RULE, a, b) } };
};

const LEVELS: readonly LevelSpec[] = [
  // Tramo 1 · cambiar una sola cosa.
  { available: ["agua"], build: (side) => round(...Object.values(pair(side, ["agua"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz"], build: (side) => round(...Object.values(pair(side, ["luz"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua"], build: (side) => round(...Object.values(pair(side, ["agua"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz"], build: (side) => round(...Object.values(pair(side, ["agua"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz"], build: (side) => round(...Object.values(pair(side, ["luz"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz"], build: (side) => round(...Object.values(pair(side, ["agua"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz"], build: (side) => round(...Object.values(pair(side, ["agua", "luz"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz"], build: (side, picker) => (picker(2) % 2 === 0
    ? round(...Object.values(pair(side, ["agua"])) as [ExperimentSettings, ExperimentSettings])
    : round({ ...BASE, agua: "mucho" }, { ...BASE, luz: "sol" })) },
  { available: ["agua", "luz"], build: (side, picker) => (picker(3) % 2 === 0
    ? round({ ...BASE, luz: "sol" }, { ...BASE, agua: "mucho" })
    : round(...Object.values(pair(side, ["luz"])) as [ExperimentSettings, ExperimentSettings])) },
  { available: ["agua", "luz"], build: (side) => round(...Object.values(pair(side, ["agua", "luz"])) as [ExperimentSettings, ExperimentSettings]) },
  // Tramo 2 · condiciones que no influyen.
  { available: ["agua", "luz", "maceta"], build: (side, picker) => (picker(4) % 2 === 0
    ? round({ ...BASE }, { ...BASE, maceta: "azul" })
    : round(...Object.values(pair(side, ["agua"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings])) },
  { available: ["agua", "luz", "maceta"], build: (side, picker) => {
    const sun = { ...BASE, sitio: "estante", luz: "sol", maceta: picker(5) % 2 === 0 ? "azul" : "roja" } as ExperimentSettings;
    const shade = { ...sun, luz: "sombra", maceta: sun.maceta === "azul" ? "roja" : "azul" } as ExperimentSettings;
    return side === "B" ? round(shade, sun) : round(sun, shade);
  } },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side, picker) => (picker(6) % 2 === 0
    ? round({ ...BASE }, { ...BASE, maceta: "azul", sitio: "estante" })
    : round(...Object.values(pair(side, ["luz"], { maceta: "azul", sitio: "estante" })) as [ExperimentSettings, ExperimentSettings])) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side, picker) => (picker(7) % 2 === 0
    ? round({ ...BASE }, { ...BASE, sitio: "estante" })
    : round(...Object.values(pair(side, ["agua"], { sitio: "estante" })) as [ExperimentSettings, ExperimentSettings])) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side) => round(...Object.values(pair(side, ["agua"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side) => round(...Object.values(pair(side, ["luz"], { sitio: "estante" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side) => round(...Object.values(pair(side, ["agua"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side) => round(...Object.values(pair(side, ["agua", "luz"])) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side) => round(...Object.values(pair(side, ["agua", "luz"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: ["agua", "luz", "maceta", "sitio"], build: (side) => round(...Object.values(pair(side, ["luz"])) as [ExperimentSettings, ExperimentSettings]) },
  // Tramo 3 · predecir antes de ver pasar los días.
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["agua"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["luz"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["luz"], { sitio: "estante" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: [], predict: true, build: (side, picker) => (picker(8) % 2 === 0
    ? round({ ...BASE }, { ...BASE, maceta: "azul" })
    : round(...Object.values(pair(side, ["agua"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings])) },
  { available: [], predict: true, build: (side, picker) => (picker(9) % 2 === 0
    ? round({ ...BASE }, { ...BASE, sitio: "estante" })
    : round(...Object.values(pair(side, ["luz"], { sitio: "estante" })) as [ExperimentSettings, ExperimentSettings])) },
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["agua"], { sitio: "estante" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["luz"], { sitio: "estante", maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["agua", "luz"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
  { available: [], predict: true, build: (side, picker) => (picker(10) % 2 === 0
    ? round({ ...BASE, agua: "mucho" }, { ...BASE, luz: "sol" })
    : round(...Object.values(pair(side, ["agua", "luz"])) as [ExperimentSettings, ExperimentSettings])) },
  { available: [], predict: true, build: (side) => round(...Object.values(pair(side, ["agua", "luz"], { maceta: "azul" })) as [ExperimentSettings, ExperimentSettings]) },
];

const roundsFor = (spec: LevelSpec, seed: number, level: number): FairRound[] => {
  // Con dos respuestas posibles, tres casos seguidos; con cuatro, dos. La respuesta cambia de un caso a otro.
  const picker = (salt: number) => () => pick(seed, level, salt);
  const wanted = spec.predict ? 2 : 3;
  const rounds: FairRound[] = [];
  for (let index = 0; index < wanted; index++) {
    const side = pick(seed, level, 11 + index) % 2 === 0 ? "A" : "B";
    const candidate = spec.build(side, picker(20 + index));
    // Dos casos seguidos no pueden tener la misma respuesta: si sale igual, se cambia de lado.
    const repeated = rounds.some((r) => r.ask.conclusion.growth === candidate.ask.conclusion.growth);
    rounds.push(repeated ? spec.build(side === "A" ? "B" : "A", picker(30 + index)) : candidate);
  }
  return rounds;
};

export const fairExperimentFamily: ChallengeFamily<FairCase, FairState, FairAction> = {
  id: "fair-experiment",
  levels: 30,
  parseCase,
  generate(seed, level) {
    checkGenerationInput(seed, level, 30);
    const spec = LEVELS[level - 1]!;
    return { level, available: [...spec.available], predict: spec.predict === true, rounds: roundsFor(spec, seed, level) };
  },
  start: (c) => ({ round: 0, a: clone(c.rounds[0]!.open.a), b: clone(c.rounds[0]!.open.b), claim: null, ran: false, done: false, help: 0 }),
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
      return { state: { ...s, claim: action.claim, help: 0 }, effects: ["claim"] };
    }
    // Pasar los días: si la ronda está resuelta se pasa a la siguiente, y la última cierra el caso.
    if (!roundMeets(c, current, s.a, s.b, s.claim)) return { state: { ...s, ran: true, help: 0 }, effects: ["wrong"] };
    const next = s.round + 1;
    if (next >= c.rounds.length) return { state: { ...s, ran: true, done: true, help: 0 }, effects: ["won"] };
    const following = c.rounds[next]!;
    return { state: { round: next, a: clone(following.open.a), b: clone(following.open.b), claim: null, ran: false, done: false, help: 0 }, effects: ["next"] };
  },
  solve(c) {
    const actions: FairAction[] = [];
    for (const round of c.rounds) {
      if (c.predict) {
        actions.push({ kind: "claim", claim: round.ask.conclusion.growth });
      } else {
        const target = targetSettings(round);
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
      return { level: s.help === 0 ? 1 : 2, target: "pasa los días" };
    }
    const target = targetSettings(current);
    const pending = (["a", "b"] as const).flatMap((pot) => c.available.filter((id) => s[pot][id] !== target[pot][id]).map((id) => ({ pot, id })));
    if (!pending.length) return { level: s.help === 0 ? 1 : 2, target: "pasa los días" };
    const first = pending[0]!;
    return { level: s.help === 0 ? 1 : 2, target: s.help === 0 ? first.id : target[first.pot][first.id]! };
  },
};

/** El par que cumple la ronda: el de apertura si ya vale, y si no uno construido con la misma estructura. */
function targetSettings(round: FairRound): { a: ExperimentSettings; b: ExperimentSettings } {
  if (roundMeetsSimple(round)) return { a: round.open.a, b: round.open.b };
  const values = FAIR_CONDITIONS.map((condition) => condition.options);
  const all = (index: number, acc: ExperimentSettings[]): ExperimentSettings[] =>
    index === FAIR_CONDITIONS.length ? acc : all(index + 1, acc.flatMap((settings) => values[index]!.map((value) => ({ ...settings, [FAIR_CONDITIONS[index]!.id]: value }))));
  const candidates = all(0, [{}]);
  for (const a of candidates) for (const b of candidates) {
    const comparison = compareConditions(FAIR_CONDITIONS, a, b);
    const conclusion = conclude(WORLD_RULE, a, b);
    if (comparison.kind === round.ask.kind && [...comparison.changed].join() === round.ask.changed.join() && sameConclusion(conclusion, round.ask.conclusion)) return { a, b };
  }
  throw new Error("fair-experiment.unsolvable");
}

function roundMeetsSimple(round: FairRound): boolean {
  const comparison = compareConditions(FAIR_CONDITIONS, round.open.a, round.open.b);
  return comparison.kind === round.ask.kind
    && [...comparison.changed].join() === round.ask.changed.join()
    && sameConclusion(conclude(WORLD_RULE, round.open.a, round.open.b), round.ask.conclusion);
}
