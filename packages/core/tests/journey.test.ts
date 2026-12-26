import { describe, expect, it } from "vitest";
import { JourneyEventSchema, type EvidenceRecord, type JourneyEvent } from "@sylzei/content-schemas";
import { JOURNEY_POLICY as policy, journeyFromEvidence, greatTrialMoment, journeyGains, journeyStatus, newMoment, sparksTotal } from "../src/index.js";

let n = 0;
const ev = (p: Partial<JourneyEvent> & { day?: number } = {}): JourneyEvent => {
  const { day = 1, ...rest } = p, d = String(day).padStart(2, "0");
  n++;
  return JourneyEventSchema.parse({
    eventId: `evt_${String(n).padStart(6, "0")}`, slotId: "slot_1", characterId: "char.max", kind: "BUILD",
    meritKey: `merit.test.m${n}`, assistance: "A0", localDay: `2027-01-${d}`,
    timestampIso: new Date(Date.UTC(2027, 0, day, 10, 0, n)).toISOString(), ...rest,
  });
};
const status = (events: JourneyEvent[], extra = {}) => journeyStatus({ events, slotId: "slot_1", characterId: "char.max", policy, ...extra });
/** Guardados uno a uno, como hace el juego. */
const lived = (...moments: JourneyEvent[]) => moments.reduce<JourneyEvent[]>((past, m) => [...past, newMoment(past, m)], []);
/** Se queda a un reto de abrir la gran prueba: 80 de Syl y 100 de Zei. */
const almost = () => [...Array.from({ length: 5 }, () => ev()), ...Array.from({ length: 5 }, () => ev({ kind: "RECOGNIZE" })), ev({ kind: "DISCOVER" })];
const trial = (p: Partial<JourneyEvent> & { day?: number } = {}) => ev({ kind: "GREAT_TRIAL", toFormTier: 2, meritKey: "trial.max.apprentice", ...p });

describe("puntos Syl, Zei y Syn", () => {
  it("la ayuda da menos, nunca cero y nunca resta", () => {
    const got = (assistance: "A0" | "A1" | "A2") => status([ev({ assistance })]).sparks;
    expect(got("A0")).toEqual({ syl: 5, zei: 20, syn: 0 });
    expect(got("A1")).toEqual({ syl: 3, zei: 12, syn: 0 });
    expect(got("A2")).toEqual({ syl: 1, zei: 4, syn: 0 });
  });
  it("un mérito paga una vez, aunque se repita o llegue duplicado", () => {
    const a = ev({ meritKey: "merit.a" }), again = ev({ meritKey: "merit.a", day: 2 });
    expect(status([a, a, again]).sparks).toEqual(status([a]).sparks);
  });
  it("otro día y sin pista suma lo que faltaba; el mismo día, no", () => {
    const hinted = ev({ meritKey: "merit.b", assistance: "A1" });
    expect(status(lived(hinted, ev({ meritKey: "merit.b" }))).sparks.zei).toBe(12);
    expect(status(lived(hinted, ev({ meritKey: "merit.b", day: 2 }))).sparks).toEqual({ syl: 5, zei: 20, syn: 0 });
  });
  it("mirar la solución hoy y repetir hoy no adelanta el mérito de mañana", () => {
    const seen = ev({ meritKey: "merit.c", assistance: "A2" }), retry = ev({ meritKey: "merit.c" });
    expect(status(lived(seen, retry)).sparks.zei).toBe(4);
    expect(status(lived(seen, retry, ev({ meritKey: "merit.c", day: 2 }))).sparks.zei).toBe(20);
  });
  it("repetir con más ayuda no quita nada", () => {
    const events = [ev({ meritKey: "merit.d" }), ev({ meritKey: "merit.d", assistance: "A2", day: 3 })];
    expect(journeyGains(events, policy)[1]!.gain).toEqual({ syl: 0, zei: 0, syn: 0 });
  });
  it("añadir un momento nunca resta, venga con el reloj, la ayuda o el nivel que venga", () => {
    let seed = 7;
    const pick = (k: number) => (seed = (seed * 48271) % 2147483647) % k;
    for (let round = 0; round < 60; round++) {
      let events: JourneyEvent[] = [], before = status([]).sparks;
      for (let i = 0; i < 25; i++) {
        const song = pick(2) === 0;
        events = [...events, newMoment(events, ev({ meritKey: `merit.any.m${pick(5)}${song ? "s" : "b"}`, day: 1 + pick(9), assistance: (["A0", "A1", "A2"] as const)[pick(3)]!, ...(song ? { kind: "SONG", level: 1 + pick(10) } : {}) }))];
        const now = status(events).sparks;
        for (const k of ["syl", "zei", "syn"] as const) expect(now[k]).toBeGreaterThanOrEqual(before[k]);
        before = now;
      }
    }
  });
  it("el resultado no depende del orden en que se lean los momentos", () => {
    const events = [...almost(), ev({ meritKey: "merit.e", assistance: "A1" }), ev({ meritKey: "merit.e", day: 4 }), ev({ kind: "SONG", level: 9, day: 5 })];
    expect(status([...events].reverse())).toEqual(status(events));
  });
  it("cada héroe y cada partida llevan su cuenta", () => {
    expect(sparksTotal(status([ev({ characterId: "char.nova" }), ev({ slotId: "slot_2" })]).sparks)).toBe(0);
  });
  it("Syn sale de lo que hacen juntos niño y Sylzei, no de Max con Nova", () => {
    expect(status([ev({ kind: "TEACH" })]).sparks.syn).toBe(10);
    expect(status([ev({ kind: "BRING_HOME" })]).sparks.syn).toBe(5);
    expect(status([ev({ kind: "JOINT_MISSION" })]).sparks.syn).toBe(0);
  });
  it("una canción difícil vale más que una fácil", () => {
    const at = (level: number) => sparksTotal(status([ev({ kind: "SONG", level })]).sparks);
    for (let l = 2; l <= 10; l++) expect(at(l)).toBeGreaterThan(at(l - 1));
  });
});

