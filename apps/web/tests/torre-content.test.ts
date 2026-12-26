import { describe, expect, it } from "vitest";
import { JourneyEventSchema, StoryScriptSchema, StoryStateSchema, words, type Hero, type JourneyEvent, type Line, type StoryState } from "@sylzei/content-schemas";
import {
  JOURNEY_POLICY, castLine, currentBeat, freshSong, guideSpot, isFairSong, journeyStatus, newMoment, resumeStory, songNotes, startStory, stepStory,
  type StoryEffect, type StoryInput, type StoryStep,
} from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion";
import { FRESH_LEVELS, TORRE_SONGS, afterSong, bandOf, songHelp, songMerit } from "../src/content/torre/canciones";
import voces from "../src/content/torre/voces.json";

const VOICES = voces as Record<string, { text: string; spoken?: string }>;
const right = (state: StoryState): StoryInput => {
  const b = currentBeat(TORRE, state);
  switch (b.kind) {
    case "WALK": return { type: "ARRIVE", spotId: guideSpot(b, state).id };
    case "CHOICE": return { type: "PICK", option: b.options.findIndex((o) => !o.tempting) };
    case "TEACH": return { type: "PICK", option: b.answer };
    case "IDEAS": return { type: "REVEAL", stone: b.notes.findIndex((_, i) => b.ideas[0].notes[i] !== b.ideas[1].notes[i]) };
    case "BUILD": {
      const gap = state.board!.placed.findIndex((n) => n === null);
      return gap < 0 ? { type: "CHECK" } : { type: "PLACE", stone: gap, note: b.notes[gap]! };
    }
    default: return { type: "NEXT" };
  }
};
function play(hero: Hero, choose: (s: StoryState, turn: number) => StoryInput = right, limit = 200) {
  let step: StoryStep = startStory(TORRE, hero);
  const effects: StoryEffect[] = [...step.effects], path = [step.state.beatId];
  let turns = 0;
  while (!step.state.finished && turns++ < limit) {
    // Cada paso pasa por el disco: lo guardado tiene que bastar para seguir.
    step = stepStory(TORRE, StoryStateSchema.parse(JSON.parse(JSON.stringify(step.state))), choose(step.state, turns));
    effects.push(...step.effects);
    if (path.at(-1) !== step.state.beatId) path.push(step.state.beatId);
  }
  return { state: step.state, effects, path, turns };
}
const awards = (effects: StoryEffect[]) => effects.flatMap((e) => (e.type === "AWARD" ? [e] : []));
const toEvents = (effects: StoryEffect[], hero: Hero): JourneyEvent[] => awards(effects).map((a, i) => JourneyEventSchema.parse({
  eventId: `run_test.${i}`, slotId: "slot_1", characterId: `char.${hero}`, kind: a.award.kind, meritKey: a.award.meritKey,
  assistance: a.assistance, timestampIso: `2027-01-01T10:00:${String(i).padStart(2, "0")}.000Z`, localDay: "2027-01-01",
}));
/** Todas las frases del guion, estén donde estén. */
function everyLine(node: unknown): Line[] {
  if (!node || typeof node !== "object") return [];
  const own = "who" in node && "voice" in node ? [node as Line] : [];
  return own.concat(...Object.values(node).map(everyLine));
}

