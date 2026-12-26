import { describe, expect, it } from "vitest";
import { JourneyEventSchema, TrialScriptSchema, TrialStateSchema, words, type Hero, type JourneyEvent, type Line, type TrialState } from "@sylzei/content-schemas";
import {
  JOURNEY_POLICY, abilityOf, castLine, decidingStones, glowingStones, greatTrialMoment, journeyStatus, knockDoor, resumeTrial, startTrial, stepTrial,
  trialIdea, trialNotes, trialScene, type JourneyStatus, type TrialEffect, type TrialInput, type TrialStep,
} from "@sylzei/core";
import { PUERTA, memoriesOf } from "../src/content/torre/puerta";
import { SCENES, isWalkable } from "../src/content/torre/escenas";
import { TORRE } from "../src/content/torre/guion";
import { WORLD } from "../src/content/torre/mapa";
import voces from "../src/content/torre/voces.json";

const VOICES = voces as Record<string, { text: string; spoken?: string }>;
const HEROES = ["max", "nova"] as const;
const ev = (hero: Hero, n: number, p: Partial<JourneyEvent> = {}): JourneyEvent => JourneyEventSchema.parse({
  eventId: `run_puerta.${hero}.${n}`, slotId: "slot_1", characterId: `char.${hero}`, kind: "REPAIR", meritKey: `merit.test.m_${n}`,
  assistance: "A0", timestampIso: `2027-01-01T10:00:${String(n).padStart(2, "0")}.000Z`, localDay: "2027-01-01", ...p,
});
/** Seis arreglos y dos diagnósticos sin ayuda: 80 Syl y 120 Zei. */
const lived = (hero: Hero) => Array.from({ length: 8 }, (_, i) => ev(hero, i, i < 6 ? {} : { kind: "RECOGNIZE" }));
const statusOf = (hero: Hero, events: JourneyEvent[]): JourneyStatus => journeyStatus({ events, slotId: "slot_1", characterId: `char.${hero}`, policy: JOURNEY_POLICY });
const open = (hero: Hero) => statusOf(hero, lived(hero)), closed = (hero: Hero) => statusOf(hero, []);
const start = (hero: Hero = "nova", seed = 1): TrialStep => startTrial(PUERTA, hero, open(hero), seed)!;

/** La acción de quien ha entendido la puerta. */
function right(s: TrialState): TrialInput {
  switch (s.phase) {
    case "MEET": case "OUT": return { type: "PICK", option: 0 };
    case "OFFER": return { type: "PICK", option: 1 };
    case "DEFEND": return { type: "PICK", option: 0 };
    case "REVEAL": return { type: "REVEAL", stone: decidingStones(s)[0]! };
    case "TOGETHER": case "ALONE": {
      const gap = s.board!.placed.findIndex((n) => n === null);
      return gap < 0 ? { type: "CHECK" } : { type: "PLACE", stone: gap, note: trialNotes(s)[gap]! };
    }
    case "EXPLAIN": return { type: "PICK", option: PUERTA.why.answer };
    case "EYES": return { type: "USE" };
    default: return { type: "NEXT" };
  }
}
/** Cada paso pasa por el disco: lo guardado tiene que bastar para seguir. */
const disk = (s: TrialState): TrialState => TrialStateSchema.parse(JSON.parse(JSON.stringify(s)));
function play(first: TrialStep, choose: (s: TrialState, turn: number) => TrialInput = right, until: (s: TrialState) => boolean = () => false, limit = 400) {
  let step = first, turns = 0;
  const effects: TrialEffect[] = [...first.effects], path: string[] = [step.state.phase];
  while (step.state.phase !== "DONE" && !until(step.state) && turns++ < limit) {
    step = stepTrial(PUERTA, disk(step.state), choose(step.state, turns));
    effects.push(...step.effects);
    if (path.at(-1) !== step.state.phase) path.push(step.state.phase);
  }
  return { state: step.state, effects, path, turns };
}
const at = (phase: TrialState["phase"], hero: Hero = "nova", seed = 1) => play(start(hero, seed), right, (s) => s.phase === phase).state;
const said = (effects: TrialEffect[]) => effects.flatMap((e) => (e.type === "SAY" ? [e.line.text] : []));
/** Llena la fila con una luz equivocada y la escucha. */
function miss(s: TrialState, stone = 11): TrialStep {
  const good = trialNotes(s), wrong = good[(stone % 3) === 1 ? stone - 1 : stone - stone % 3 + 1]!;
  let st = s;
  s.board!.placed.forEach((n, i) => { if (n === null) st = stepTrial(PUERTA, st, { type: "PLACE", stone: i, note: i === stone ? wrong : good[i]! }).state; });
  return stepTrial(PUERTA, st, { type: "CHECK" });
}
function everyLine(node: unknown): Line[] {
  if (!node || typeof node !== "object") return [];
  const own = "who" in node && "voice" in node ? [node as Line] : [];
  return own.concat(...Object.values(node).map(everyLine));
}

