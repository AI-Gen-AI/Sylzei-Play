import { describe, expect, it, vi } from "vitest";
import { createZoneRegistry, zones } from "../src/zones/registry";
import { StoryStateSchema, type Hero, type StoryScript } from "@sylzei/content-schemas";
import { currentBeat, guideSpot, startStory, stepStory, type StoryInput } from "@sylzei/core";
import { TORRE_SONGS } from "../src/content/torre/canciones";
import { SCENES } from "../src/content/torre/escenas";
import { TORRE } from "../src/content/torre/guion";

const extra = {
  id: "fixture", formatVersion: 1, cast: ["max", "nova"],
  scenes: { caja: { width: 800, height: 600, layers: [],
    walk: [[[0, 50], [100, 50], [100, 100], [0, 100]]], hero: { y: 60, height: 20, perUnit: 0 } } },
  places: { caja: { kind: "scene", sceneId: "caja" } },
  story: {
    id: "story.fixture", contentVersion: "1.0.0", title: "Prueba técnica", bookChapter: 1, start: "inicio",
    beats: [
      { id: "inicio", place: "caja", kind: "TALK", next: "fin", lines: [{ who: "max", text: "Prueba.", voice: "max_m001" }] },
      { id: "fin", place: "caja", kind: "END", hook: { who: "max", text: "Fin de prueba.", voice: "max_m002" } },
    ],
  },
  challenges: [], voices: {}, opens: [],
};

function play(story: StoryScript, hero: Hero) {
  const timeline = [startStory(story, hero)];
  for (let i = 0; i < 200; i++) {
    const state = StoryStateSchema.parse(JSON.parse(JSON.stringify(timeline.at(-1)!.state)));
    if (state.finished) return timeline;
    const beat = currentBeat(story, state);
    let input: StoryInput;
    switch (beat.kind) {
      case "WALK": input = { type: "ARRIVE", spotId: guideSpot(beat, state).id }; break;
      case "CHOICE": input = { type: "PICK", option: beat.options.findIndex((option) => !option.tempting) }; break;
      case "TEACH": input = { type: "PICK", option: beat.answer }; break;
      case "IDEAS": input = { type: "REVEAL", stone: beat.notes.findIndex((_, n) => beat.ideas[0].notes[n] !== beat.ideas[1].notes[n]) }; break;
      case "BUILD": {
        const gap = state.board!.placed.findIndex((note) => note === null);
        input = gap < 0 ? { type: "CHECK" } : { type: "PLACE", stone: gap, note: beat.notes[gap]! };
        break;
      }
      default: input = { type: "NEXT" };
    }
    timeline.push(stepStory(story, state, input));
  }
  throw new Error("El recorrido de prueba no llega al final de la zona.");
}

describe("registro de zonas (3.6.1.01)", () => {
  it("enumerar no evalúa los módulos y abrir la Torre no evalúa otra zona", async () => {
    const other = vi.fn(async () => extra);
    const torre = vi.fn(() => zones.load("torre"));
    const registry = createZoneRegistry({ torre, fixture: other });
    expect(registry.ids).toEqual(["torre", "fixture"]);
    expect(torre).not.toHaveBeenCalled();
    expect(other).not.toHaveBeenCalled();
    const [first, second] = await Promise.all([registry.load("torre"), registry.load("torre")]);
    expect(first).toBe(second);
    expect(torre).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
    await expect(registry.load("fixture")).resolves.toMatchObject({ id: "fixture", voices: {} });
    expect(other).toHaveBeenCalledTimes(1);
    expect(torre).toHaveBeenCalledTimes(1);
  });
  it("no devuelve datos mal formados ni admite cargar una zona con el ID de otra", async () => {
    const wrong = createZoneRegistry({ wrong: () => zones.load("torre") });
    await expect(wrong.load("wrong")).rejects.toMatchObject({ zoneId: "wrong", issues: [expect.objectContaining({ path: ["id"] })] });
    const malformed = createZoneRegistry({ fixture: async () => ({ ...extra, places: {} }) });
    await expect(malformed.load("fixture")).rejects.toMatchObject({
      zoneId: "fixture", issues: expect.arrayContaining([expect.objectContaining({ path: ["story", "beats", 0, "place"] })]),
    });
    await expect(zones.load("ausente")).rejects.toThrow(/ausente/);
  });
  it("permite reintentar un módulo que no se pudo cargar, sin afectar a otros", async () => {
    const flaky = vi.fn(() => zones.load("torre")).mockRejectedValueOnce(new Error("fixture"));
    const registry = createZoneRegistry({ torre: flaky });
    await expect(registry.load("torre")).rejects.toMatchObject({ zoneId: "torre" });
    await expect(registry.load("torre")).resolves.toMatchObject({ id: "torre" });
    expect(flaky).toHaveBeenCalledTimes(2);
  });
  it("la Torre mantiene el mismo guion, lugares, capas y apertura", async () => {
    const pack = await zones.load("torre");
    expect(pack.story).toEqual(TORRE);
    expect(pack.scenes).toEqual(SCENES);
    expect(pack.places).toMatchObject({ torre: { sceneId: "torre" }, baldosas: { sceneId: "torre" }, mesa: { sceneId: "torre" }, mapa: { kind: "map" }, jardines: { sceneId: "jardines" } });
    expect(pack.opens).toEqual(["jardines"]);
    expect(pack.challenges).toEqual(TORRE_SONGS.map(({ song }) => ({ familyId: "songs", caseId: song.id })));
    expect(pack.voices.max_m003).toBe("/assets/voice/torre/max_m003.mp3");
  });
  it.each(["max", "nova"] as const)("%s completa el guion cargado con los mismos pasos, premios y aperturas", async (hero) => {
    const pack = await zones.load("torre");
    const timeline = play(pack.story, hero);
    expect(timeline).toEqual(play(TORRE, hero));
    expect(timeline.at(-1)!.state).toMatchObject({ finished: true, opened: ["jardines"] });
    expect(timeline.some(({ effects }) => effects.some(({ type }) => type === "AWARD"))).toBe(true);
  });
});
