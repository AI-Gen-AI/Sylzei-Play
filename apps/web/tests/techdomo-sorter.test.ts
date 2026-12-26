import { describe, expect, it } from "vitest";
import { FEATURES, SorterStateSchema, linesIn, words, type Hero, type Piece, type SorterLevel, type SorterState } from "@sylzei/content-schemas";
import {
  JOURNEY_POLICY, castLine, crossedIdeas, dealMachine, journeyStatus, glowingPieces, liveIdeas, nextMachineLevel, resumeSorter, sorterScene, splittingPieces, startSorter, stepSorter, trayFor, twinLessons,
  type Machine, type SorterEffect, type SorterInput, type SorterStep,
} from "@sylzei/core";
import { MAQUINA } from "../src/content/techdomo/maquina";

const HEROES = ["max", "nova"] as const, LEVELS = [1, 2, 3] as const;
const key = (p: Piece) => FEATURES.map((f) => p[f]).join("");
const pairs = (ps: readonly Piece[]) => ps.flatMap((a, i) => ps.slice(i + 1).map((b) => [a, b] as const));
const differ = (m: Machine, a: Piece, b: Piece) => m.features.filter((f) => a[f] !== b[f]);
const every = (fn: (m: Machine, level: SorterLevel, seed: number) => void) => { for (const level of LEVELS) for (let seed = 0; seed < 150; seed++) fn(dealMachine({ seed, dealt: seed % 4, level }), level, seed); };
const start = (hero: Hero = "nova", seed = 1, level: SorterLevel = 1): SorterStep => startSorter(MAQUINA, hero, 2, { seed, level, explained: false })!;

/** La acción de quien ha entendido la máquina. */
function right(s: SorterState): SorterInput {
  const m = dealMachine(s);
  switch (s.phase) {
    case "MEET": case "AGAIN": return { type: "PICK", option: 0 };
    case "WATCH": case "SHOW": return { type: "NEXT" };
    case "SCAN": return { type: "USE" };
    case "TEST": return liveIdeas(s).length === 1 ? { type: "NAME", feature: m.hidden } : { type: "TEST", piece: splittingPieces(s)[0]! };
    case "TEACH": {
      const twin = twinLessons(m)[0]!, wrong = s.placed.find((i) => !twin.includes(i)), missing = twin.find((i) => !s.placed.includes(i));
      if (wrong !== undefined) return { type: "PLACE", piece: wrong };
      return missing === undefined ? { type: "CHECK" } : { type: "PLACE", piece: missing };
    }
    case "EXPLAIN": return { type: "PICK", option: MAQUINA.why.answer };
  }
}
const disk = (s: SorterState): SorterState => SorterStateSchema.parse(JSON.parse(JSON.stringify(s)));
function play(first: SorterStep, until: (s: SorterState) => boolean, choose: (s: SorterState) => SorterInput = right, limit = 200) {
  let step = first; const effects: SorterEffect[] = [], path = [step.state.phase];
  for (let n = 0; n < limit && !until(step.state); n++) {
    step = stepSorter(MAQUINA, disk(step.state), choose(step.state));
    effects.push(...step.effects);
    if (path.at(-1) !== step.state.phase) path.push(step.state.phase);
  }
  return { state: step.state, effects, path };
}
const at = (phase: SorterState["phase"], hero: Hero = "nova", seed = 1, level: SorterLevel = 1) => play(start(hero, seed, level), (s) => s.phase === phase).state;
const said = (e: SorterEffect[]) => e.flatMap((x) => (x.type === "SAY" ? [x.line.text] : []));
const awards = (e: SorterEffect[]) => e.flatMap((x) => (x.type === "AWARD" ? [[x.award.kind, x.award.meritKey, x.assistance]] : []));
const place = (s: SorterState, ...pieces: number[]) => pieces.reduce((st, piece) => stepSorter(MAQUINA, st, { type: "PLACE", piece }).state, s);

describe("TC-144 · quién puede empezar", () => {
  it("hace falta la habilidad de la forma II, con los dos héroes", () => {
    for (const hero of HEROES) {
      expect(startSorter(MAQUINA, hero, 1, { seed: 1, level: 1, explained: false })).toBeNull();
      expect(startSorter(MAQUINA, hero, 2, { seed: 1, level: 1, explained: false })!.state).toMatchObject({ hero, phase: "MEET", level: 1 });
    }
  });
  it("«Ahora no» no gasta nada", () => {
    const s = start().state;
    expect(stepSorter(MAQUINA, s, { type: "PICK", option: 1 })).toEqual({ state: s, effects: [{ type: "LEAVE" }] });
  });
});