describe("la puerta de la Torre: quién puede empezar", () => {
  it("solo empieza si los puntos la han abierto", () => {
    for (const hero of HEROES) {
      expect(startTrial(PUERTA, hero, closed(hero), 1)).toBeNull();
      expect(start(hero).state).toMatchObject({ hero, phase: "MEET", leaf: 1 });
    }
  });
  it("cerrada se puede mirar y dice qué pasa; abierta canta; ya cruzada no pide nada", () => {
    expect(knockDoor(PUERTA, closed("nova"), true)).toMatchObject({ door: "CLOSED", lines: [{ text: "Una puerta sin cerradura. Arriba hay doce luces apagadas." }, { text: "Aún no responde. Se despertará cuando aprendamos más." }] });
    expect(knockDoor(PUERTA, closed("nova"), false).lines).toHaveLength(1);
    expect(knockDoor(PUERTA, open("nova"), true)).toMatchObject({ door: "SINGING", lines: [] });
    const won = [...lived("nova"), greatTrialMoment(open("nova"), { ...ev("nova", 50) })!];
    expect(knockDoor(PUERTA, statusOf("nova", won), false)).toEqual({ door: "CROSSED", lines: [] });
  });
  it("se ve en el patio desde la primera aventura, se puede pasar de largo y se llega andando", () => {
    const patio = TORRE.beats.find((b) => b.id === "patio")!;
    if (patio.kind !== "WALK") throw new Error("patio");
    const door = patio.spots.find((p) => p.activity === "TRIAL")!;
    expect(door).toMatchObject({ optional: true, lines: [] });
    expect(isWalkable(SCENES.torre, door.stand)).toBe(true);
  });
  it("decir «Ahora no» no gasta nada", () => {
    const s = start().state, later = stepTrial(PUERTA, s, { type: "PICK", option: 1 });
    expect(later).toEqual({ state: s, effects: [{ type: "LEAVE" }] });
  });
});

describe("la puerta de la Torre: las filas", () => {
  it("hay 240 y las dos ideas se separan siempre en las luces 4, 6, 7 y 9", () => {
    const rows = new Set<string>();
    for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) for (let c = 1; c <= 6; c++) if (new Set([a, b, c]).size === 3) {
      const [mirror, repeat] = [trialIdea([a, b, c], "MIRROR_FIRST"), trialIdea([a, b, c], "REPEAT_FIRST")];
      expect(mirror.flatMap((n, i) => (n === repeat[i] ? [] : [i]))).toEqual([3, 5, 6, 8]);
      rows.add(mirror.join()).add(repeat.join());
    }
    expect(rows.size).toBe(240);
    expect(trialIdea([1, 2, 3], "MIRROR_FIRST")).toEqual([1, 2, 3, 3, 2, 1, 1, 2, 3, 3, 2, 1]);
    expect(trialIdea([1, 2, 3], "REPEAT_FIRST")).toEqual([1, 2, 3, 1, 2, 3, 3, 2, 1, 3, 2, 1]);
  });
  it("lo que se ve en la segunda hoja deja un solo orden posible, y nunca basta con mirar el final", () => {
    const loose = new Set<number>();
    for (let seed = 0; seed < 200; seed++) {
      const s = at("ALONE", "max", seed), shown = s.board!.placed.flatMap((n, i) => (n === null ? [] : [i]));
      expect(shown.slice(0, 3)).toEqual([0, 1, 2]);
      expect(shown).toHaveLength(4);
      loose.add(shown[3]!);
      const fits = (["MIRROR_FIRST", "REPEAT_FIRST"] as const).filter((o) => { const n = trialIdea(s.row!.trio, o); return shown.every((i) => n[i] === s.board!.placed[i]); });
      expect(fits).toEqual([s.row!.order]);
    }
    expect([...loose].sort()).toEqual([3, 5, 6, 8]);
  });
  it("la segunda hoja lleva el orden contrario al de la primera, y los dos órdenes salen", () => {
    const orders = new Set<string>();
    for (let seed = 0; seed < 60; seed++) {
      const one = at("DEFEND", "nova", seed).row!, two = at("ALONE", "nova", seed).row!;
      expect(two.order).not.toBe(one.order);
      expect(two.trio).not.toEqual(one.trio);
      orders.add(one.order);
    }
    expect(orders.size).toBe(2);
  });
  it("nunca salen seguidos los mismos tres números", () => {
    for (let seed = 0; seed < 700; seed++) expect(at("ALONE", "nova", seed).row!.trio).not.toEqual(at("DEFEND", "nova", seed).row!.trio);
  });
  it("cada intento trae otra fila", () => {
    let s = at("ALONE");
    for (let i = 0; i < 25; i++) {
      const before = trialNotes(s).join();
      for (let k = 0; k < 3; k++) { s = miss(s).state; if (s.phase === "OFFER") s = stepTrial(PUERTA, s, { type: "PICK", option: 1 }).state; }
      expect(s.phase).toBe("OUT");
      s = stepTrial(PUERTA, s, { type: "PICK", option: 0 }).state;
      expect(trialNotes(s).join()).not.toBe(before);
    }
  });
});

