import type { TeachCase, TeachFeature, TeachPiece, TeachPlace } from "@sylzei/content-schemas";
import { teachFamily, teachPredict } from "@sylzei/core";
import { describe, expect, it } from "vitest";

import { HERO_SAYS, PIXEL_SAYS, textOf, voiceOf } from "../src/content/techdomo/frases.js";
import {
  TECH_DOMO_LEVELS, startTechdomo, stepTechdomo, techdomoPhrases,
  type TechdomoSession,
} from "../src/challenges/techdomo/session.js";

const home = (c: TeachCase, piece: number): TeachPlace => (c.pieces[piece]![c.target] === 0 ? "LEFT" : "RIGHT");
const begin = (s: TechdomoSession) => stepTechdomo(s, { kind: "begin" }).session;
const run = (s: TechdomoSession, action: Parameters<typeof stepTechdomo>[1]) => stepTechdomo(s, action);
const played = (level: number, seed: number) => begin(startTechdomo(level, seed));
const texts = (s: TechdomoSession) => techdomoPhrases(s).map(textOf);

function solved(s: TechdomoSession): TechdomoSession {
  for (const action of teachFamily.solve(s.case)) {
    s = run(s, action).session;
    if (s.phase === "won") return s;
  }
  return run(s, { kind: "check" }).session;
}

/** Un intento que falla de verdad: en enseñar, un grupo que deja otra regla; en predecir, una pieza mal puesta. */
function failStep(s: TechdomoSession): { session: TechdomoSession; effects: readonly { kind: string }[] } {
  const c = s.case;
  if (c.mode === "SPOT") {
    const right = c.pieces.findIndex((p, i) => c.trays[i] === home(c, i));
    return run(s, { kind: "place", piece: right, place: c.trays[right] === "LEFT" ? "RIGHT" : "LEFT" });
  }
  if (c.mode === "PREDICT") {
    const seen = [...c.examples, ...c.shown];
    for (let piece = 0; piece < c.pieces.length; piece++) {
      let t = s;
      for (let i = 0; i < c.pieces.length; i++) {
        const answer = teachPredict(c.features, seen, c.pieces[i]!);
        const place: TeachPlace = i === piece ? (answer === "LEFT" ? "RIGHT" : "LEFT") : answer;
        t = run(t, { kind: "place", piece: i, place }).session;
      }
      const failed = run(t, { kind: "check" });
      if (failed.session.phase === "failed") return failed;
    }
    throw Error("No failing prediction found");
  }
  const groups: number[][] = [];
  const walk = (from: number, group: number[]) => {
    if (group.length === c.slots) { groups.push([...group]); return; }
    for (let i = from; i < c.pieces.length; i++) walk(i + 1, [...group, i]);
  };
  walk(0, []);
  for (const group of groups) {
    let t = s;
    for (const piece of group) t = run(t, { kind: "place", piece, place: home(c, piece) }).session;
    const failed = run(t, { kind: "check" });
    if (failed.session.phase === "failed") return failed;
  }
  throw Error("No failing example group found");
}

const wrongTry = (s: TechdomoSession): TechdomoSession => failStep(s).session;

