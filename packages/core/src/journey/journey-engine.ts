import type { AssistanceLevel, FormTier, JourneyEvent, JourneyPolicy, Sparks } from "@sylzei/content-schemas";

const NONE: Sparks = { syl: 0, zei: 0, syn: 0 };
const plus = (a: Sparks, b: Sparks): Sparks => ({ syl: a.syl + b.syl, zei: a.zei + b.zei, syn: a.syn + b.syn });
const minus = (a: Sparks, b: Sparks): Sparks => ({ syl: a.syl - b.syl, zei: a.zei - b.zei, syn: a.syn - b.syn });
export const sparksTotal = (s: Sparks): number => s.syl + s.zei + s.syn;

function fullAward(event: JourneyEvent, policy: JourneyPolicy): Sparks {
  if (event.kind === "GREAT_TRIAL") return NONE;
  if (event.kind !== "SONG") return policy.award[event.kind] ?? NONE;
  const level = event.level ?? 1, s = policy.song;
  return { syl: level >= s.hardFrom ? s.sylHard : s.syl, zei: s.zeiBase + s.zeiPerLevel * level, syn: 0 };
}

function shared(full: Sparks, share: number): Sparks {
  const cut = (n: number) => (n === 0 ? 0 : Math.max(1, Math.round(n * share)));
  return { syl: cut(full.syl), zei: cut(full.zei), syn: cut(full.syn) };
}

export interface EventGain { event: JourneyEvent; gain: Sparks }

const most = (a: Sparks, b: Sparks): Sparks => ({ syl: Math.max(a.syl, b.syl), zei: Math.max(a.zei, b.zei), syn: Math.max(a.syn, b.syn) });
const keyOf = (e: Pick<JourneyEvent, "slotId" | "characterId" | "meritKey">) => `${e.slotId}|${e.characterId}|${e.meritKey}`;
const HELP: readonly AssistanceLevel[] = ["A0", "A1", "A2"];

/**
 * Prepara un momento para guardarlo. Es la única forma correcta de crear uno: si hoy ya se
 * usó más ayuda en este mismo mérito, la conserva, porque la respuesta sigue fresca.
 */
export function newMoment(past: readonly JourneyEvent[], moment: JourneyEvent): JourneyEvent {
  const today = past.filter((e) => keyOf(e) === keyOf(moment) && e.localDay === moment.localDay).map((e) => HELP.indexOf(e.assistance));
  return { ...moment, assistance: HELP[Math.max(HELP.indexOf(moment.assistance), ...today)]! };
}

/**
 * Lo que aportó cada momento. Los puntos se calculan siempre a partir de lo vivido: no hay
 * un contador guardado que se pueda perder, duplicar o desajustar.
 *
 * Un mérito paga una vez, y paga lo mejor que se haya hecho en él. Por eso el total no
 * depende del reloj ni del orden, y añadir un momento nunca puede restar.
 */
export function journeyGains(events: readonly JourneyEvent[], policy: JourneyPolicy): EventGain[] {
  const seen = new Set<string>(), paid = new Map<string, Sparks>();
  return [...events]
    .sort((a, b) => Date.parse(a.timestampIso) - Date.parse(b.timestampIso) || (a.eventId < b.eventId ? -1 : 1))
    .filter((e) => !seen.has(e.eventId) && seen.add(e.eventId))
    .map((event) => {
      const before = paid.get(keyOf(event)) ?? NONE;
      const best = most(before, shared(fullAward(event, policy), policy.share[event.assistance]));
      paid.set(keyOf(event), best);
      return { event, gain: minus(best, before) };
    });
}

export interface JourneyStatus {
  sparks: Sparks;
  formTier: FormTier;
  /** Null cuando aún no hay una forma siguiente definida. */
  next: null | {
    toFormTier: FormTier;
    missing: { syl: number; zei: number; total: number };
    /** 0 a 1, para el medidor. Llega a 1 solo cuando la gran prueba está abierta. */
    progress: number;
    trialOpen: boolean;
  };
}

/** Estado de un héroe en una partida, derivado de todo lo que ha vivido. */
export function journeyStatus(params: {
  events: readonly JourneyEvent[];
  slotId: JourneyEvent["slotId"];
  characterId: string;
  policy: JourneyPolicy;
  /** Forma ya concedida antes de este modelo: nunca se retira. */
  grantedFormTier?: FormTier;
}): JourneyStatus {
  const { policy, slotId, characterId } = params;
  const mine = params.events.filter((e) => e.slotId === slotId && e.characterId === characterId);
  const sparks = journeyGains(mine, policy).reduce((sum, { gain }) => plus(sum, gain), NONE);
  // Una gran prueba superada es un hecho: aunque después cambien los puntos necesarios o el
  // reloj, la forma se queda. Quien decide si se puede empezar es `greatTrialMoment`.
  const passed = new Set(mine.filter((e) => e.kind === "GREAT_TRIAL" && e.assistance !== "A2").map((e) => e.toFormTier));
  let formTier: FormTier = params.grantedFormTier ?? 1;
  while (passed.has(formTier + 1)) formTier += 1;
  const g = policy.forms.find((f) => f.toFormTier === formTier + 1);
  if (!g) return { sparks, formTier, next: null };
  const total = sparksTotal(sparks);
  const missing = { syl: Math.max(0, g.minSyl - sparks.syl), zei: Math.max(0, g.minZei - sparks.zei), total: Math.max(0, g.minTotal - total) };
  // Lo que falta de verdad: los mínimos de Syl y Zei también cuentan para el total.
  const left = Math.max(missing.total, missing.syl + missing.zei);
  return { sparks, formTier, next: { toFormTier: g.toFormTier, missing, progress: left === 0 ? 1 : Math.min(0.99, total / (total + left)), trialOpen: left === 0 } };
}

/** La gran prueba superada, lista para guardar; null si aún no estaba abierta o se vio la solución. */
export function greatTrialMoment(status: JourneyStatus, moment: Omit<JourneyEvent, "kind" | "toFormTier" | "meritKey">): JourneyEvent | null {
  if (!status.next?.trialOpen || moment.assistance === "A2") return null;
  const to = status.next.toFormTier;
  return { ...moment, kind: "GREAT_TRIAL", toFormTier: to, meritKey: `${moment.characterId.replace(/^char\./, "merit.")}.form_${to}` };
}