describe("TC-145 · las máquinas son justas", () => {
  it("los ejemplos descartan justo un rasgo, y la máquina nunca mira lo que necesita el taller", () => every((m, level) => {
    expect(m.features).toHaveLength(level === 1 ? 3 : 4);
    expect(m.hidden).not.toBe(m.target);
    const fits = m.features.filter((f) => m.examples.every((p) => trayFor(m, f, p) === trayFor(m, m.hidden, p)));
    expect([...fits].sort()).toEqual(m.features.filter((f) => f !== m.ruledOut).sort());
    expect(fits).toContain(m.target);
    expect(new Set(m.examples.map((p) => trayFor(m, m.hidden, p))).size).toBe(2);
    expect(new Set(m.examples.map(key)).size).toBe(4);
  }));
  it("siempre hay una prueba que decide y otra que no, y ninguna pieza se repite", () => every((m, level, seed) => {
    const s = { ...at("TEST"), seed, dealt: seed % 4, level };
    expect(new Set(m.tests.map(key)).size).toBe(6);
    const split = splittingPieces(s);
    expect(split.length).toBeGreaterThan(0);
    expect(split.length).toBeLessThan(6);
    expect(liveIdeas({ ...s, tested: [0, 1, 2, 3, 4, 5] })).toEqual([m.hidden]);
  }));
  it("las parejas que enseñan bien solo se diferencian en lo que importa, y son pocas", () => every((m, level) => {
    expect(new Set(m.lessons.map(key)).size).toBe(level === 1 ? 6 : 8);
    const good = pairs(m.lessons).filter(([a, b]) => differ(m, a, b).join() === m.target);
    expect(twinLessons(m)).toHaveLength(good.length);
    expect(good.length).toBe(level === 3 ? 1 : 2);
  }));
  it("un rasgo que no cambia en esta máquina es igual en todas las piezas", () => every((m) => {
    for (const f of FEATURES.filter((x) => !m.features.includes(x))) expect(new Set([...m.examples, ...m.tests, ...m.lessons, ...m.fresh].map((p) => p[f])).size).toBe(1);
  }));
  it("salen todas las combinaciones de lo que mira y lo que hace falta, y las dos bandejas", () => {
    const seen = new Set<string>(), trays = new Set<string>();
    every((m) => { seen.add(`${m.hidden}>${m.target}`); trays.add(`${m.hidden}${m.examples[0]![m.hidden]}${trayFor(m, m.hidden, m.examples[0]!)}`); });
    expect(seen.size).toBe(12);
    // La forma no cambia de sitio: lo redondo va siempre a la bandeja redonda, que es la izquierda.
    expect(trays.size).toBe(14);
  });
  it("la primera pide siempre la forma: una redonda en la bandeja cuadrada se ve mal sin explicarlo", () => every((m, level) => {
    if (level === 1) expect(m.target).toBe("shape");
    expect(m.left.shape).toBe(0);
  }));
  it("lo que pasa al final por la máquina incluye piezas en las que antes fallaba", () => every((m) => {
    expect(m.fresh.some((p) => trayFor(m, m.hidden, p) !== trayFor(m, m.target, p))).toBe(true);
    expect(new Set(m.fresh.map((p) => trayFor(m, m.target, p))).size).toBe(2);
  }));
});