describe("la puerta de la Torre: jugarla", () => {
  it.each(HEROES)("%s la termina sin pantalla, pasando por todo, y gana la forma una sola vez", (hero) => {
    const run = play(start(hero));
    expect(run.path).toEqual(["MEET", "EXAMPLE", "DEFEND", "REVEAL", "TOGETHER", "ALONE", "EXPLAIN", "ROOM", "EYES", "DONE"]);
    expect(run.effects.filter((e) => e.type === "TRIAL_PASSED")).toEqual([{ type: "TRIAL_PASSED", assistance: "A0" }]);
    expect(run.effects.slice(-3)).toEqual([expect.objectContaining({ type: "SAY" }), { type: "OPEN_PLACE", place: "techdomo" }, { type: "FINISH" }]);
    const moment = greatTrialMoment(open(hero), { ...ev(hero, 50), assistance: "A0" })!;
    const after = statusOf(hero, [...lived(hero), moment, { ...moment, eventId: "run_puerta.repe" }]);
    expect(after.formTier).toBe(2);
    expect(statusOf(hero, [moment]).formTier).toBe(2);
    expect(startTrial(PUERTA, hero, after, 9)).toBeNull();
  });
  it("la forma se gana al encender la última luz, antes de explicar nada", () => {
    const s = play(start(), right, (x) => x.phase === "ALONE" && !x.board!.placed.includes(null)).state;
    const last = stepTrial(PUERTA, s, { type: "CHECK" });
    expect(last.state.phase).toBe("EXPLAIN");
    expect(last.effects.map((e) => e.type)).toEqual(["SONG_COMPLETE", "TRIAL_PASSED"]);
  });
  it("defender la idea que no era no es un fallo, y se reconoce de quién era", () => {
    const s = at("DEFEND"), mine = s.row!.order === "MIRROR_FIRST" ? 0 : 1;
    for (const [option, text] of [[mine, "¡Era la tuya! Esa luz lo demuestra."], [1 - mine, "¡Era la mía! Qué bien que hayamos mirado."]] as const) {
      const r = stepTrial(PUERTA, stepTrial(PUERTA, s, { type: "PICK", option }).state, { type: "REVEAL", stone: 3 });
      expect(said(r.effects)).toEqual([text]);
      expect(r.state).toMatchObject({ phase: "TOGETHER", board: { misses: 0 } });
      expect(r.state.board!.placed[3]).toBe(trialNotes(s)[3]);
    }
  });
  it("destapar donde coinciden deja la luz puesta; a la segunda brillan las que deciden", () => {
    let s = at("REVEAL");
    for (const [stone, glow] of [[4, []], [10, [3, 5, 6, 8]]] as const) {
      const r = stepTrial(PUERTA, s, { type: "REVEAL", stone });
      expect(said(r.effects)).toEqual(["Ahí las dos dicen lo mismo. Prueba en otra."]);
      s = r.state;
      expect(s.board).toMatchObject({ misses: 0 });
      expect(glowingStones(s)).toEqual(glow);
    }
    expect(stepTrial(PUERTA, s, { type: "REVEAL", stone: 4 })).toEqual({ state: s, effects: [] });
    s = stepTrial(PUERTA, s, { type: "REVEAL", stone: 8 }).state;
    expect(s.board!.placed.flatMap((n, i) => (n === null ? [] : [i]))).toEqual([0, 1, 2, 4, 8, 10]);
  });
  it("un fallo es escuchar la fila entera con una luz mal: se para ahí y lo de antes se queda", () => {
    const s = at("TOGETHER");
    expect(stepTrial(PUERTA, s, { type: "CHECK" })).toEqual({ state: s, effects: [] });
    const r = miss(s, 7), good = trialNotes(s);
    expect(r.effects[0]).toEqual({ type: "WRONG_STONE", stone: 7 });
    expect(said(r.effects)).toEqual(["Casi. La canción se ha parado en esta luz."]);
    expect(r.state.board).toMatchObject({ misses: 1, placed: [...good.slice(0, 7), null, null, null, null, null] });
  });
  it("las luces que ya suenan no se pueden cambiar", () => {
    for (const s of [at("TOGETHER"), at("ALONE")]) for (const [stone, n] of s.board!.placed.entries()) if (n !== null)
      for (const note of [null, (n % 6) + 1]) expect(stepTrial(PUERTA, s, { type: "PLACE", stone, note })).toEqual({ state: s, effects: [] });
  });
  it.each(["TOGETHER", "ALONE"] as const)("al tercer fallo en %s la fila se apaga y se sigue en la misma hoja con otra", (phase) => {
    let s = at(phase), last: TrialStep | null = null;
    for (let i = 0; i < 3; i++) { last = miss(s); s = last.state; if (s.phase === "OFFER") s = stepTrial(PUERTA, s, { type: "PICK", option: 1 }).state; }
    expect(last!.effects.map((e) => e.type)).toContain("LIGHTS_OUT");
    expect(s).toMatchObject({ phase: "OUT", leaf: phase === "TOGETHER" ? 1 : 2 });
    expect(stepTrial(PUERTA, s, { type: "PICK", option: 1 })).toEqual({ state: s, effects: [{ type: "OPEN_ACTIVITY", activity: "SONGS" }] });
    expect(stepTrial(PUERTA, s, { type: "PICK", option: 2 })).toEqual({ state: s, effects: [{ type: "LEAVE" }] });
    const again = stepTrial(PUERTA, s, { type: "PICK", option: 0 }).state;
    expect(again).toMatchObject({ phase: phase === "TOGETHER" ? "DEFEND" : "ALONE", leaf: phase === "TOGETHER" ? 1 : 2, board: { misses: 0, hints: 0 } });
    expect(play({ state: again, effects: [] }).state.phase).toBe("DONE");
  });
  it.each(["TOGETHER", "ALONE"] as const)("las pistas de %s valen, son dos, nunca dan la respuesta y se apuntan como ayuda", (phase) => {
    let s = at(phase);
    const placed = s.board!.placed, texts: string[] = [];
    for (let i = 0; i < 4; i++) { const r = stepTrial(PUERTA, s, { type: "HINT" }); texts.push(...said(r.effects)); s = r.state; }
    expect(texts).toEqual([phase === "TOGETHER" ? "Miradla en grupos de tres." : "Imagina las dos ideas. ¿En cuál encaja la luz suelta?", "Cada grupo es igual que el primero, o está al revés."]);
    expect(s.board!.placed).toEqual(placed);
    expect(play({ state: s, effects: [] }).effects).toContainEqual({ type: "TRIAL_PASSED", assistance: "A1" });
  });
  it("la pantalla ofrece la respuesta una sola vez; aceptarla anula esa fila y no abre nada", () => {
    const s = at("ALONE"), offer = miss(s);
    expect(offer.state.phase).toBe("OFFER");
    const seen = stepTrial(PUERTA, offer.state, { type: "PICK", option: 0 });
    expect(seen.effects[0]).toEqual({ type: "SHOW_ANSWER", notes: trialNotes(s) });
    expect(said(seen.effects)).toEqual(["Ya están todas… y la puerta no se mueve.", "Creo que quiere oír cómo lo pensamos. ¿Vamos con otra?"]);
    expect(seen.effects.map((e) => e.type)).not.toContain("TRIAL_PASSED");
    expect(seen.state).toMatchObject({ phase: "ALONE", leaf: 2, board: { misses: 0 } });
    expect(trialNotes(seen.state)).not.toEqual(trialNotes(s));
    expect(miss(seen.state).state.phase).toBe("ALONE");
    const no = stepTrial(PUERTA, offer.state, { type: "PICK", option: 1 });
    expect(said(no.effects)).toEqual(["Gracias. Esta la queremos pensar."]);
    expect(no.state).toMatchObject({ phase: "ALONE", board: offer.state.board! });
    expect(miss(at("TOGETHER")).state.phase).toBe("TOGETHER");
  });
  it("una razón equivocada recibe su respuesta y deja volver a pensar", () => {
    const s = at("EXPLAIN");
    PUERTA.why.options.forEach((o, option) => {
      const r = stepTrial(PUERTA, s, { type: "PICK", option });
      expect(r.state.phase).toBe(option === PUERTA.why.answer ? "ROOM" : "EXPLAIN");
      expect(said(r.effects)).toEqual([o.reply?.text ?? "¡Eso es! Lo has explicado tú, y ahora lo sé yo."]);
    });
  });
  it("tocar cualquier cosa en cualquier momento no rompe, no gana dos veces y siempre deja terminar", () => {
    let k = 11;
    const r = (n: number) => (k = (k * 48271) % 2147483647) % n;
    const any = (): TrialInput => [
      { type: "NEXT" } as const, { type: "CHECK" } as const, { type: "HINT" } as const, { type: "USE" } as const, { type: "PICK", option: r(5) - 1 } as const,
      { type: "REVEAL", stone: r(14) - 1 } as const, { type: "PLACE", stone: r(14) - 1, note: r(7) } as const,
    ][r(7)]!;
    for (let game = 0; game < 80; game++) {
      const run = play(start(HEROES[game % 2], game), (s, t) => (t % 3 ? any() : right(s)), undefined, 3000);
      expect(run.state.phase).toBe("DONE");
      expect(run.effects.filter((e) => e.type === "TRIAL_PASSED")).toHaveLength(1);
    }
  });
});