describe("aventura de la Torre", () => {
  it.each(["max", "nova"] as const)("%s la recorre de principio a fin y siempre sabe adónde ir", (hero) => {
    const run = play(hero);
    expect(run.state.finished).toBe(true);
    expect(run.state.opened).toEqual(["jardines"]);
    const { sparks, next } = journeyStatus({ events: toEvents(run.effects, hero), slotId: "slot_1", characterId: `char.${hero}`, policy: JOURNEY_POLICY });
    expect(sparks).toEqual({ syl: 55, zei: 40, syn: 10 });
    // Una aventura perfecta no basta para evolucionar: hace falta más de un día y más de un reto.
    expect(next).toMatchObject({ trialOpen: false });
  });
  it("aceptar la respuesta lista enseña que falla, sin quitar nada", () => {
    const tempted = play("nova", (s) => (s.beatId === "oferta-decide" ? { type: "PICK", option: 0 } : right(s)));
    expect(tempted.path).toContain("respuesta-lista");
    expect(tempted.state.finished).toBe(true);
    expect(awards(tempted.effects).length).toBe(awards(play("nova").effects).length - 1);
  });
  it("nadie dice si la respuesta lista falla antes de destapar la piedra que lo demuestra", () => {
    const beat = TORRE.beats.find((b) => b.id === "respuesta-lista")!;
    expect(beat.next).toBe("mesa-ideas");
    expect(everyLine(beat).map((l) => l.text)).toEqual(["La pantalla ya ha puesto las luces. ¡Qué rápido!"]);
  });
  it("Static habla sin que nadie diga aún su nombre: en el Libro II se le identifica más tarde", () => {
    expect(JSON.stringify(TORRE.beats, (k, v) => (k === "who" || k === "voice" ? undefined : v))).not.toMatch(/static/i);
  });
  it("una razón equivocada recibe su respuesta y deja volver a pensar", () => {
    let wrong = 0;
    const run = play("max", (s) => (s.beatId === "ensenar" && wrong++ < 2 ? { type: "PICK", option: wrong } : right(s)));
    expect(run.state.finished).toBe(true);
    expect(awards(run.effects).filter((a) => a.award.kind === "TEACH")).toHaveLength(1);
  });
  it("tocar cualquier cosa en cualquier momento no rompe, no paga dos veces y no salta retos", () => {
    let s = 7;
    const r = (n: number) => (s = (s * 48271) % 2147483647) % n;
    const spots = TORRE.beats.flatMap((b) => (b.kind === "WALK" ? b.spots.map((p) => p.id) : []));
    const any = (): StoryInput => [
      { type: "NEXT" } as const, { type: "CHECK" } as const, { type: "HINT" } as const, { type: "PICK", option: r(4) } as const,
      { type: "ARRIVE", spotId: spots[r(spots.length)]! } as const, { type: "REVEAL", stone: r(8) - 1 } as const,
      { type: "PLACE", stone: r(8) - 1, note: r(6) + 1 } as const,
    ][r(7)]!;
    for (let game = 0; game < 60; game++) {
      const run = play(game % 2 ? "max" : "nova", (st, t) => (t % 3 ? any() : right(st)), 900);
      expect(run.state.finished).toBe(true);
      const keys = awards(run.effects).map((a) => a.award.meritKey);
      expect(new Set(keys).size).toBe(keys.length);
      for (const must of ["baldosas-ideas", "baldosas-luces", "mesa-ideas", "mesa-luces", "ensenar"]) expect(run.path).toContain(must);
    }
  });
});