describe("TC-146 · averiguar en qué se fija", () => {
  it("la habilidad descarta una idea con los dos héroes, con sus palabras, y no cuenta como ayuda", () => {
    for (const hero of HEROES) {
      const s = at("SCAN", hero), step = stepSorter(MAQUINA, s, { type: "USE" }), m = dealMachine(s);
      expect(step.effects[0]).toEqual({ type: "RULED_OUT", feature: m.ruledOut });
      expect(step.effects.flatMap((e) => (e.type === "SAY" ? [castLine(e.line, hero)?.text] : [])).filter(Boolean)).toEqual([hero === "nova" ? "A este ojo no le llega luz. Ahí no se fija." : "En las dos bandejas hay de los dos tipos. Ahí no se fija."]);
      expect(liveIdeas(step.state)).toHaveLength(2);
      expect(step.state.hints).toBe(0);
    }
  });
  it("una pieza que no separa lo dice, y a la segunda brillan las que sí", () => {
    for (let seed = 0; seed < 40; seed++) {
      let s = at("TEST", "nova", seed), dull = 0;
      const split = splittingPieces(s);
      for (const piece of [0, 1, 2, 3, 4, 5].filter((i) => !split.includes(i)).slice(0, 2)) {
        const step = stepSorter(MAQUINA, s, { type: "TEST", piece });
        expect(step.effects[0]).toMatchObject({ type: "SORTED", splits: false });
        expect(said(step.effects)).toEqual(["Con esa pieza, las ideas que quedan dicen lo mismo. Prueba otra."]);
        s = step.state; dull++;
        expect(glowingPieces(s)).toEqual(dull >= 2 ? split : []);
      }
    }
  });
  it("dice cuántas ideas quedan, también al volver, y la que desmiente una pieza se tacha sin dar la respuesta", () => {
    for (const level of LEVELS) for (let seed = 0; seed < 40; seed++) {
      let s = at("TEST", "nova", seed, level);
      const text = () => sorterScene(MAQUINA, s).lines.map((l) => l.text), m = dealMachine(s);
      expect(text()).toEqual([level === 1 ? "Quedan dos ideas. Busca una pieza que manden a bandejas distintas." : "Quedan tres ideas. Busca una pieza que no manden todas a la misma bandeja."]);
      expect(crossedIdeas(s)).toEqual([]);
      while (liveIdeas(s).length > 1) {
        const before = crossedIdeas(s), step = stepSorter(MAQUINA, s, right(s)); s = step.state;
        const live = liveIdeas(s);
        if (live.length > 1) {
          expect(said(step.effects)).toEqual(["¡Esta sí! Ya podemos tachar una idea."]);
          expect(crossedIdeas(s)).toHaveLength(1);
          expect([...crossedIdeas(s), ...live, m.ruledOut].sort()).toEqual([...m.features].sort());
        } else expect(crossedIdeas(s)).toEqual(before);
        expect(m.features.length - 1 - crossedIdeas(s).length).toBeGreaterThanOrEqual(2);
      }
      expect(text()).toEqual(["Ya lo tenemos. ¿En qué se fija la máquina?"]);
    }
  });
  it("acertar antes de tener la prueba no vale", () => {
    const s = at("TEST"), m = dealMachine(s), step = stepSorter(MAQUINA, s, { type: "NAME", feature: m.hidden });
    expect(step).toMatchObject({ state: s, effects: [{ type: "SAY" }] });
    expect(said(step.effects)).toEqual(["Puede ser. Pero otra idea también encaja."]);
  });
  it("una idea desmentida enseña la pieza que la desmiente", () => {
    for (const level of LEVELS) for (let seed = 0; seed < 40; seed++) {
      let s = at("TEST", "max", seed, level);
      while (liveIdeas(s).length > 1) s = stepSorter(MAQUINA, s, right(s)).state;
      const m = dealMachine(s);
      for (const feature of m.features.filter((f) => f !== m.hidden && f !== m.ruledOut)) {
        const step = stepSorter(MAQUINA, s, { type: "NAME", feature }), shown = step.effects[0]!;
        if (shown.type !== "CONTRADICTED") throw new Error("CONTRADICTED");
        expect(s.tested).toContain(shown.piece);
        const p = m.tests[shown.piece]!;
        expect(trayFor(m, feature, p)).not.toBe(trayFor(m, m.hidden, p));
        // Explicarle por qué no es ya es una ayuda: probar nombres hasta acertar no vale lo mismo que pensarlo.
        expect(step.state).toEqual({ ...s, helped: true });
        expect(awards(stepSorter(MAQUINA, step.state, { type: "NAME", feature: m.hidden }).effects)[0]![2]).toBe("A1");
      }
    }
  });
  it("dice en qué se fijaba, paga una vez y nombra lo que necesita el taller", () => {
    const s = play(start(), (x) => x.phase === "TEST" && liveIdeas(x).length === 1).state, m = dealMachine(s);
    const step = stepSorter(MAQUINA, s, { type: "NAME", feature: m.hidden });
    expect(step.state.phase).toBe("SHOW");
    expect(awards(step.effects)).toEqual([["RECOGNIZE", "merit.techdomo.maquina_1.averiguar", "A0"]]);
    expect(said(step.effects)).toEqual([MAQUINA.say.found[m.hidden].text]);
    expect(sorterScene(MAQUINA, at("TEACH")).lines.map((l) => l.text)).toEqual([MAQUINA.say.needed.shape.text, "Vamos a enseñarle otra vez. Solo caben dos piezas."]);
  });
  it("la pista baja el premio de este paso, pero no el del siguiente", () => {
    const s = stepSorter(MAQUINA, at("TEST"), { type: "HINT" });
    expect(said(s.effects)).toEqual(["Mira una pieza. ¿A qué bandeja la mandaría cada idea?"]);
    const end = play({ state: s.state, effects: [] }, (x) => x.phase === "EXPLAIN");
    expect(awards(end.effects).map((a) => a[2])).toEqual(["A1", "A0"]);
  });
});