describe("la puerta de la Torre: cerrar y volver", () => {
  const won = (hero: Hero) => statusOf(hero, [...lived(hero), greatTrialMoment(open(hero), { ...ev(hero, 50) })!]);
  it("antes de ganarla sigue exactamente donde estaba", () => {
    for (const phase of ["MEET", "EXAMPLE", "DEFEND", "REVEAL", "TOGETHER", "ALONE"] as const)
      expect(resumeTrial(PUERTA, disk(at(phase)), "nova", open("nova"), 5)!.state).toEqual(at(phase));
    const offer = miss(at("ALONE")).state;
    expect(resumeTrial(PUERTA, disk(offer), "nova", open("nova"), 5)!.state).toEqual(offer);
  });
  it("si la fila se había apagado, vuelve con otra y conserva la hoja abierta", () => {
    let s = at("ALONE");
    for (let i = 0; i < 3; i++) { s = miss(s).state; if (s.phase === "OFFER") s = stepTrial(PUERTA, s, { type: "PICK", option: 1 }).state; }
    expect(resumeTrial(PUERTA, disk(s), "nova", open("nova"), 5)!.state).toMatchObject({ phase: "ALONE", leaf: 2, board: { misses: 0 } });
  });
  it("después de ganarla enseña la transformación entera, sin preguntar otra vez", () => {
    for (const phase of ["EXPLAIN", "ROOM"] as const) expect(resumeTrial(PUERTA, disk(at(phase)), "nova", won("nova"), 5)!.state.phase).toBe("ROOM");
    expect(resumeTrial(PUERTA, disk(at("EYES")), "nova", won("nova"), 5)!.state.phase).toBe("EYES");
    expect(resumeTrial(PUERTA, { ...at("EYES"), phase: "DONE" }, "nova", won("nova"), 5)).toBeNull();
  });
  it("no enseña una transformación que no está guardada, ni sigue una prueba que ya no toca", () => {
    expect(resumeTrial(PUERTA, disk(at("ROOM")), "nova", open("nova"), 5)!.state.phase).toBe("MEET");
    expect(resumeTrial(PUERTA, disk(at("ALONE")), "nova", closed("nova"), 5)).toBeNull();
    expect(resumeTrial(PUERTA, disk(at("ALONE")), "nova", won("nova"), 5)).toBeNull();
  });
  it.each([
    ["nada", undefined], ["texto roto", "{"], ["otra prueba", { trialId: "trial.other" }], ["otro héroe", { hero: "max" }],
    ["una fila imposible", { row: { trio: [1, 1, 2], order: "MIRROR_FIRST", loose: 3 } }], ["una luz visible cambiada", { board: { placed: [6, 6, 6, 6, 1, 1, 1, 1, 1, 1, 1, 1], revealed: [], misses: 0, hints: 0 } }],
    ["un tablero corto", { board: { placed: [1], revealed: [], misses: 0, hints: 0 } }], ["demasiados fallos", { misses: 3 }],
    ["sin tablero", { board: null }], ["sin fila", { row: null }],
  ])("con %s guardado empieza de nuevo y se puede terminar", (_, patch) => {
    const base = at("ALONE"), saved = !patch || typeof patch !== "object" ? patch : "misses" in patch ? { ...base, board: { ...base.board!, ...patch } } : { ...base, ...patch };
    const back = resumeTrial(PUERTA, saved, "nova", open("nova"), 5)!;
    expect(back.state.phase).toBe("MEET");
    expect(play(back).state.phase).toBe("DONE");
  });
});

