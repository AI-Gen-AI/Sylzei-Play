import { checkGenerationInput, type ChallengeFamily, type ChallengeHint } from "../challenge-family.js";
import { compareConditions, type ExperimentCondition, type ExperimentSettings } from "./compare-conditions.js";
import { ROWS, type FairRequires, type FairRow } from "./fair-rows.js";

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

export type FairAsk = Readonly<{ requires: FairRequires; why: boolean }>;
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

/** Cumple la frase: ni un detalle de más (AC-192). */
export function meetsRequires(req: FairRequires, a: ExperimentSettings, b: ExperimentSettings): boolean {
  const changed: readonly string[] = compareConditions(FAIR_CONDITIONS, a, b).changed;
  const conclusion = conclude(WORLD_RULE, a, b);
  const same = (list: readonly string[]) => [...changed].sort().join() === [...list].sort().join();
  if (req.changed && !same(req.changed)) return false;
  if (req.changedCount !== undefined && changed.length !== req.changedCount) return false;
  if (req.changedMin !== undefined && changed.length < req.changedMin) return false;
  if (req.changedNonInfluential !== undefined) {
    if (changed.some((id) => WORLD_RULE.influential.includes(id))) return false;
    if (changed.length !== req.changedNonInfluential) return false;
  }
  if (req.alsoChanged && !req.alsoChanged.every((id) => changed.includes(id))) return false;
  if (req.aLuz && a.luz !== req.aLuz) return false;
  if (req.growth && conclusion.growth !== req.growth) return false;
  if (req.attribution && conclusion.attribution !== req.attribution) return false;
  return true;
}

const clone = (s: ExperimentSettings): ExperimentSettings => ({ ...s });
const roundOf = (c: FairCase, s: FairState): FairRound => c.rounds[s.round]!;