describe("TC-150 · un ejemplo hecho antes de enseñar, y la ayuda llega sola", () => {
  it("la primera vez enseña una pareja mala y una buena, sin resolver la suya", () => {
    every((m) => {
      expect(differ(m, ...m.demo.bad)).toEqual(m.features);
      expect(differ(m, ...m.demo.good)).toHaveLength(1);
      expect(differ(m, ...m.demo.good)).not.toContain(m.target);
    });
    const s = at("SHOW");
    expect(sorterScene(MAQUINA, s).lines.map((l) => l.text)).toEqual(["Estas dos son distintas en todo. No sabría en qué fijarse.", "Estas dos solo cambian en una cosa. Así aprende a mirar esa."]);
    expect(stepSorter(MAQUINA, s, { type: "NEXT" })).toEqual({ state: { ...s, phase: "TEACH" }, effects: [] });
    expect(play(start("nova", 1, 2), (x) => x.phase === "TEACH").path).not.toContain("SHOW");
  });
  it("al segundo fallo recuerda el ejemplo sin pedirlo, y eso cuenta como ayuda", () => {
    for (const level of LEVELS) {
      let s = at("TEACH", "max", 5, level);
      const m = dealMachine(s), bad = m.lessons.findIndex((_, i) => i > 0 && !twinLessons(m).some((t) => t.includes(0) && t.includes(i)));
      const one = stepSorter(MAQUINA, place(s, 0, bad), { type: "CHECK" });
      expect(one.state.helped).toBe(false);
      expect(one.effects.some((e) => e.type === "REMIND")).toBe(false);
      const two = stepSorter(MAQUINA, place(one.state, 0, bad), { type: "CHECK" });
      expect(two.effects.slice(-2)).toEqual([{ type: "REMIND" }, { type: "SAY", line: MAQUINA.say.teachHints[1] }]);
      s = two.state;
      expect(s.helped).toBe(true);
      expect(awards(play({ state: s, effects: [] }, (x) => x.phase === "EXPLAIN").effects)[0]).toEqual(["BUILD", `merit.techdomo.maquina_${level}.ensenar`, "A1"]);
    }
  });
});