describe("la puerta de la Torre: un guardado que se contradice", () => {
  const rowed = (s: TrialState, row: NonNullable<TrialState["row"]>, extra: number[] = []): TrialState => ({
    ...s, row, board: { ...s.board!, revealed: extra, placed: trialIdea(row.trio, row.order).map((n, i) => (i < 3 || i === row.loose || extra.includes(i) ? n : null)) },
  });
  const cases: [string, () => TrialState][] = [
    ["dos números iguales en el grupo", () => rowed(at("ALONE"), { ...at("ALONE").row!, trio: [1, 1, 2] })],
    ["la luz que decide ya destapada", () => rowed(at("REVEAL"), at("REVEAL").row!, [3])],
    ["ninguna idea elegida", () => ({ ...at("REVEAL"), defended: null })],
    ["la segunda hoja en la primera", () => ({ ...rowed(at("ALONE"), { ...at("ALONE").row!, loose: null }), leaf: 1 })],
    ["la segunda hoja sin luz suelta", () => rowed(at("ALONE"), { ...at("ALONE").row!, loose: null })],
    ["una luz suelta que no decide", () => rowed(at("ALONE"), { ...at("ALONE").row!, loose: 4 })],
    ["la fila ya encendida al comparar", () => { const s = at("REVEAL"); return { ...s, board: { ...s.board!, placed: trialIdea(s.row!.trio, s.row!.order) } }; }],
    ["una luz tapada ya puesta al comparar", () => { const s = at("REVEAL"); return { ...s, board: { ...s.board!, placed: s.board!.placed.map((n, i) => (i === 3 ? s.row!.trio[0] : n)) } }; }],
    ["las luces destapadas antes de elegir", () => rowed(at("DEFEND"), at("DEFEND").row!, [3, 5, 6, 8])],
    ["la fila encendida antes de elegir", () => { const s = at("DEFEND"); return { ...s, board: { ...s.board!, placed: trialIdea(s.row!.trio, s.row!.order) } }; }],
    ["una semilla imposible", () => ({ ...at("ALONE"), seed: 1e300 })],
    ["un número de filas imposible", () => ({ ...at("ALONE"), dealt: 1e300 })],
  ];
  it.each(cases)("con %s empieza de nuevo", (_, saved) => {
    expect(resumeTrial(PUERTA, saved(), "nova", open("nova"), 5)!.state.phase).toBe("MEET");
  });
});

