import { describe, expect, it } from "vitest";
import { JourneyEventSchema } from "@sylzei/content-schemas";
import type { Hero, JourneyEvent, SlotId } from "@sylzei/content-schemas";
import { newMoment, startStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { createMemoryAdventureStore, type AdventureStore } from "../src/storage/adventure-store.js";
import { clearPending, createStoryRun } from "../src/storage/story-run.js";

const slot: SlotId = "slot_1", hero: Hero = "max";
const checkpoint = () => startStory(TORRE, hero).state;
const moment = (id: string): JourneyEvent => newMoment([], JourneyEventSchema.parse({
  eventId: id, slotId: slot, characterId: `char.${hero}`, kind: "DISCOVER", meritKey: "merit.test.torre",
  assistance: "A0", timestampIso: "2026-12-26T10:00:00.000Z", localDay: "2026-12-26",
}));

/**
 * 3.6.4.02 · un almacén que se corta como se corta de verdad: antes de escribir, justo después de
 * escribir (el disco sí lo tiene y el juego cree que no), o porque otra pestaña llegó antes.
 */
function flakyStore(random: () => number) {
  const real = createMemoryAdventureStore();
  let tamper = true;
  const store: AdventureStore = {
    load: (slotId, who, scriptId) => real.load(slotId, who, scriptId),
    async commit(slotId, who, scriptId, from, change) {
      const roll = tamper ? random() : 1;
      if (roll < .12) throw Error("corte antes de escribir");
      if (roll < .24) { await real.commit(slotId, who, scriptId, from, change); throw Error("corte después de escribir"); }
      // Otra pestaña guarda primero con la misma revisión: este envío llegará tarde.
      if (roll < .36) await real.commit(slotId, who, scriptId, from, { story: change.story });
      return real.commit(slotId, who, scriptId, from, change);
    },
  };
  return { store, stopTampering: () => { tamper = false; } };
}

describe("3.6.4.02 · AC-160: mil partidas con cortes", () => {
  it("no pierde un momento ya ganado ni lo da dos veces", async () => {
    const games = Number((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CUT_GAMES ?? 1000);
    let seed = 0x5eed;
    const random = () => { seed = (seed * 1664525 + 1013904223) % 0x1_0000_0000; return seed / 0x1_0000_0000; };
    for (let game = 0; game < games; game++) {
      const { store, stopTampering } = flakyStore(random);
      const run = createStoryRun(store, slot, hero, TORRE);
      await run.open();
      const earned: JourneyEvent[] = [];
      for (let step = 0; step < 12; step++) {
        const event = moment(`ev.${game}.${step}`);
        earned.push(event);
        try { await run.save(checkpoint(), [event]); } catch { /* corte: el momento se queda pendiente */ }
        // A veces se vuelve a guardar sin ganar nada: es cuando se reintenta lo que quedó pendiente.
        if (random() < .5) { try { await run.save(checkpoint()); } catch { /* otro corte */ } }
      }
      stopTampering();
      // Ya sin cortes: los siguientes gestos reintentan lo que quedó pendiente hasta que entra.
      for (let tries = 0; tries < 20 && run.pending.length; tries++) await run.save(checkpoint());
      const saved = await store.load(slot, hero, TORRE.id), ids = saved.events.map(event => event.eventId);
      expect(new Set(ids).size, `partida ${game}: un momento guardado dos veces`).toBe(ids.length);
      expect(earned.filter(event => !ids.includes(event.eventId)).map(event => event.eventId), `partida ${game}: momentos perdidos`).toEqual([]);
      expect(run.pending, `partida ${game}: quedó algo pendiente después del último guardado`).toEqual([]);
    }
  }, 180_000);

  it("un disco lleno no borra lo que estaba pendiente", async () => {
    const real = createMemoryAdventureStore();
    let full = 2;
    const store: AdventureStore = {
      load: (slotId, who, scriptId) => real.load(slotId, who, scriptId),
      async commit(slotId, who, scriptId, from, change) {
        if (full-- > 0) throw Object.assign(Error("disco lleno"), { name: "QuotaExceededError" });
        return real.commit(slotId, who, scriptId, from, change);
      },
    };
    const run = createStoryRun(store, slot, hero, TORRE);
    await run.open();
    const earned = [moment("lleno.0"), moment("lleno.1")];
    for (const event of earned) { try { await run.save(checkpoint(), [event]); } catch { /* disco lleno */ } }
    expect(run.pending.map(event => event.eventId)).toEqual(["lleno.0", "lleno.1"]);
    await run.save(checkpoint());
    const saved = await store.load(slot, hero, TORRE.id), ids = saved.events.map(event => event.eventId);
    expect(earned.every(event => ids.includes(event.eventId))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    expect(run.pending).toEqual([]);
  });

  it("cerrar a medias no pierde lo que se acaba de ganar", async () => {
    // Lo pendiente apunta fuera del hilo de la pantalla: sobrevive a que se cierre la pestaña.
    let kept: readonly JourneyEvent[] = [];
    const pendingStore = { read: () => kept, write: (moments: readonly JourneyEvent[]) => { kept = [...moments]; } };
    const real = createMemoryAdventureStore();
    let cut = true;
    const store: AdventureStore = {
      load: (slotId, who, scriptId) => real.load(slotId, who, scriptId),
      async commit(slotId, who, scriptId, from, change) {
        if (cut) throw Error("corte: se cierra la pestaña a mitad");
        return real.commit(slotId, who, scriptId, from, change);
      },
    };
    const first = createStoryRun(store, slot, hero, TORRE, pendingStore);
    await first.open();
    const event = moment("cierre.0");
    await first.save(checkpoint(), [event]).catch(() => undefined);
    // Se vuelve a abrir la aventura, ya sin cortes.
    cut = false;
    const second = createStoryRun(store, slot, hero, TORRE, pendingStore);
    await second.open();
    expect(second.pending.map(moment => moment.eventId)).toEqual(["cierre.0"]);
    await second.save(checkpoint());
    const saved = await real.load(slot, hero, TORRE.id);
    expect(saved.events.map(moment => moment.eventId)).toEqual(["cierre.0"]);
    expect(second.pending).toEqual([]);
  });

  it("un navegador sin localStorage abre la aventura y guarda igual", async () => {
    // En Node no hay localStorage: es el caso de un navegador que lo tiene negado.
    if (typeof localStorage !== "undefined") throw Error("esta prueba necesita un entorno sin localStorage");
    const real = createMemoryAdventureStore(), run = createStoryRun(real, slot, hero, TORRE);
    await run.open();
    const event = moment("sin-almacen.1");
    await run.save(checkpoint(), [event]);
    const saved = await real.load(slot, hero, TORRE.id);
    expect(saved.events.map(moment => moment.eventId)).toEqual(["sin-almacen.1"]);
    expect(run.pending).toEqual([]);
    expect(() => clearPending(slot)).not.toThrow();
  });

  it("un reloj que retrocede no pierde ni duplica un momento", async () => {
    const store = createMemoryAdventureStore(), run = createStoryRun(store, slot, hero, TORRE);
    await run.open();
    // El reloj del aparato se va hacia atrás: los momentos llegan con fechas cada vez más antiguas.
    const earned = [3, 2, 1, 0].map((back) => newMoment([], JourneyEventSchema.parse({
      eventId: `reloj.${back}`, slotId: slot, characterId: `char.${hero}`, kind: "DISCOVER", meritKey: "merit.test.torre",
      assistance: "A0", timestampIso: `2026-12-2${back}T10:00:00.000Z`, localDay: `2026-12-2${back}`,
    })));
    for (const event of earned) await run.save(checkpoint(), [event]);
    const saved = await store.load(slot, hero, TORRE.id), ids = saved.events.map(event => event.eventId);
    expect(earned.map(event => event.eventId).every(id => ids.includes(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
  });
});