describe("retos de la Torre", () => {
  const at = (beatId: string): StoryState => {
    let st = startStory(TORRE, "nova").state;
    while (st.beatId !== beatId) st = stepStory(TORRE, st, right(st)).state;
    return st;
  };
  it("Max comenta la piedra que de verdad se ha destapado", () => {
    for (const [stone, said] of [[3, "¡Una!"], [4, "¡Dos!"], [5, "¡Tres!"]] as const) {
      const lines = stepStory(TORRE, at("baldosas-ideas"), { type: "REVEAL", stone }).effects.flatMap((e) => (e.type === "SAY" ? e.line.text : []));
      expect(lines.filter((t) => /^¡(Una|Dos|Tres)!/.test(t))).toEqual([`${said} Entonces tu idea era mejor que la mía.`]);
    }
    const mirror = (stone: number) => stepStory(TORRE, at("mesa-ideas"), { type: "REVEAL", stone }).effects.flatMap((e) => (e.type === "SAY" ? e.line.text : []))[0];
    expect(mirror(3)).toBe("¡Tres! Es un espejo.");
    expect(mirror(5)).toBe("¡Una! Es un espejo.");
  });
  it("destapar donde las ideas coinciden no resuelve, y acertar después vale algo menos", () => {
    const miss = stepStory(TORRE, at("mesa-ideas"), { type: "REVEAL", stone: 4 });
    expect(miss.state.beatId).toBe("mesa-ideas");
    expect(awards(stepStory(TORRE, miss.state, { type: "REVEAL", stone: 3 }).effects)[0]!.assistance).toBe("A1");
  });
  it("tocar una piedra que ya suena orienta, pero no gasta ni baja el premio", () => {
    const start = at("mesa-ideas"), heard = stepStory(TORRE, start, { type: "REVEAL", stone: 1 });
    expect(heard.state).toEqual(start);
    expect(awards(stepStory(TORRE, heard.state, { type: "REVEAL", stone: 3 }).effects)[0]!.assistance).toBe("A0");
  });
  it("la piedra destapada sigue puesta al completar la fila", () => {
    const st = stepStory(TORRE, at("mesa-ideas"), { type: "REVEAL", stone: 3 }).state;
    expect(st.board!.placed).toEqual([1, 2, 3, 3, null, null]);
    expect(stepStory(TORRE, st, { type: "PLACE", stone: 3, note: 1 }).state).toEqual(st);
  });
  it("fallar conserva lo acertado y ofrece ayuda; solo cuenta si se acepta", () => {
    let st = at("mesa-luces");
    const fill = (a: number, b: number) => { for (const [stone, note] of [[4, a], [5, b]] as const) st = stepStory(TORRE, st, { type: "PLACE", stone, note }).state; const r = stepStory(TORRE, st, { type: "CHECK" }); st = r.state; return r.effects; };
    expect(fill(2, 4).map((e) => e.type)).not.toContain("OFFER_HINT");
    expect(st.board!.placed).toEqual([1, 2, 3, 3, 2, null]);
    expect(fill(2, 5).map((e) => e.type)).toContain("OFFER_HINT");
    const alone = st;
    expect(awards(fill(2, 1))[0]!.assistance).toBe("A0");
    st = stepStory(TORRE, alone, { type: "HINT" }).state;
    expect(awards(fill(2, 1))[0]!.assistance).toBe("A1");
    st = stepStory(TORRE, stepStory(TORRE, alone, { type: "HINT" }).state, { type: "HINT" }).state;
    expect(st.board!.placed).toEqual([1, 2, 3, 3, 2, 1]);
    expect(awards(stepStory(TORRE, st, { type: "CHECK" }).effects)[0]!.assistance).toBe("A2");
  });
});

describe("se alcanza jugando de verdad", () => {
  /** Dos sesiones: la Torre y unas canciones; otro día, las que costaron y alguna más. */
  const twoDays = (hero: Hero, p: { trap: boolean; hinted: (n: number) => boolean; day1: number; day2: number }) => {
    let past: JourneyEvent[] = [], n = 0;
    const add = (e: Omit<JourneyEvent, "eventId" | "timestampIso" | "slotId" | "characterId">) => {
      n++;
      past = [...past, newMoment(past, JourneyEventSchema.parse({ ...e, eventId: `play_${n}`, slotId: "slot_1", characterId: `char.${hero}`, timestampIso: new Date(Date.UTC(2027, 0, Number(e.localDay.slice(-2)), 10, n)).toISOString() }))];
    };
    const run = play(hero, (s) => (p.trap && s.beatId === "oferta-decide" ? { type: "PICK", option: 0 } : right(s)));
    awards(run.effects).forEach((a, i) => add({ kind: a.award.kind, meritKey: a.award.meritKey, assistance: a.award.kind !== "DISCOVER" && p.hinted(i) ? "A1" : a.assistance, localDay: "2027-01-01" }));
    const song = (level: number, assistance: "A0" | "A1", localDay: string) => add({ kind: "SONG", meritKey: songMerit(level), level, assistance, localDay });
    for (let l = 1; l <= p.day1; l++) song(l, p.hinted(l) ? "A1" : "A0", "2027-01-01");
    const first = journeyStatus({ events: past, slotId: "slot_1", characterId: `char.${hero}`, policy: JOURNEY_POLICY });
    for (let l = 1; l <= p.day2; l++) if (l > p.day1 || (p.hinted(l) && FRESH_LEVELS.includes(l))) song(l, l > p.day1 && p.hinted(l) ? "A1" : "A0", "2027-01-08");
    return { first, second: journeyStatus({ events: past, slotId: "slot_1", characterId: `char.${hero}`, policy: JOURNEY_POLICY }) };
  };
  it.each(["max", "nova"] as const)("con %s, pistas en la mitad y habiendo aceptado la respuesta fácil", (hero) => {
    const { first, second } = twoDays(hero, { trap: true, hinted: (n) => n % 2 === 0, day1: 5, day2: 8 });
    expect(first.next!.trialOpen).toBe(false);
    expect(second.next!.trialOpen).toBe(true);
  });
  it("ni siquiera una primera sesión perfecta con cinco canciones basta", () => {
    expect(twoDays("max", { trap: false, hinted: () => false, day1: 5, day2: 5 }).second.next!.trialOpen).toBe(false);
  });
});