describe("la puerta de la Torre: nada deja sin salida", () => {
  it("cualquier guardado que se acepte se puede terminar", () => {
    let x = 7; const rnd = (n: number) => (x = (Math.imul(x, 48271) >>> 0) % 2147483647) % n;
    const phases = ["DEFEND", "REVEAL", "TOGETHER", "ALONE", "OFFER"] as const, seen = new Set<string>();
    for (let i = 0; i < 600; i++) {
      const base = at(phases[i % 4]!, "nova", i % 40), good = trialNotes(base), revealed = base.board!.placed.flatMap((_, k) => (rnd(8) === 0 ? [k] : []));
      const saved: TrialState = {
        ...base, phase: rnd(5) ? base.phase : phases[rnd(5)]!, defended: rnd(3) ? base.defended : null, offered: rnd(2) === 0,
        board: { ...base.board!, revealed, misses: rnd(4), hints: rnd(3), placed: good.map((n, k) => (k < 3 || revealed.includes(k) || k === base.row!.loose || rnd(12) === 0 ? n : null)) },
      };
      const back = resumeTrial(PUERTA, saved, "nova", open("nova"), i)!;
      if (back.state.phase !== "MEET") seen.add(back.state.phase);
      expect(play(back, right, () => false, 80).state.phase).toBe("DONE");
    }
    expect([...seen].sort()).toEqual([...phases].sort());
  });
});

