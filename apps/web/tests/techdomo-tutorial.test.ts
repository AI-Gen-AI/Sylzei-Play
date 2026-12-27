import { describe, expect, it } from "vitest";

import { HERO_SAYS, PIXEL_SAYS, textOf } from "../src/content/techdomo/frases.js";
import {
  TUTORIAL_COPY, TUTORIAL_PIECES, TUTORIAL_WRONG, startTutorial, stepTutorial, tutorialPhrases,
  type TutorialSession,
} from "../src/challenges/techdomo/tutorial.js";

const texts = (s: TutorialSession) => tutorialPhrases(s).map(textOf);
const place = (s: TutorialSession, piece: number, place: "LEFT" | "RIGHT") => stepTutorial(s, { kind: "place", piece, place }).session;

describe("ejemplo guiado del nivel 1 (3.6.7.04)", () => {
  it("el niño ordena las cuatro piezas, la máquina le copia y se equivoca en una", () => {
    let s = startTutorial();
    expect(texts(s)).toEqual([PIXEL_SAYS.v00, PIXEL_SAYS.u00, PIXEL_SAYS.u01, PIXEL_SAYS.u02]);
    const first = stepTutorial(s, { kind: "place", piece: 0, place: "LEFT" });
    expect(first.effects).toEqual(["say:t00"]);
    s = first.session;
    const second = stepTutorial(s, { kind: "place", piece: 1, place: "RIGHT" });
    expect(second.effects).toEqual(["say:t01"]);
    s = place(place(second.session, 2, "RIGHT"), 3, "LEFT");
    expect(s.phase).toBe("copy");
    expect(texts(s)).toEqual([PIXEL_SAYS.t12]);
    s = stepTutorial(s, { kind: "next" }).session;
    s = stepTutorial(s, { kind: "next" }).session;
    expect(s.machine.length).toBe(2);
    const third = stepTutorial(s, { kind: "next" });
    expect(third.effects).toEqual(["say:u00"]);
    expect(third.session.phase).toBe("explain");
    expect(third.session.machine.map((m) => m.tray)).toEqual(TUTORIAL_COPY.slice(0, 3).map((c) => c.tray));
    expect(third.session.machine[TUTORIAL_WRONG]!.tray).toBe("RIGHT");
  });

  it("el niño puede colocar donde quiera al enseñar y devolver lo puesto", () => {
    let s = startTutorial();
    s = place(s, 0, "RIGHT");
    s = place(s, 1, "LEFT");
    expect(s.placed.map((p) => p.place)).toEqual(["RIGHT", "LEFT"]);
    s = stepTutorial(s, { kind: "remove", piece: 0 }).session;
    expect(s.placed.length).toBe(1);
    expect(s.phase).toBe("sort");
  });

  it("la máquina no sigue hasta que el niño pone bien la pieza que puso mal", () => {
    let s = startTutorial();
    for (const [i, p] of TUTORIAL_PIECES.entries()) s = place(s, i, i % 2 === 0 ? "LEFT" : "RIGHT");
    for (let i = 0; i < 3; i++) s = stepTutorial(s, { kind: "next" }).session;
    s = stepTutorial(s, { kind: "next" }).session;
    expect(s.phase).toBe("fix");
    expect(texts(s)).toEqual([]);
    const wrongPlace = stepTutorial(s, { kind: "place", piece: TUTORIAL_WRONG, place: "LEFT" });
    expect(wrongPlace.session.phase).toBe("fix");
    const fixed = stepTutorial(s, { kind: "place", piece: TUTORIAL_WRONG, place: "RIGHT" });
    expect(fixed.session.phase).toBe("close");
    expect(fixed.effects).toEqual(["say:v08"]);
    expect(texts(fixed.session)).toEqual([PIXEL_SAYS.t04]);
    const done = stepTutorial(fixed.session, { kind: "next" });
    expect(done.session.phase).toBe("done");
    expect(done.effects).toEqual([]);
    expect(texts(done.session)).toEqual([]);
  });

  it("todas las frases del ejemplo son las aprobadas", () => {
    const all = [PIXEL_SAYS.v00, PIXEL_SAYS.u00, PIXEL_SAYS.u01, PIXEL_SAYS.u02, HERO_SAYS.t00, PIXEL_SAYS.t01, PIXEL_SAYS.t12, HERO_SAYS.u00, HERO_SAYS.v00, PIXEL_SAYS.v01, PIXEL_SAYS.t03, HERO_SAYS.v08, PIXEL_SAYS.t04];
    expect(new Set(all).size).toBe(all.length);
    expect(all.every((t) => t.length > 0)).toBe(true);
  });
});