describe("la canción de las piedras", () => {
  it("cada nivel tiene un único final razonable", () => {
    expect(TORRE_SONGS).toHaveLength(10);
    for (const { song } of TORRE_SONGS) expect([song.level, isFairSong(song)]).toEqual([song.level, true]);
    expect(songNotes(TORRE_SONGS[7]!.song)).toEqual([1, 2, 2, 3, 3, 4, 4, 4, 5, 5, 5, 6]);
  });
  it("las pistas y la explicación están grabadas con ese mismo texto", () => {
    for (const { song: { level } } of TORRE_SONGS) for (const fresh of [false, true]) {
      const { hints, reveal } = songHelp(level, fresh);
      for (const { text, voice } of [...hints, reveal]) expect([voice, VOICES[voice]?.text]).toEqual([voice, text]);
    }
  });
  it("la explicación de una versión nueva sigue siendo verdad", () => {
    for (let day = 0; day < 300; day++) {
      const two = songNotes(freshSong(TORRE_SONGS[5]!.song, day)!);
      const [a, b] = [two.filter((_, i) => i % 2 === 0), two.filter((_, i) => i % 2 === 1)];
      expect(Math.sign(a[1]! - a[0]!)).toBe(-Math.sign(b[1]! - b[0]!));
      for (const level of [9, 10]) expect(new Set(songNotes(freshSong(TORRE_SONGS[level - 1]!.song, day)!)).size).toBeGreaterThan(2);
    }
    expect(songHelp(2, true).reveal.text).not.toContain("uno, tres, dos");
  });
  it("seis niveles ofrecen versiones nuevas para otro día", () => {
    for (const { song } of TORRE_SONGS) if (FRESH_LEVELS.includes(song.level)) for (let day = 0; day < 20; day++) expect(freshSong(song, day)).not.toBeNull();
    expect(FRESH_LEVELS).toHaveLength(6);
  });
  it("ofrece subir, saltar o bajar sin obligar", () => {
    expect(afterSong({ level: 3, cleanStreak: 2, misses: 0 })).toEqual({ next: 4, skipTo: 5, easier: null });
    expect(afterSong({ level: 10, cleanStreak: 5, misses: 3 })).toEqual({ next: null, skipTo: null, easier: 9 });
    expect([1, 2, 3, 10].map(bandOf)).toEqual(["Para empezar", "Para empezar", "Con calma", "Para mayores"]);
  });
});

const beatNotes = (id: string) => {
  const b = TORRE.beats.find((x) => x.id === id)!;
  if (b.kind !== "IDEAS") throw new Error(id);
  return { notes: b.notes, heard: b.heard };
};