/** La ronda está resuelta: lo montado cumple la frase y, en predecir, la respuesta es la que se defiende. */
export function roundMeets(c: FairCase, round: FairRound, a: ExperimentSettings, b: ExperimentSettings, claim: Claim | null, why: string | null = null): boolean {
  if (!meetsRequires(round.ask.requires, a, b)) return false;
  if (!c.predict) return true;
  const conclusion = conclude(WORLD_RULE, a, b);
  if (claim !== conclusion.growth) return false;
  return round.ask.why ? why === conclusion.attribution : true;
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
    const { requires, why } = wanted;
    if (!requires || typeof requires !== "object" || typeof why !== "boolean") throw new TypeError("fair-experiment.ask");
    return { open: { a: parseSettings(opening.a), b: parseSettings(opening.b) }, ask: { requires: requires as FairRequires, why } };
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
const settingsList: readonly ExperimentSettings[] = (() => {
  const out: ExperimentSettings[] = [{}];
  for (const condition of FAIR_CONDITIONS) {
    const next: ExperimentSettings[] = [];
    for (const settings of out) for (const value of condition.options) next.push({ ...settings, [condition.id]: value });
    out.length = 0;
    out.push(...next);
  }
  return out;
})();

const distance = (x: ExperimentSettings, y: ExperimentSettings) => FAIR_CONDITIONS.filter((c) => x[c.id] !== y[c.id]).length;

/** Todos los pares que cumplen la frase del nivel. Se calcula una vez por fila. */
const targetsCache = new Map<number, readonly { a: ExperimentSettings; b: ExperimentSettings }[]>();
function targetsFor(row: FairRow): readonly { a: ExperimentSettings; b: ExperimentSettings }[] {
  const cached = targetsCache.get(row.level);
  if (cached) return cached;
  const found: { a: ExperimentSettings; b: ExperimentSettings }[] = [];
  for (const a of settingsList) for (const b of settingsList) if (meetsRequires(row.requires, a, b)) found.push({ a, b });
  targetsCache.set(row.level, found);
  return found;
}

/** El par válido más cercano a lo que hay montado: la pista no toca de más (AC-193). */
function nearest(row: FairRow, current: { a: ExperimentSettings; b: ExperimentSettings }): { a: ExperimentSettings; b: ExperimentSettings } {
  let best: { a: ExperimentSettings; b: ExperimentSettings } | null = null;
  let bestCost = Infinity;
  for (const target of targetsFor(row)) {
    const cost = distance(current.a, target.a) + distance(current.b, target.b);
    if (cost < bestCost) { bestCost = cost; best = target; }
  }
  if (!best) throw new Error(`fair-experiment.unsolvable:${row.level}`);
  return best;
}

/** Apertura con una palanca mal puesta: el nivel no se abre resuelto (AC-191) y cada caso pide otro gesto. */
function openFor(row: FairRow, target: { a: ExperimentSettings; b: ExperimentSettings }, seed: number, level: number, index: number): { a: ExperimentSettings; b: ExperimentSettings } {
  const options: { pot: "a" | "b"; id: string; value: string }[] = [];
  for (const id of row.available) {
    const condition = FAIR_CONDITIONS.find((c) => c.id === id)!;
    for (const pot of ["a", "b"] as const) for (const value of condition.options) if (value !== target[pot][id]) options.push({ pot, id, value });
  }
  // El caso no se abre con el gesto que la frase nombra ya hecho: si la frase pide cambiar también la
  // maceta, la apertura deja la maceta igual. Si no, la jugada ciega que mueve otra palanca acertaría.
  const named = row.requires.alsoChanged ?? [];
  options.sort((x, y) => Number(!named.includes(x.id)) - Number(!named.includes(y.id)));
  const start = (pick(seed, level, index + 1) + index * 3) % Math.max(options.length, 1);
  for (let step = 0; step < options.length; step++) {
    const choice = options[(start + step) % options.length]!;
    const open = choice.pot === "a" ? { a: { ...target.a, [choice.id]: choice.value }, b: { ...target.b } } : { a: { ...target.a }, b: { ...target.b, [choice.id]: choice.value } };
    if (!meetsRequires(row.requires, open.a, open.b)) return open;
  }
  throw new Error(`fair-experiment.already-solved:${row.level}`);
}

/**
 * Un par de predecir con la respuesta pedida. La escalera sale de la fila (decisión 6: la frase y su
 * condición viven juntas en los datos): qué respuestas admite, si pide el por qué, si el par lleva
 * distracciones y cuántos cambios tiene.
 */
function predictPair(row: FairRow, growth: Claim, seed: number, level: number, salt: number): { a: ExperimentSettings; b: ExperimentSettings } {
  const a: Record<string, string> = { ...BASE };
  const b: Record<string, string> = { ...BASE };
  const flip = (pot: "a" | "b", id: string) => {
    const current = (pot === "a" ? a : b)[id]!;
    const value = other(id, current);
    if (pot === "a") a[id] = value; else b[id] = value;
  };
  const influential = WORLD_RULE.influential;
  if (growth === "no se sabe") {
    flip("a", "agua"); flip("b", "luz");
  } else if (growth === "A" || growth === "B") {
    const which = influential[pick(seed, level, salt) % influential.length]!;
    const grows = WORLD_RULE.grows[which]!;
    const [low, high] = FAIR_CONDITIONS.find((c) => c.id === which)!.options as [string, string];
    const aWins = growth === "A";
    a[which] = aWins ? (grows === high ? high : low) : (grows === high ? low : high);
    b[which] = aWins ? (grows === high ? low : high) : (grows === high ? high : low);
  }
  if (row.distractors) {
    flip("b", "maceta");
    if (pick(seed, level, salt + 3) % 2 === 0) flip("b", "sitio");
  }
  if (row.requires.changedCount !== undefined) {
    const nonInfluential = FAIR_CONDITIONS.map((c) => c.id).filter((id) => !influential.includes(id));
    let count = FAIR_CONDITIONS.filter((c) => a[c.id] !== b[c.id]).length;
    for (const id of nonInfluential) {
      if (count >= row.requires.changedCount) break;
      if (a[id] === b[id]) { flip("b", id); count += 1; }
    }
  }
  // La frase del 29 y la del 30 cuentan cambios: el par tiene que tener los que dice. Se ajusta con las
  // condiciones que no influyen, que no cambian la conclusion.
  const quiero = row.requires.changedCount;
  const alMenos = row.requires.changedMin;
  if (quiero !== undefined || alMenos !== undefined) {
    const nonInfluential = FAIR_CONDITIONS.map((c) => c.id).filter((id) => !influential.includes(id));
    const cuantos = () => FAIR_CONDITIONS.filter((c) => a[c.id] !== b[c.id]).length;
    const objetivo = quiero ?? alMenos!;
    for (const id of nonInfluential) {
      if (cuantos() >= objetivo) break;
      if (a[id] === b[id]) flip("b", id);
    }
    // Si sobran cambios se quitan de los ultimos: la maceta se queda, que es la distraccion de siempre.
    for (const id of [...nonInfluential].reverse()) {
      if (quiero === undefined || cuantos() <= quiero) break;
      if (a[id] !== b[id]) flip("b", id);
    }
    if (alMenos !== undefined && cuantos() < alMenos) throw new Error(`fair-experiment.predict-few-changes:${row.level}`);
    if (quiero !== undefined && cuantos() !== quiero) throw new Error(`fair-experiment.predict-changes:${row.level}`);
  }
  const conclusion = conclude(WORLD_RULE, a, b);
  if (conclusion.growth !== growth) throw new Error(`fair-experiment.predict-unsatisfiable:${row.level}:${growth}`);
  return { a, b };
}

const askOf = (row: FairRow): FairAsk => ({ requires: row.requires, why: false });

const roundsFor = (row: FairRow, seed: number, level: number): FairRound[] => {
  if (row.predict) {
    // Dos pares con respuestas distintas, sorteadas entre las que admite la frase: la segunda no se
    // acierta repitiendo la primera, y una respuesta fija no gana (AC-179).
    const answers = (row.answers ?? ["A", "B", "iguales", "no se sabe"]) as readonly Claim[];
    const why = row.why ?? false;
    const first = pick(seed, level, 7) % answers.length;
    const second = (first + 1 + (pick(seed, level, 9) % (answers.length - 1))) % answers.length;
    return [answers[first]!, answers[second]!].map((growth, index) => {
      const pair = predictPair(row, growth, seed, level, 40 + index * 7);
      const cuenta = row.requires.changedCount !== undefined ? { changedCount: row.requires.changedCount } : row.requires.changedMin !== undefined ? { changedMin: row.requires.changedMin } : {};
      return { open: pair, ask: { requires: { growth, ...cuenta, ...(why ? { attribution: conclude(WORLD_RULE, pair.a, pair.b).attribution } : {}) }, why } };
    });
  }
  // Tres casos seguidos: cada uno abre con otra palanca u otra maceta mal puesta.
  const rounds: FairRound[] = [];
  for (let index = 0; index < 3; index++) {
    const target = nearest(row, { a: BASE, b: BASE });
    rounds.push({ open: openFor(row, target, seed, level, index), ask: askOf(row) });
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
        const conclusion = conclude(WORLD_RULE, round.open.a, round.open.b);
        actions.push({ kind: "claim", claim: conclusion.growth, why: conclusion.attribution });
      } else {
        const row = ROWS[c.level - 1]!;
        const target = nearest(row, round.open);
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
    const level = s.help === 0 ? 1 : 2;
    if (c.predict) {
      // AC-193: la pista no puede mandar a pasar los días con una respuesta equivocada puesta, porque
      // soltar los días falla. Mientras la respuesta no sea la que se defiende, la pista es cambiarla.
      const conclusion = conclude(WORLD_RULE, current.open.a, current.open.b);
      // Nivel 2 da la respuesta entera de una vez (crecimiento y por qué), para que sea un solo gesto.
      if (s.claim !== conclusion.growth) return { level, target: level === 1 ? "responde" : current.ask.why ? `${conclusion.growth}|${conclusion.attribution}` : conclusion.growth };
      if (current.ask.why && s.why !== conclusion.attribution) return { level, target: level === 1 ? "di por qué" : `${conclusion.growth}|${conclusion.attribution}` };
      return { level, target: "pasa los días" };
    }
    const row = ROWS[c.level - 1]!;
    const target = nearest(row, { a: s.a, b: s.b });
    const pending = (["a", "b"] as const).flatMap((pot) => c.available.filter((id) => s[pot][id] !== target[pot][id]).map((id) => ({ pot, id })));
    if (!pending.length) return { level, target: "pasa los días" };
    const first = pending[0]!;
    // Nivel 1: qué palanca mirar. Nivel 2: en qué maceta y con qué valor, que es lo que hace falta para
    // mover una sola cosa (antes decía solo el valor y no se sabía de qué maceta).
    return { level, target: level === 1 ? first.id : `${first.pot}:${first.id}:${target[first.pot][first.id]!}` };
  },
};