describe("la puerta de la Torre: semillas raras", () => {
  it.each([NaN, Infinity, -Infinity, 1e300, -7, 2.5, Date.now()])("con %s empieza, se guarda y se retoma igual", (seed) => {
    const s = play(startTrial(PUERTA, "nova", open("nova"), seed)!, right, (st) => st.phase === "ALONE").state;
    expect(s.phase).toBe("ALONE");
    expect(resumeTrial(PUERTA, JSON.parse(JSON.stringify(s)), "nova", open("nova"), 5)!.state).toEqual(s);
  });
});

describe("la puerta de la Torre: lo que se dice", () => {
  it("cada momento dice lo suyo al entrar, y nunca hablan más de dos", () => {
    const texts = (p: TrialState["phase"], hero: Hero = "nova") => trialScene(PUERTA, at(p, hero)).lines.map((l) => l.text);
    expect(texts("MEET")).toEqual(["Se abre con una canción. Y nunca canta dos veces la misma.", "¿Lo intentamos? Si hoy no sale, no perdemos nada."]);
    expect(texts("ALONE")).toEqual(["Aquí no hay tarjetas. Fíjate bien en la luz suelta.", "Enciende las que faltan."]);
    expect(trialScene(PUERTA, miss(at("ALONE")).state).lines.map((l) => l.text)).toEqual(["Puedo abrirla yo. Así terminamos antes."]);
    for (const hero of HEROES) {
      const run = play(start(hero), right), who = (ls: Line[]) => new Set(ls.flatMap((l) => castLine(l, hero)?.who ?? []));
      expect(run.state.phase).toBe("DONE");
      for (const p of ["MEET", "EXAMPLE", "DEFEND", "REVEAL", "TOGETHER", "ALONE", "EXPLAIN", "ROOM", "EYES"] as const) expect(who(trialScene(PUERTA, at(p, hero)).lines).size).toBeLessThanOrEqual(2);
    }
  });
  it("el ejemplo trae sus filas, y los botones de la fila su texto", () => {
    expect(PUERTA.scenes.EXAMPLE.map((l) => l.show ?? null)).toEqual([null, [1, 2, 2, 1], [1, 2, 2, 1, 1, 2, 2, 1], [1, 2, 1, 2, 2, 1, 2, 1]]);
    expect(PUERTA.buttons).toMatchObject({ check: "Escuchar la canción", hint: "Una pista" });
  });
  it("la sala sigue las cuatro fases del Libro I, en orden, y solo la metamorfosis va sin voz", () => {
    expect(PUERTA.room.map((r) => r.cue)).toEqual(["ENTER", "RESONANCE", "MEMORIES", "ATTUNE", "REST", "EMERGE", "EMERGE", "EMERGE", "BOND"]);
    for (const r of PUERTA.room) expect(!!r.line).toBe(r.cue !== "REST");
  });
  it("cada frase está grabada con ese texto y con la voz de quien la dice", () => {
    const prefix = { max: "max_m", nova: "nova_n", pixel: "pixel_p", static: "static_l", nulls: "nulls_n" };
    const lines = everyLine(PUERTA);
    expect(lines.length).toBeGreaterThan(45);
    for (const hero of HEROES) for (const line of lines) {
      const cast = castLine(line, hero);
      if (!cast) continue;
      expect([cast.voice, VOICES[cast.voice]?.text]).toEqual([cast.voice, cast.text]);
      expect(cast.voice.startsWith(prefix[cast.who])).toBe(true);
      expect(words(line.text)).toBeLessThanOrEqual(16);
    }
    expect(JSON.stringify(PUERTA, (k, v) => (k === "who" || k === "voice" ? undefined : v))).not.toMatch(/static/i);
  });
  it.each([
    ["más de dos personajes", (p: any) => { p.scenes.ALONE.push({ who: "buddy", text: "Hola.", voice: { max: "max_m001", nova: "nova_n000" } }); }],
    ["la razón correcta", (p: any) => { p.why.answer = 7; }],
    ["necesita su respuesta", (p: any) => { delete p.why.options[(p.why.answer + 1) % 3].reply; }],
    ["cuatro fases", (p: any) => { p.room.splice(1, 1); }],
  ] as [string, (p: any) => void][])("un guion mal escrito avisa: %s", (message, edit) => {
    const p = structuredClone(PUERTA) as any; edit(p);
    expect(TrialScriptSchema.safeParse(p).error?.issues.map((i) => i.message).join("\n") ?? "válido").toContain(message);
  });
});