describe("retomar una partida", () => {
  const board = () => { let st = startStory(TORRE, "max").state; while (st.beatId !== "mesa-luces") st = stepStory(TORRE, st, right(st)).state; return st; };
  it("sigue exactamente donde estaba", () => {
    let st = startStory(TORRE, "nova").state;
    while (!st.finished) { expect(resumeStory(TORRE, JSON.parse(JSON.stringify(st)), "nova").state).toEqual(st); st = stepStory(TORRE, st, right(st)).state; }
  });
  it.each([
    ["nada guardado", undefined], ["texto roto", "{"], ["otra aventura", { ...startStory(TORRE, "max").state, scriptId: "adv.other" }],
    ["un momento que ya no existe", { ...startStory(TORRE, "max").state, beatId: "borrado" }],
  ])("con %s empieza de nuevo", (_, saved) => expect(resumeStory(TORRE, saved, "max").state).toEqual(startStory(TORRE, "max").state));
  it("una fila dañada se reconstruye y se puede terminar", () => {
    const st = board();
    for (const placed of [[], [6, 6, 6, 6, 6, 6], [1, 2]]) {
      const back = resumeStory(TORRE, { ...st, board: { ...st.board!, placed } }, "max").state;
      expect(back.beatId).toBe("mesa-luces");
      expect(back.board!.placed.slice(0, 3)).toEqual([1, 2, 3]);
    }
    expect(stepStory(TORRE, st, { type: "PLACE", stone: 5, note: 9 as never }).state).toEqual(st);
  });
  it.each(["baldosas-ideas", "mesa-ideas"])("en %s, un tablero con todo ya destapado no deja sin salida", (id) => {
    let st = startStory(TORRE, "max").state;
    while (st.beatId !== id) st = stepStory(TORRE, st, right(st)).state;
    const { notes, heard } = beatNotes(id);
    const revealed = notes.flatMap((_, i) => (i >= heard ? [i] : []));
    const back = resumeStory(TORRE, { ...st, board: { ...st.board!, placed: notes, revealed } }, "max").state;
    expect(notes.some((_, stone) => stepStory(TORRE, back, { type: "REVEAL", stone }).state.beatId !== id)).toBe(true);
  });
});

describe("texto y voz", () => {
  it("lo que se lee es lo que se ha grabado", () => {
    const lines = everyLine(TORRE);
    expect(lines.length).toBeGreaterThan(50);
    for (const hero of ["max", "nova"] as const) for (const line of lines) {
      const cast = castLine(line, hero);
      if (cast) expect([cast.voice, VOICES[cast.voice]?.text]).toEqual([cast.voice, cast.text]);
    }
  });
  it("cada personaje habla con su voz", () => {
    const prefix = { max: "max_m", nova: "nova_n", pixel: "pixel_p", static: "static_l", nulls: "nulls_n" };
    for (const hero of ["max", "nova"] as const) for (const line of everyLine(TORRE)) {
      const cast = castLine(line, hero);
      if (cast) expect(cast.voice.startsWith(prefix[cast.who])).toBe(true);
    }
  });
  it("ninguna grabación junta «pon» con «la» o «las»: dicho deprisa suena a palabrota", () => {
    expect(Object.values(VOICES).map((v) => v.spoken ?? v.text).filter((v) => /(^|[^\p{L}])pon las?(?!\p{L})/iu.test(v))).toEqual([]);
  });
  it("ninguna frase pasa de 16 palabras", () => { for (const l of everyLine(TORRE)) expect(words(l.text)).toBeLessThanOrEqual(16); });
});