describe("sesión del Techdomo (3.6.7.04 a)", () => {
  it("declara los treinta niveles y cada uno con su forma de jugar", () => {
    expect(TECH_DOMO_LEVELS).toBe(30);
    for (let level = 1; level <= TECH_DOMO_LEVELS; level++) {
      const mode = startTechdomo(level, 7).case.mode;
      expect(mode).toBe(level === 7 ? "SPOT" : level > 20 ? "PREDICT" : "TEACH");
    }
  });

  it("los treinta niveles se terminan a la primera y no queda ninguno sin salida", () => {
    for (let level = 1; level <= TECH_DOMO_LEVELS; level++) {
      const s = solved(played(level, 4000 + level));
      expect(s.phase, `nivel ${level}`).toBe("won");
      expect(s.attempt, `nivel ${level}`).toBe(1);
      expect(s.failed, `nivel ${level}`).toBe(false);
      expect(techdomoPhrases(s).length, `nivel ${level}`).toBeGreaterThan(0);
    }
  });

  it("los treinta niveles se terminan también después de fallar, y fallar no cierra nada", () => {
    for (let level = 1; level <= TECH_DOMO_LEVELS; level++) {
      const failed = wrongTry(played(level, 5000 + level));
      expect(failed.failed, `nivel ${level}`).toBe(true);
      const next = failed.case.mode === "SPOT" ? failed : run(failed, { kind: "retry" }).session;
      if (failed.case.mode !== "SPOT") {
        expect(next.phase, `nivel ${level}`).toBe("play");
        expect(next.attempt, `nivel ${level}`).toBe(2);
        expect(texts(next).length, `nivel ${level}`).toBeGreaterThan(0);
      }
      const won = solved(next);
      expect(won.phase, `nivel ${level}`).toBe("won");
      expect(won.failed, `nivel ${level}`).toBe(true);
    }
  });

  it("al fallar enseñando se repite el caso; al fallar prediciendo llega otro (AC-177)", () => {
    for (const level of [1, 9, 14, 19, 21, 26, 30]) {
      const failed = wrongTry(played(level, 6000 + level));
      const next = run(failed, { kind: "retry" }).session;
      if (failed.case.mode === "PREDICT") expect(JSON.stringify(next.case), `nivel ${level}`).not.toBe(JSON.stringify(failed.case));
      else expect(JSON.stringify(next.case), `nivel ${level}`).toBe(JSON.stringify(failed.case));
    }
  });

  it("nada empieza hasta pulsar: colocar y quitar no prueban ni gastan intento (AC-168)", () => {
    let s = played(2, 77);
    const before = s.play;
    s = run(s, { kind: "place", piece: 0, place: "LEFT" }).session;
    expect(s.phase).toBe("play");
    s = run(s, { kind: "remove", piece: 0 }).session;
    expect(s.play.won).toBe(false);
    expect(s.play.placed).toEqual(before.placed);
    const early = run(s, { kind: "check" }).session;
    expect(early.phase).toBe("play");
    expect(early.failed).toBe(false);
    expect(early.attempt).toBe(1);
  });

  it("las frases y las ayudas salen en el orden de la maqueta", () => {
    const first = startTechdomo(1, 11);
    expect(texts(first)).toEqual([
      PIXEL_SAYS.u00, PIXEL_SAYS.u01, PIXEL_SAYS.t05, HERO_SAYS.t03,
    ]);
    const second = startTechdomo(2, 12, "shape");
    expect(texts(second)).toEqual([PIXEL_SAYS.t07]);
    const hole = startTechdomo(5, 13, "shape");
    expect(texts(hole)).toEqual([PIXEL_SAYS.u04, PIXEL_SAYS.u05, PIXEL_SAYS.u06]);
    const special = startTechdomo(10, 14, "color");
    const specialTexts = texts(special);
    expect(specialTexts[0]).toBe(PIXEL_SAYS.x11);
    expect(specialTexts[specialTexts.length - 1]).toBe(PIXEL_SAYS.x07);

    const hint = run(wrongTry(played(3, 15)), { kind: "retry" }).session;
    expect(texts(hint)).toEqual([HERO_SAYS.v05]);
    const thirdStep = run(wrongTry(hint), { kind: "retry" });
    expect(texts(thirdStep.session)).toEqual([HERO_SAYS.u09]);
    expect(thirdStep.effects).toEqual([
      { kind: "lit", pieces: teachFamily.solve(thirdStep.session.case).flatMap((a) => (a.kind === "place" ? [a.piece] : [])) },
    ]);
    const three = run(wrongTry(played(8, 16)), { kind: "retry" }).session;
    expect(texts(three)).toEqual([HERO_SAYS.u16]);
    const threeThird = run(wrongTry(three), { kind: "retry" }).session;
    expect(texts(threeThird)).toEqual([HERO_SAYS.u17]);
  });

  it("«a la primera» solo cuenta si no ha habido ningún fallo", () => {
    const clean = solved(played(1, 21));
    expect(texts(clean)).toContain(HERO_SAYS.t05);
    const retried = solved(run(wrongTry(played(1, 22)), { kind: "retry" }).session);
    expect(texts(retried)).not.toContain(HERO_SAYS.t05);
    expect(texts(retried)).toContain(HERO_SAYS.t06);
    const spot = played(7, 23);
    const right = spot.case.mode === "SPOT" ? spot.case.pieces.findIndex((p, i) => spot.case.mode === "SPOT" && spot.case.trays[i] === home(spot.case, i)) : -1;
    const tried = run(spot, { kind: "place", piece: right, place: spot.case.mode === "SPOT" && spot.case.trays[right] === "LEFT" ? "RIGHT" : "LEFT" }).session;
    expect(tried.phase).toBe("play");
    expect(tried.failed).toBe(true);
  });

  it("desde el tercer intento de predecir se tachan las ideas imposibles (AC-177)", () => {
    let s = played(26, 31);
    s = run(wrongTry(s), { kind: "retry" }).session;
    s = run(wrongTry(s), { kind: "retry" }).session;
    expect(s.attempt).toBe(3);
    const crossed = failStep(s);
    expect(crossed.session.phase).toBe("failed");
    expect(crossed.effects.some((e) => e.kind === "crossed" && ((e as { features?: unknown[] }).features ?? []).length > 0)).toBe(true);
    expect(texts(crossed.session).length).toBeGreaterThan(0);
  });

  it("ninguna frase es nueva y todas tienen grabación para los dos héroes", () => {
    const seen = new Set<string>();
    for (let level = 1; level <= TECH_DOMO_LEVELS; level++) {
      const intro = startTechdomo(level, 9000 + level);
      for (const say of techdomoPhrases(intro)) seen.add(say.who === "pixel" ? `pixel_${say.say}` : `hero_${say.say}`);
      let s = run(wrongTry(begin(intro)), { kind: "retry" }).session;
      for (const say of techdomoPhrases(s)) seen.add(say.who === "pixel" ? `pixel_${say.say}` : `hero_${say.say}`);
      for (const say of techdomoPhrases(solved(s))) seen.add(say.who === "pixel" ? `pixel_${say.say}` : `hero_${say.say}`);
    }
    expect(seen.size).toBeGreaterThan(20);
    for (const key of seen) {
      const [who, say] = key.split("_") as [string, string];
      const phrase = who === "pixel" ? { who: "pixel" as const, say: say as keyof typeof PIXEL_SAYS } : { who: "hero" as const, say: say as keyof typeof HERO_SAYS };
      expect(textOf(phrase).length, key).toBeGreaterThan(0);
      if (who === "pixel") expect(voiceOf(phrase, "nova"), key).toBe(`pixel_${say}`);
      else {
        expect(voiceOf(phrase, "nova"), key).toBe(`nova_${say}`);
        expect(voiceOf(phrase, "max"), key).toBe(`max_${say}`);
      }
    }
  });

  it("cuando ninguna pieza enseña el fallo, llega una más que lo descubre (AC-184)", () => {
    const c = teachFamily.generate(1, 1);
    if (c.mode !== "TEACH") throw Error("Nivel 1 debe ser enseñar");
    let s = played(1, 1);
    for (const piece of [1, 2]) s = run(s, { kind: "place", piece, place: home(c, piece) }).session;
    const failed = run(s, { kind: "check" });
    expect(failed.session.phase).toBe("failed");
    const learned = failed.session.learned!;
    const tray = (piece: Record<string, number>, f: TeachFeature) => (piece[f] === 0 ? "LEFT" : "RIGHT");
    const rest = c.pieces.filter((_, i) => i !== 1 && i !== 2);
    expect(rest.some((p) => tray(p as unknown as Record<string, number>, learned) !== tray(p as unknown as Record<string, number>, c.target))).toBe(false);
    const extra = failed.effects.find((e) => e.kind === "extra") as { piece: Record<string, number> } | undefined;
    expect(extra, "el caso del informe tiene que traer la pieza extra").toBeTruthy();
    expect(tray(extra!.piece, learned)).not.toBe(tray(extra!.piece, c.target));
  });

  it("tras cada intento la máquina enseña dónde pone cada pieza (AC-185)", () => {
    const c = teachFamily.generate(1, 1);
    let s = played(1, 1);
    for (const piece of [1, 2]) s = run(s, { kind: "place", piece, place: home(c, piece) }).session;
    const failed = run(s, { kind: "check" });
    const classified = failed.effects.find((e) => e.kind === "classified") as { placements: readonly { piece: number; tray: TeachPlace }[] } | undefined;
    expect(classified).toBeTruthy();
    expect(classified!.placements.map((x) => x.piece).sort()).toEqual([0, 3]);
    for (const x of classified!.placements) {
      expect(x.tray).toBe(c.pieces[x.piece]![failed.session.learned!] === 0 ? "LEFT" : "RIGHT");
    }
  });

  it("todo fallo de enseñar enseña el fallo o trae la pieza que lo descubre (AC-184)", () => {
    const tray = (piece: Record<string, number>, f: TeachFeature) => (piece[f] === 0 ? "LEFT" : "RIGHT");
    let seen = 0;
    for (let level = 1; level <= TECH_DOMO_LEVELS; level++) {
      for (let seed = 1; seed <= 8; seed++) {
        const c = teachFamily.generate(seed, level);
        if (c.mode !== "TEACH") continue;
        const groups: number[][] = [];
        const walk = (from: number, group: number[]) => {
          if (group.length === c.slots) { groups.push([...group]); return; }
          for (let i = from; i < c.pieces.length; i++) walk(i + 1, [...group, i]);
        };
        walk(0, []);
        for (const group of groups) {
          let s = played(level, seed);
          for (const piece of group) s = run(s, { kind: "place", piece, place: home(c, piece) }).session;
          const failed = run(s, { kind: "check" });
          if (failed.session.phase !== "failed") continue;
          seen++;
          const learned = failed.session.learned!;
          const rest = c.pieces.filter((_, i) => !group.includes(i));
          const visible = rest.some((p) => tray(p as unknown as Record<string, number>, learned) !== tray(p as unknown as Record<string, number>, c.target));
          const extra = failed.effects.find((e) => e.kind === "extra") as { piece: Record<string, number> } | undefined;
          if (!visible && !extra) throw Error(`nivel ${level} semilla ${seed} grupo ${group}: fallo invisible sin pieza extra`);
          if (extra && tray(extra.piece, learned) === tray(extra.piece, c.target)) throw Error("la pieza extra no descubre nada");
        }
      }
    }
    expect(seen).toBeGreaterThan(100);
  });

  it("el rasgo que la máquina entendió mal se dice con la frase aprobada", () => {
    const failed = wrongTry(played(3, 41));
    const learned = failed.learned!;
    const allowed: readonly TeachFeature[] = ["shape", "color", "hole", "size", "mark"];
    expect(allowed).toContain(learned);
    expect(techdomoPhrases(failed).map(textOf)).toContain(HERO_SAYS[learned === "hole" ? "v04" : learned === "size" ? "v02" : learned === "shape" ? "v03" : "v01"]);
  });

  it("TC-190b: un nivel abierto de cero no repite el cartel del nivel anterior", () => {
    // El cartel de las bandejas se enseña cuando cambia el rasgo. Al empezar un nivel se compara con el
    // nivel anterior; si no, el 8 abierto de cero volvía a decir la frase del 7 («Las redondas van aquí.»).
    for (let level = 2; level <= TECH_DOMO_LEVELS; level++) {
      for (let seed = 1; seed <= 3; seed++) {
        const where = `nivel ${level}, semilla ${seed}`;
        const fresh = startTechdomo(level, seed);
        expect(fresh.previousTarget, where).toBe(teachFamily.generate(seed, level - 1).target);
        const antes = teachFamily.generate(seed, level - 1);
        const dicho = texts(fresh);
        // En SPOT el cartel es la pista y sale siempre; en predecir no hay cartel. El fallo estaba en los
        // niveles de enseñar, que sí comparan con el rasgo del nivel anterior.
        if (fresh.case.mode === "TEACH" && fresh.case.target === antes.target) {
          // Con el fallo (sin rasgo anterior) salía el cartel de más; con el arreglo esas frases no están.
          const conFallo = texts({ ...fresh, previousTarget: undefined } as TechdomoSession);
          const cartel = conFallo.filter((t) => !dicho.includes(t));
          expect(cartel.length, `${where}: el fallo no añadía ningún cartel`).toBeGreaterThan(0);
          expect(dicho.filter((t) => !conFallo.includes(t)), `${where}: el arreglo se lleva frases de más`).toHaveLength(0);
        }
      }
    }
  });

  it("TC-190c: el nivel 8 abierto de cero no arrastra la frase del 7", () => {
    // Reproduce lo que vio QA: al pasar del 7 al 8 se quedaba «Las redondas van aquí.», que es el cartel
    // del 7. El 8 abierto de cero empieza sin cartel porque el rasgo es el mismo.
    const ocho = texts(startTechdomo(8, 1));
    expect(ocho).not.toContain("Las redondas van aquí.");
    expect(texts(startTechdomo(7, 1))).toContain("Las redondas van aquí.");
  });

  it("AC-190: cada nivel se juega entero, gana, falla, reintenta, pide pista y pasa al siguiente", () => {
    const teaches = (effects: readonly { kind: string }[]) => effects.some((e) => e.kind === "lit" || e.kind === "rule");
    for (let level = 1; level <= TECH_DOMO_LEVELS; level++) {
      for (let seed = 1; seed <= 3; seed++) {
        const where = `nivel ${level}, semilla ${seed}`;
        const fresh = startTechdomo(level, seed);
        expect(techdomoPhrases(fresh).length, `${where}: la entrada no dice nada`).toBeGreaterThan(0);
        const start = played(level, seed);
        expect(start.phase, where).toBe("play");
        const hint1 = run(start, { kind: "hint" });
        expect(teaches(hint1.effects), `${where}: la primera pista no enseña nada`).toBe(true);
        const hint2 = run(hint1.session, { kind: "hint" });
        expect(teaches(hint2.effects), `${where}: la segunda pista no enseña nada`).toBe(true);
        const won = solved(played(level, seed));
        expect(won.phase, `${where}: no se gana`).toBe("won");
        expect(texts(won).length, `${where}: al ganar no se dice nada`).toBeGreaterThan(0);
        const failed = failStep(played(level, seed)).session;
        if (failed.case.mode === "SPOT") {
          expect(failed.failed, `${where}: tocar una pieza buena no gasta el «a la primera»`).toBe(true);
          expect(solved(failed).phase, `${where}: tras fallar en el 7 ya no se puede ganar`).toBe("won");
        } else {
          expect(failed.phase, `${where}: no se llega a fallar`).toBe("failed");
          const again = run(failed, { kind: "retry" }).session;
          expect(again.phase, `${where}: el reintento no vuelve a jugar`).toBe("play");
          expect(again.attempt, `${where}: el reintento no cuenta`).toBe(failed.attempt + 1);
          expect(texts(again).length, `${where}: al reintentar no se dice nada`).toBeGreaterThan(0);
          expect(solved(again).phase, `${where}: tras reintentar no se puede ganar`).toBe("won");
        }
        if (level < TECH_DOMO_LEVELS) {
          const next = startTechdomo(level + 1, seed);
          expect(next.level, where).toBe(level + 1);
          expect(next.phase, where).toBe("intro");
        }
      }
    }
  });

  it("AC-191: comprobar sin tocar nada no gana nunca y ninguna estrategia ciega gana todos los niveles", () => {
    const niveles = TECH_DOMO_LEVELS;
    const semillas = [1, 2, 3];
    for (let level = 1; level <= niveles; level++) {
      for (const seed of semillas) {
        const s = run(played(level, seed), { kind: "check" }).session;
        expect(s.phase, `nivel ${level}, semilla ${seed}: gana sin tocar nada`).not.toBe("won");
      }
    }
    type Ciega = { readonly nombre: string; readonly elige: (piece: TeachPiece, i: number) => TeachPlace };
    const porRasgo = (nombre: string, rasgo: keyof TeachPiece): Ciega => ({
      nombre, elige: (piece) => (piece[rasgo] === 0 ? "LEFT" : "RIGHT"),
    });
    const ciegas: readonly Ciega[] = [
      { nombre: "todo a la izquierda", elige: () => "LEFT" },
      { nombre: "todo a la derecha", elige: () => "RIGHT" },
      { nombre: "alternando", elige: (_p, i) => (i % 2 === 0 ? "LEFT" : "RIGHT") },
      porRasgo("por forma", "shape"),
      porRasgo("por color", "color"),
      porRasgo("por agujero", "hole"),
      porRasgo("por tamaño", "size"),
      porRasgo("por dibujo", "mark"),
    ];
    const juega = (s: TechdomoSession, ciega: Ciega): TechdomoSession => {
      const c = s.case;
      if (c.mode === "SPOT") {
        const piece = ciega.nombre === "todo a la derecha" ? c.pieces.length - 1 : 0;
        return run(s, { kind: "place", piece, place: c.pieces[piece]![c.target] === 0 ? "RIGHT" : "LEFT" }).session;
      }
      const cuantas = c.mode === "TEACH" ? c.slots : c.pieces.length;
      let t = s;
      for (let i = 0; i < cuantas; i++) {
        t = run(t, { kind: "place", piece: i, place: ciega.elige(c.pieces[i]!, i) }).session;
      }
      return run(t, { kind: "check" }).session;
    };
    for (const ciega of ciegas) {
      let nivelesGanados = 0;
      for (let level = 1; level <= niveles; level++) {
        if (semillas.every((seed) => juega(played(level, seed), ciega).phase === "won")) nivelesGanados += 1;
      }
      expect(nivelesGanados, `«${ciega.nombre}» gana entero ${nivelesGanados} de ${niveles} niveles`).toBeLessThan(niveles);
    }
  });
});
