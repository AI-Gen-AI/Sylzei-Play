import { describe, expect, it } from "vitest";
import { JourneyEventSchema, type JourneyEvent } from "@sylzei/content-schemas";
import { currentBeat, startStory, stepStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { createMemoryAdventureStore } from "../src/storage/adventure-store.js";
import { createStoryRun, pendingAfterSave } from "../src/storage/story-run.js";

const moment = (id: string, slotId: "slot_1" | "slot_2" = "slot_1", hero: "max" | "nova" = "max"): JourneyEvent => JourneyEventSchema.parse({
  eventId: id, slotId, characterId: `char.${hero}`, kind: "DISCOVER", meritKey: "merit.test.torre",
  assistance: "A0", timestampIso: "2026-12-27T10:00:00.000Z", localDay: "2026-12-27",
});
/** Two accepted steps of the real Torre script: the welcome is heard, then the letter is reached. */
const twoSteps = () => {
  const start = startStory(TORRE, "max").state;
  const afterTalk = stepStory(TORRE, start, { type: "NEXT" }).state;
  const beat = currentBeat(TORRE, afterTalk);
  if (beat.kind !== "WALK") throw Error("La Torre debe empezar el paseo tras la bienvenida");
  return { start, afterTalk, afterWalk: stepStory(TORRE, afterTalk, { type: "ARRIVE", spotId: beat.spots[0]!.id }).state };
};

describe("3.2.5.01(c) · la aventura se guarda y se reanuda", () => {
  it("empieza por el principio cuando no hay nada guardado", async () => {
    const run = createStoryRun(createMemoryAdventureStore(), "slot_1", "max", TORRE);
    const opened = await run.open();
    expect(opened).toMatchObject({ resumed: false, story: { beatId: TORRE.start, hero: "max", finished: false } });
  });

  it("vuelve exactamente al punto guardado, con sus visitas y su tablero", async () => {
    const store = createMemoryAdventureStore();
    const { afterWalk } = twoSteps();
    const first = createStoryRun(store, "slot_1", "max", TORRE);
    await first.open();
    expect(await first.save(afterWalk)).toMatchObject({ status: "SAVED", story: afterWalk });
    const again = createStoryRun(store, "slot_1", "max", TORRE);
    const opened = await again.open();
    expect(opened.resumed).toBe(true);
    expect(opened.story).toEqual(afterWalk);
  });

  it("descarta el gesto de la segunda pestaña y devuelve el punto ya guardado", async () => {
    const store = createMemoryAdventureStore();
    const { afterTalk, afterWalk } = twoSteps();
    const one = createStoryRun(store, "slot_1", "max", TORRE), two = createStoryRun(store, "slot_1", "max", TORRE);
    await Promise.all([one.open(), two.open()]);
    expect(await one.save(afterTalk)).toMatchObject({ status: "SAVED" });
    const stale = await two.save(afterWalk);
    expect(stale).toEqual({ status: "STALE", story: afterTalk });
    // The losing screen can now save on top of the state it has just been given.
    expect(await two.save(stepStory(TORRE, afterTalk, { type: "NEXT" }).state)).toMatchObject({ status: "SAVED" });
  });

  it("guarda el momento vivido una sola vez aunque se repita el guardado", async () => {
    const store = createMemoryAdventureStore();
    const { afterTalk } = twoSteps(), reward = moment("run.reward");
    const run = createStoryRun(store, "slot_1", "max", TORRE);
    await run.open();
    await run.save(afterTalk, [reward]);
    await run.save(afterTalk, [reward]);
    expect((await store.load("slot_1", "max", TORRE.id)).events).toEqual([reward]);
  });

  it("no reanuda la partida de otro héroe ni la de otra aventura", async () => {
    const store = createMemoryAdventureStore();
    const { afterWalk } = twoSteps();
    const max = createStoryRun(store, "slot_1", "max", TORRE);
    await max.open();
    await max.save(afterWalk, [moment("run.max")]);
    const nova = createStoryRun(store, "slot_1", "nova", TORRE);
    expect((await nova.open()).story).toMatchObject({ hero: "nova", beatId: TORRE.start });
    expect((await store.load("slot_1", "max", TORRE.id)).story).toEqual(afterWalk);
    const other = createStoryRun(store, "slot_1", "max", { ...TORRE, id: "story.otra-zona" });
    expect((await other.open()).story).toMatchObject({ beatId: TORRE.start });
  });

  it("no pierde el segundo de dos guardados seguidos", async () => {
    const store = createMemoryAdventureStore();
    const { afterTalk, afterWalk } = twoSteps();
    const run = createStoryRun(store, "slot_1", "max", TORRE);
    await run.open();
    // Both fired without waiting for the other, as two quick touches do.
    const [first, second] = await Promise.all([run.save(afterTalk), run.save(afterWalk)]);
    expect([first.status, second.status]).toEqual(["SAVED", "SAVED"]);
    expect((await store.load("slot_1", "max", TORRE.id)).story).toEqual(afterWalk);
  });

  it("sigue guardando después de un fallo del almacén", async () => {
    const memory = createMemoryAdventureStore();
    let fail = true;
    const store = { ...memory, async commit(...args: Parameters<typeof memory.commit>) { if (fail) { fail = false; throw Error("disco lleno"); } return memory.commit(...args); } };
    const { afterTalk, afterWalk } = twoSteps();
    const run = createStoryRun(store, "slot_1", "max", TORRE);
    await run.open();
    await expect(run.save(afterTalk)).rejects.toThrow(/disco lleno/);
    expect(await run.save(afterWalk)).toMatchObject({ status: "SAVED" });
    expect((await memory.load("slot_1", "max", TORRE.id)).story).toEqual(afterWalk);
  });

  it("cada zona conserva su punto: entrar en otra no borra el de la primera", async () => {
    const store = createMemoryAdventureStore();
    const { afterWalk } = twoSteps();
    const torre = createStoryRun(store, "slot_1", "max", TORRE);
    await torre.open();
    await torre.save(afterWalk);
    const otra = { ...TORRE, id: "story.ciudadela", title: "Ciudadela" };
    const ciudadela = createStoryRun(store, "slot_1", "max", otra);
    const opened = await ciudadela.open();
    expect(opened.resumed).toBe(false);
    await ciudadela.save(opened.story);
    // The second zone starts at its own beginning and the first keeps its point.
    expect((await ciudadela.open()).story.beatId).toBe(opened.story.beatId);
    expect((await torre.open())).toMatchObject({ resumed: true, story: afterWalk });
  });

  it("no deja guardar antes de abrir la aventura", async () => {
    const run = createStoryRun(createMemoryAdventureStore(), "slot_1", "max", TORRE);
    await expect(run.save(twoSteps().afterTalk)).rejects.toThrow(/abierto/);
  });

  it("solo se borra lo enviado y guardado: lo ganado mientras tanto sigue pendiente", () => {
    const first = moment("test.first"), meanwhile = moment("test.meantime"), later = moment("test.later");
    // Se envió `first`; mientras viajaba se ganó `meanwhile`.
    expect(pendingAfterSave([first, meanwhile], [first], "SAVED")).toEqual([meanwhile]);
    // Y con eso pendiente, el siguiente guardado manda lo suyo y lo que quedaba.
    expect(pendingAfterSave([meanwhile, later], [meanwhile, later], "SAVED")).toEqual([]);
  });

  it("si otra pestaña escribió antes no se pierde nada de lo pendiente", () => {
    const first = moment("test.first"), later = moment("test.later");
    expect(pendingAfterSave([first, later], [first], "STALE")).toEqual([first, later]);
    expect(pendingAfterSave([first], [first], "FAILED")).toEqual([first]);
  });
});