describe("el guion se comprueba solo", () => {
  const broken = (edit: (s: any) => void) => { const s = structuredClone(TORRE) as any; edit(s); return StoryScriptSchema.safeParse(s).error?.issues.map((i) => i.message).join("\n") ?? "válido"; };
  const beat = (s: any, id: string) => s.beats.find((b: any) => b.id === id);
  it.each([
    ["pero no existe", (s: any) => { beat(s, "llegada").next = "ninguna-parte"; }],
    ["no hay forma de llegar", (s: any) => { beat(s, "oferta-decide").options[0].next = "mesa-ideas"; }],
    ["no se puede terminar", (s: any) => { beat(s, "despedida").next = "llegada"; }],
    ["pagan el mismo mérito", (s: any) => { beat(s, "mesa-luces").award = beat(s, "baldosas-luces").award; }],
    ["contradice lo que ya se oye", (s: any) => { beat(s, "mesa-ideas").ideas[0].notes[0] = 6; }],
    ["ninguna idea es la correcta", (s: any) => { beat(s, "mesa-ideas").ideas[1].notes[4] = 6; }],
    ["nadie comenta la piedra", (s: any) => { beat(s, "mesa-ideas").done = [beat(s, "mesa-ideas").done[0]]; }],
    ["dos personajes a la vez con nova", (s: any) => { beat(s, "mesa-ideas").goal = beat(s, "ensenar").ask; }],
    ["más de dos personajes", (s: any) => { beat(s, "idea-de-pixel").lines.push(beat(s, "oferta").lines[0], beat(s, "sombras").lines[0]); }],
    ["dos voces", (s: any) => { beat(s, "despedida").lines[0].voice = "max_m071"; }],
    ["adónde ir", (s: any) => { delete beat(s, "patio").spots[0].goal; }],
  ] as [string, (s: any) => void][])("avisa si %s", (message, edit) => expect(broken(edit)).toContain(message));
});

describe("un guion mal escrito se rechaza solo", () => {
  type Loose = { beats: Record<string, any>[] };
  const beat = (s: Loose, id: string) => s.beats.find((b) => b.id === id)!;
  const issues = (edit: (s: Loose) => void) => {
    const s = structuredClone(TORRE) as unknown as Loose; edit(s);
    return StoryScriptSchema.safeParse(s).error?.issues.map((i) => i.message).join("\n") ?? "válido";
  };
  it("con una frase de 17 palabras", () => {
    expect(issues((s) => { beat(s, "llegada").lines[0].text = Array(17).fill("uno").join(" "); })).toContain("demasiado larga");
  });
  it("con el mismo premio en un reto y en un sitio", () => {
    expect(issues((s) => { beat(s, "patio").spots[0].award = beat(s, "mesa-luces").award; })).toContain("mismo mérito");
  });
  it("con el mismo premio en un reto y en una respuesta", () => {
    expect(issues((s) => { beat(s, "oferta-decide").options[1].award = beat(s, "mesa-luces").award; })).toContain("mismo mérito");
  });
  it("con un premio donde nadie lo pagaría", () => {
    expect(issues((s) => { beat(s, "oferta-decide").award = { ...beat(s, "mesa-luces").award, meritKey: "merit.torre.perdido" }; })).not.toBe("válido");
  });
  it("con un ejemplo en el que no falta ninguna piedra", () => {
    expect(issues((s) => { const { song } = s.beats.find((b) => b.kind === "EXAMPLE")!; song.heard = song.notes.length; })).toContain("no falta ninguna piedra");
  });
});

describe("pasear y volver", () => {
  it("no se salta el sitio obligatorio ni se cobra al volver a mirarlo", () => {
    const patio = stepStory(TORRE, startStory(TORRE, "max").state, { type: "NEXT" }).state;
    expect(stepStory(TORRE, patio, { type: "ARRIVE", spotId: "baldosas" }).state).toEqual(patio);
    const seen = stepStory(TORRE, patio, { type: "ARRIVE", spotId: "carta" });
    expect(awards(seen.effects)).toHaveLength(1);
    expect(awards(stepStory(TORRE, seen.state, { type: "ARRIVE", spotId: "carta" }).effects)).toEqual([]);
  });
  it("la aventura guardada de Nova no se abre como si fuera de Max", () => {
    const nova = stepStory(TORRE, startStory(TORRE, "nova").state, { type: "NEXT" }).state;
    expect(resumeStory(TORRE, nova, "max").state).toEqual(startStory(TORRE, "max").state);
  });
});