describe("TC-147 · enseñar con dos piezas", () => {
  it("solo sirve la pareja igual en todo menos en lo que importa, y cada fallo dice por qué", () => {
    for (const level of LEVELS) for (let seed = 0; seed < 25; seed++) {
      const s = at("TEACH", "nova", seed, level), m = dealMachine(s);
      for (let a = 0; a < m.lessons.length; a++) for (let b = a + 1; b < m.lessons.length; b++) {
        const [pa, pb] = [m.lessons[a]!, m.lessons[b]!], step = stepSorter(MAQUINA, place(s, a, b), { type: "CHECK" }), first = step.effects[0]!;
        if (pa[m.target] === pb[m.target]) expect(first).toEqual({ type: "ONE_TRAY" });
        else if (differ(m, pa, pb).length === 1) expect(first).toEqual({ type: "TAUGHT", pieces: m.fresh });
        else {
          if (first.type !== "LEARNED_WRONG") throw new Error("LEARNED_WRONG");
          expect(differ(m, pa, pb)).toContain(first.feature);
          expect(first.feature).not.toBe(m.target);
          // La que ya no miraba solo se culpa cuando no hay otra; y la frase dice «ahora», porque ha cambiado.
          if (differ(m, pa, pb).some((f) => f !== m.target && f !== m.ruledOut)) expect(first.feature).not.toBe(m.ruledOut);
          expect(said(step.effects)[0]).toBe("Tus piezas cambian en más de una cosa. Ahora mira la que no es.");
          // Con lo que ha entendido, esa pieza acaba de verdad en la bandeja que no es.
          const like = first.piece[first.feature] === pa[first.feature] ? pa : pb;
          expect(like[m.target]).not.toBe(first.piece[m.target]);
          expect(first.tray).toBe(trayFor(m, m.target, like));
        }
      }
    }
  });
  it("caben dos: tocar una puesta la quita, y con menos de dos no se comprueba", () => {
    const s = at("TEACH");
    expect(place(s, 0, 1, 2).placed).toEqual([0, 1]);
    expect(place(s, 0, 1, 0).placed).toEqual([1]);
    expect(stepSorter(MAQUINA, place(s, 0), { type: "CHECK" })).toEqual({ state: place(s, 0), effects: [] });
    expect(place(s, 99).placed).toEqual([]);
  });
  it("al tercer fallo cambian las piezas y se sigue enseñando lo mismo", () => {
    for (let seed = 0; seed < 40; seed++) {
      let s = at("TEACH", "nova", seed, 2);
      const m = dealMachine(s), bad = m.lessons.findIndex((p, i) => i > 0 && !twinLessons(m).some((t) => t.includes(0) && t.includes(i)));
      for (let n = 1; n <= 3; n++) {
        const step = stepSorter(MAQUINA, place(s, 0, bad), { type: "CHECK" });
        s = step.state;
        expect(s.phase).toBe("TEACH");
        expect(s.placed).toEqual([]);
        expect(said(step.effects).includes("Cambiamos las piezas. Lo que sabemos sigue aquí.")).toBe(n === 3);
        expect(s.misses).toBe(n % 3);
      }
      const now = dealMachine(s);
      expect([now.hidden, now.target, now.features]).toEqual([m.hidden, m.target, m.features]);
      expect(now.lessons.map(key)).not.toEqual(m.lessons.map(key));
      expect(trayFor(now, now.target, m.lessons[0]!)).toBe(trayFor(m, m.target, m.lessons[0]!));
    }
  });
  it("hay dos pistas, y la tercera vez no pasa nada", () => {
    let s = at("TEACH");
    const heard: string[] = [];
    for (let n = 0; n < 3; n++) { const step = stepSorter(MAQUINA, s, { type: "HINT" }); s = step.state; heard.push(...said(step.effects)); }
    expect(heard).toEqual(["Pon una pieza de cada bandeja.", "Que sean iguales en todo, menos en lo que importa."]);
    expect(s.hints).toBe(2);
  });
});

