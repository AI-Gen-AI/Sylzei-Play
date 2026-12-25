import type { FormTier, JourneyEvent, JourneyPolicy, Sparks } from "@sylzei/content-schemas";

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

/**
 * Lo que aportó cada momento, en orden. Los puntos se calculan siempre a partir de lo
 * vivido: no hay un contador guardado que se pueda perder, duplicar o desajustar.
 *
 * Un mérito paga una vez. Si se logró con ayuda, repetirlo OTRO DÍA con menos ayuda suma
 * lo que faltaba; el mismo día no, porque la respuesta sigue fresca. Nunca resta.
 */
export function journeyGains(events: readonly JourneyEvent[], policy: JourneyPolicy): EventGain[] {
  const seen = new Set<string>();
  const merits = new Map<string, { share: number; paid: Sparks; day: string }>();
  return [...events]
    .sort((a, b) => Date.parse(a.timestampIso) - Date.parse(b.timestampIso) || (a.eventId < b.eventId ? -1 : 1))
    .filter((e) => !seen.has(e.eventId) && seen.add(e.eventId))
    .map((event) => {
      const key = `${event.slotId}|${event.characterId}|${event.meritKey}`;
      const share = policy.share[event.assistance], before = merits.get(key);
      if (!before) {
        const paid = shared(fullAward(event, policy), share);
        merits.set(key, { share, paid, day: event.localDay });
        return { event, gain: paid };
      }
      const improves = share > before.share && event.localDay > before.day;
      const paid = improves ? shared(fullAward(event, policy), share) : before.paid;
      merits.set(key, { share: improves ? share : before.share, paid, day: event.localDay > before.day ? event.localDay : before.day });
      return { event, gain: minus(paid, before.paid) };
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
  let formTier: FormTier = params.grantedFormTier ?? 1, sparks = NONE;
  const goal = () => policy.forms.find((f) => f.toFormTier === formTier + 1);
  for (const { event, gain } of journeyGains(mine, policy)) {
    sparks = plus(sparks, gain);
    const g = goal();
    // La gran prueba vale con pistas, no con la solución a la vista, y solo si ya estaba abierta.
    if (event.kind === "GREAT_TRIAL" && g && event.toFormTier === g.toFormTier && event.assistance !== "A2" && reached(sparks, g))
      formTier = g.toFormTier;
  }
  const g = goal();
  if (!g) return { sparks, formTier, next: null };
  const total = sparksTotal(sparks);
  const missing = { syl: Math.max(0, g.minSyl - sparks.syl), zei: Math.max(0, g.minZei - sparks.zei), total: Math.max(0, g.minTotal - total) };
  // Lo que falta de verdad: los mínimos de Syl y Zei también cuentan para el total.
  const left = Math.max(missing.total, missing.syl + missing.zei);
  return { sparks, formTier, next: { toFormTier: g.toFormTier, missing, progress: left === 0 ? 1 : Math.min(0.99, total / (total + left)), trialOpen: left === 0 } };
}

function reached(s: Sparks, g: JourneyPolicy["forms"][number]): boolean {
  return s.syl >= g.minSyl && s.zei >= g.minZei && sparksTotal(s) >= g.minTotal;
}