describe("evolución", () => {
  it("un solo reto no basta y los puntos solos tampoco: falta la gran prueba", () => {
    expect(status([ev()]).next).toMatchObject({ trialOpen: false });
    expect(status(almost()).next).toMatchObject({ trialOpen: false });
    expect(status([...almost(), ev()])).toMatchObject({ formTier: 1, next: { trialOpen: true, progress: 1 } });
  });
  it("superar la gran prueba da la forma II, con pista también, pero no viendo la solución", () => {
    const events = [...almost(), ev()];
    expect(status([...events, trial({ day: 2 })])).toMatchObject({ formTier: 2, next: null });
    expect(status([...events, trial({ day: 2, assistance: "A1" })]).formTier).toBe(2);
    expect(status([...events, trial({ day: 2, assistance: "A2" })]).formTier).toBe(1);
  });
  it("la forma ganada no se pierde si suben los puntos necesarios o el reloj va atrasado", () => {
    const events = [...almost(), ev(), trial({ timestampIso: "2020-01-01T10:00:00.000Z", localDay: "2020-01-01" })];
    const harder = { ...policy, forms: [{ toFormTier: 2 as const, minSyl: 900, minZei: 900, minTotal: 9000 }] };
    expect(status(events).formTier).toBe(2);
    expect(status(events, { policy: harder }).formTier).toBe(2);
    expect(status([], { grantedFormTier: 2 }).formTier).toBe(2);
  });
  it("la gran prueba solo se guarda si estaba abierta y sin ver la solución", () => {
    const { kind, toFormTier, meritKey, ...moment } = trial();
    expect(greatTrialMoment(status(almost()), moment)).toBeNull();
    const open = status([...almost(), ev()]);
    expect(greatTrialMoment(open, { ...moment, assistance: "A2" })).toBeNull();
    const won = JourneyEventSchema.parse(greatTrialMoment(open, moment));
    expect(won).toMatchObject({ kind: "GREAT_TRIAL", toFormTier: 2 });
    expect(greatTrialMoment(status([won]), moment)).toBeNull();
  });
  it("se llega sin Syn, pero con Syn hacen falta menos retos", () => {
    expect(status(almost()).next!.trialOpen).toBe(false);
    expect(status([...almost(), ev({ kind: "TEACH" })]).next!.trialOpen).toBe(true);
    expect(status([...almost(), ev()]).next!.trialOpen).toBe(true);
  });
  it("el medidor solo se llena cuando la prueba está abierta", () => {
    const onlySyl = Array.from({ length: 40 }, () => ev({ kind: "RECOGNIZE" }));
    expect(status(onlySyl).next).toMatchObject({ trialOpen: false });
    expect(status(onlySyl).next!.progress).toBeLessThan(1);
  });
});