describe("TC-148 · de principio a fin", () => {
  it("se termina con los dos héroes y todas las máquinas, y sigue con una más difícil", () => {
    for (const hero of HEROES) for (let seed = 0; seed < 30; seed++) {
      const end = play(start(hero, seed), (s) => s.phase === "AGAIN");
      expect(end.path).toEqual(["MEET", "WATCH", "SCAN", "TEST", "SHOW", "TEACH", "EXPLAIN", "AGAIN"]);
      expect(awards(end.effects)).toEqual([["RECOGNIZE", "merit.techdomo.maquina_1.averiguar", "A0"], ["BUILD", "merit.techdomo.maquina_1.ensenar", "A0"], ["TEACH", "merit.techdomo.explicar", "A0"]]);
      const two = play({ state: end.state, effects: [] }, (s) => s.phase === "AGAIN" && s.level === 2);
      expect(two.path).toEqual(["AGAIN", "WATCH", "SCAN", "TEST", "TEACH", "AGAIN"]);
      const four = play({ state: two.state, effects: [] }, (s) => s.phase === "AGAIN" && s.dealt === 3);
      expect(four.state.level).toBe(3);
    }
  });
  it("volver al mapa desde el final deja la siguiente máquina para otro día", () => {
    const s = at("AGAIN");
    expect(stepSorter(MAQUINA, s, { type: "PICK", option: 1 })).toEqual({ state: s, effects: [{ type: "LEAVE" }] });
  });
  it("las razones equivocadas se responden y no cierran la puerta", () => {
    const s = at("EXPLAIN");
    MAQUINA.why.options.forEach((o, i) => {
      const step = stepSorter(MAQUINA, s, { type: "PICK", option: i });
      expect(step.state.phase).toBe(i === MAQUINA.why.answer ? "AGAIN" : "EXPLAIN");
      expect(said(step.effects)).toHaveLength(1);
      expect(step.state.helped).toBe(i !== MAQUINA.why.answer);
    });
    const late = play(stepSorter(MAQUINA, s, { type: "PICK", option: 1 }), (x) => x.phase === "AGAIN");
    expect(awards(late.effects)).toEqual([["TEACH", "merit.techdomo.explicar", "A1"]]);
  });
  it("tocar al azar no rompe, no cobra dos veces y siempre se puede seguir", () => {
    for (let seed = 1; seed <= 60; seed++) {
      let r = seed; const rnd = (n: number) => (r = (r * 48271) % 2147483647) % n;
      const wild = (): SorterInput => ([{ type: "NEXT" }, { type: "USE" }, { type: "CHECK" }, { type: "HINT" }, { type: "PICK", option: rnd(4) - 1 }, { type: "TEST", piece: rnd(8) - 1 }, { type: "NAME", feature: FEATURES[rnd(4)]! }, { type: "PLACE", piece: rnd(10) - 1 }] as const)[rnd(8)]!;
      const mess = play(start(seed % 2 ? "nova" : "max", seed), () => false, wild, 300);
      expect(awards(mess.effects).filter((a) => a[1] === "merit.techdomo.explicar").length).toBeLessThanOrEqual(1);
      expect(play({ state: mess.state, effects: [] }, (s) => s.phase === "AGAIN").state.phase).toBe("AGAIN");
    }
  });
  it("al volver sigue donde estaba, y un guardado que no cuadra empieza limpio", () => {
    const opts = { seed: 9, level: 1 as const, explained: false }, mid = place(at("TEACH", "nova", 3), 1);
    expect(resumeSorter(MAQUINA, JSON.parse(JSON.stringify(mid)), "nova", 2, opts)!.state).toEqual(mid);
    expect(resumeSorter(MAQUINA, mid, "nova", 1, opts)).toBeNull();
    for (const broken of [null, {}, { ...mid, hero: "max" }, { ...mid, placed: [1, 1] }, { ...mid, placed: [7] }, { ...mid, tested: [2, 2] }, { ...mid, misses: 3 }, { ...mid, hints: 9 }, { ...mid, hints: 1, helped: false }, { ...mid, phase: "SHOW" }, { ...mid, phase: "SHOW", placed: [], level: 2 }, { ...mid, tested: [] }, { ...mid, sorterId: "sorter.otra.cosa" }])
      expect(resumeSorter(MAQUINA, broken, "nova", 2, opts)!.state).toMatchObject({ phase: "MEET", seed: 9 });
  });
  it("la siguiente máquina sale de lo que ya ha enseñado este héroe", () => {
    const e = (n: number, who = "char.nova") => ({ characterId: who, meritKey: `merit.techdomo.maquina_${n}.ensenar` });
    expect(nextMachineLevel([], "nova")).toBe(1);
    expect(nextMachineLevel([e(1)], "nova")).toBe(2);
    expect(nextMachineLevel([e(1), e(2), e(3)], "nova")).toBe(3);
    expect(nextMachineLevel([e(1), e(2)], "max")).toBe(1);
  });
  it("no hace falta para ninguna forma: los puntos de la II se alcanzan sin él", () => {
    expect(journeyStatus({ events: [], slotId: "slot_1", characterId: "char.nova", policy: JOURNEY_POLICY }).next!.toFormTier).toBe(2);
    expect(startSorter(MAQUINA, "nova", 1, { seed: 1, level: 1, explained: false })).toBeNull();
  });
});

describe("TC-149 · el texto", () => {
  it("cabe en un globo, no hay dos textos con la misma voz y no hablan más de dos", () => {
    const voices = new Map<string, string>();
    for (const l of linesIn(MAQUINA)) {
      expect(words(l.text)).toBeLessThanOrEqual(16);
      expect(["hero", "pixel"]).toContain(l.who);
      for (const v of typeof l.voice === "string" ? [l.voice] : Object.values(l.voice)) { expect(voices.get(v) ?? l.text).toBe(l.text); voices.set(v, l.text); }
    }
  });
});
