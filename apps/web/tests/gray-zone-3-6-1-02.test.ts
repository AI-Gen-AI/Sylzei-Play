import { describe, expect, it, vi } from "vitest";
import { StoryStateSchema, type Hero, type StoryScript } from "@sylzei/content-schemas";
import { currentBeat, guideSpot, startStory, stepStory, type StoryInput } from "@sylzei/core";
import { createZoneRegistry } from "../src/zones/registry";
import { ZONA_GRIS_SINTETICA } from "./fixtures/zona-gris-sintetica";

/** Juega el guion entero por el motor, sin pantalla. Se para si no llega al final. */
function play(story: StoryScript, hero: Hero) {
  const timeline = [startStory(story, hero)];
  for (let i = 0; i < 100; i++) {
    const state = StoryStateSchema.parse(JSON.parse(JSON.stringify(timeline.at(-1)!.state)));
    if (state.finished) return timeline;
    const beat = currentBeat(story, state);
    let input: StoryInput;
    switch (beat.kind) {
      case "WALK": input = { type: "ARRIVE", spotId: guideSpot(beat, state).id }; break;
      case "CHOICE": input = { type: "PICK", option: 0 }; break;
      default: input = { type: "NEXT" };
    }
    timeline.push(stepStory(story, state, input));
  }
  throw new Error("El guion de prueba no llega al final de la zona.");
}

const registry = (data: unknown = ZONA_GRIS_SINTETICA) =>
  createZoneRegistry({ "gris-sintetica": async () => data });

describe("3.6.1.02 · zona en gris con datos sintéticos (TC-152)", () => {
  it("la zona sin arte, sin voz y sin retos se acepta, y solo avisa de las grabaciones que faltan", async () => {
    const { pack, warnings } = await registry().inspect("gris-sintetica");
    expect(pack.scenes.caja!.layers).toEqual([]);
    expect(pack.voices).toEqual({});
    expect(pack.challenges).toEqual([]);
    expect(warnings.length).toBeGreaterThan(0);
    expect(warnings.every(({ code }) => code === "MISSING_VOICE")).toBe(true);
    expect(warnings.some(({ code }) => code === "MISSING_SONGS")).toBe(false);
    expect(warnings.every(({ message }) => message.includes("Se mantiene el texto"))).toBe(true);
  });

  it.each(["max", "nova"] as const)("%s juega la zona entera, sin premios y sin abrir nada", async (hero) => {
    const { pack } = await registry().inspect("gris-sintetica");
    const timeline = play(pack.story, hero);
    expect(timeline.at(-1)!.state).toMatchObject({ finished: true, opened: [] });
    expect(timeline.map(({ state }) => state.beatId)).toEqual(["llega", "charla", "decide", "fin"]);
    const effects = timeline.flatMap(({ effects }) => effects);
    expect(effects.some(({ type }) => type === "AWARD")).toBe(false);
    expect(effects.some(({ type }) => type === "OPEN_ACTIVITY")).toBe(false);
    expect(effects.filter(({ type }) => type === "SAY").length).toBeGreaterThan(0);
  });

  it("los dos héroes recorren los mismos momentos, con las mismas frases dichas", async () => {
    const { pack } = await registry().inspect("gris-sintetica");
    const steps = (hero: Hero) => play(pack.story, hero).map(({ state, effects }) => ({
      beatId: state.beatId, finished: state.finished, effects,
    }));
    expect(steps("nova")).toEqual(steps("max"));
  });

  it("enumerar el registro no abre ninguna zona, y abrir esta no abre otra", async () => {
    const other = vi.fn(async () => ZONA_GRIS_SINTETICA);
    const grey = vi.fn(async () => ZONA_GRIS_SINTETICA);
    const two = createZoneRegistry({ "gris-sintetica": grey, otra: other });
    expect(two.ids).toEqual(["gris-sintetica", "otra"]);
    expect(grey).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
    await two.load("gris-sintetica");
    expect(grey).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it("una zona en gris mal escrita se rechaza con el sitio exacto", async () => {
    const broken = JSON.parse(JSON.stringify(ZONA_GRIS_SINTETICA));
    broken.story.beats[0].spots[0].stand = [20, 10];
    await expect(registry(broken).load("gris-sintetica")).rejects.toMatchObject({
      zoneId: "gris-sintetica",
      issues: [expect.objectContaining({
        path: ["story", "beats", 0, "spots", 0, "stand"],
        message: expect.stringContaining("fuera del suelo transitable"),
      })],
    });
  });
});