describe("los recuerdos de la sala", () => {
  it("salen solo de lo que se ha vivido: hasta cinco, distintos, y sin ninguno no se inventan", () => {
    const keys = TORRE.beats.flatMap((b) => [
      ..."award" in b && b.award ? [b.award] : [], ...b.kind === "WALK" ? b.spots.flatMap((p) => p.award ?? []) : [], ...b.kind === "CHOICE" ? b.options.flatMap((o) => o.award ?? []) : [],
    ]);
    const all = keys.map((a, i) => ev("nova", i, { kind: a.kind, meritKey: a.meritKey }));
    for (const e of all) expect([e.meritKey, memoriesOf([e], "nova")]).toEqual([e.meritKey, [expect.objectContaining({ text: expect.any(String) })]]);
    const some = memoriesOf([...all, ...all], "nova");
    expect(some).toHaveLength(5);
    expect(new Set(some.map((m) => m.text)).size).toBe(5);
    expect(some.map((m) => m.text)).toContain("Me lo explicaste");
    expect(memoriesOf(all, "max")).toEqual([]);
    expect(memoriesOf([ev("nova", 1, { kind: "SONG", level: 3, meritKey: "merit.song.torre_3" })], "nova")).toEqual([{ text: "Encendiste una canción", spark: "zei" }]);
  });
});

describe("la habilidad de la forma II", () => {
  it("cada héroe tiene la suya desde la forma II, abre el Techdomo y sale de la forma guardada", () => {
    for (const hero of HEROES) expect(abilityOf(hero, 1)).toBeNull();
    expect(abilityOf("nova", 2)).toEqual({ id: "TECH_SCAN", opens: ["techdomo"] });
    expect(abilityOf("max", 3)).toEqual({ id: "PATTERN_LOGIC", opens: ["techdomo"] });
    for (const hero of HEROES) for (const place of abilityOf(hero, 2)!.opens) expect(Object.keys(WORLD.places)).toContain(place);
  });
  it("lo que abre no hace falta para terminar ninguna historia", () => {
    expect(TORRE.beats.flatMap((b) => [b.place, ...b.opens])).not.toContain("techdomo");
  });
  it("se usa nada más salir y cada héroe ve lo suyo", () => {
    const use = (hero: Hero) => stepTrial(PUERTA, at("EYES", hero), { type: "USE" }).effects.flatMap((e) => (e.type === "SAY" ? castLine(e.line, hero)?.text ?? [] : []));
    expect(use("nova")).toEqual(["¡Hay un hilo de luz dentro! Llega hasta el Techdomo.", "El Techdomo siempre estuvo ahí. Nos faltaba saber mirar."]);
    expect(use("max")[0]).toBe("Es medio mapa. Si lo doblo como un espejo… ¡sale el Techdomo!");
  });
});