describe("lo ganado antes de los puntos", () => {
  const record = (variantId: string, p: Partial<EvidenceRecord> = {}): EvidenceRecord => ({
    eventId: `old_${variantId}`, slotId: "slot_1", sessionId: "s1", timestampIso: "2026-12-20T18:00:00.000Z",
    protagonistCharacterId: "char.max", adventureId: "adv.max.symmetry", challengeId: "chl.max.x", variantId, semanticGroup: "g",
    competencyId: "comp.symmetry", contentVersion: "1.0.0", rubricVersion: "1.0.0", policyVersion: "1.0.0", outcomeBand: "SATISFIED",
    criteriaSatisfied: [], assistanceLevel: "A0", evidenceRole: "PRACTICE", ...p,
  });
  const day = (iso: string) => iso.slice(0, 10);
  it("cada reto superado cuenta según lo que se hizo y la ayuda", () => {
    const events = journeyFromEvidence([
      record("var.max.diagnosis_1"), record("var.max.construction_1", { assistanceLevel: "A1" }), record("var.max.repair_1"),
    ], day);
    expect(events.map((e) => e.kind)).toEqual(["RECOGNIZE", "BUILD", "REPAIR"]);
    expect(status(events).sparks).toEqual({ syl: 23, zei: 32, syn: 0 });
  });
  it("jugar más variantes de rescate no da más puntos ni abre la gran prueba", () => {
    const all = ["diagnosis", "construction", "repair"].flatMap((c) => [1, 2, 3, 4, 5].map((i) => record(`var.max.${c}_${i}`)));
    const s = status(journeyFromEvidence(all, day));
    expect(s.sparks).toEqual({ syl: 30, zei: 60, syn: 0 });
    expect(s.next!.trialOpen).toBe(false);
  });
  it("recuperar un reto más antiguo, hecho con ayuda, no resta", () => {
    const two = [record("var.max.construction_1"), record("var.max.construction_2")];
    const older = record("var.max.construction_3", { assistanceLevel: "A2", timestampIso: "2026-12-01T10:00:00.000Z" });
    expect(status(journeyFromEvidence([older, ...two], day)).sparks).toEqual(status(journeyFromEvidence(two, day)).sparks);
  });
  it("lo fallado no cuenta y repetir la conversión no duplica", () => {
    const old = [record("var.max.repair_2"), record("var.max.repair_3", { outcomeBand: "INSUFFICIENT" })];
    const once = journeyFromEvidence(old, day);
    expect(once).toHaveLength(1);
    expect(status([...once, ...journeyFromEvidence(old, day)])).toEqual(status(once));
  });
  it("cuentan los dos mejores, no los dos primeros", () => {
    const old = [record("var.max.construction_1", { assistanceLevel: "A2" }), record("var.max.construction_2"), record("var.max.construction_3")];
    expect(status(journeyFromEvidence(old, day)).sparks).toEqual(status(journeyFromEvidence(old.slice(1), day)).sparks);
  });
  it("lo resuelto a medias no cuenta", () => {
    expect(journeyFromEvidence([record("var.max.repair_1", { outcomeBand: "PARTIAL" })], day)).toEqual([]);
  });
  it.each(["2026-12-20T18:00:00", "ayer por la tarde"])("una fecha antigua mal escrita (%s) no impide contar los demás ni pierde el suyo", (timestampIso) => {
    const good = record("var.max.repair_1"), odd = record("var.max.diagnosis_1", { timestampIso });
    expect(status(journeyFromEvidence([odd, good])).sparks).toEqual(status(journeyFromEvidence([record("var.max.diagnosis_1"), good])).sparks);
  });
  it("conserva la forma ya concedida aunque falten puntos", () => {
    expect(status(journeyFromEvidence([record("var.max.repair_1")], day), { grantedFormTier: 2 }).formTier).toBe(2);
  });
});
