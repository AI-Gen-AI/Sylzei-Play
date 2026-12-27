import { describe, expect, it } from "vitest";
import { createZoneRegistry } from "../src/zones/registry";
import { startGrayZone } from "../src/zones/gray-zone-session";
import { grayZone } from "./fixtures/gray-zone";

const load = (options?: Parameters<typeof grayZone>[0]) =>
  createZoneRegistry({ "prueba-gris": async () => grayZone(options) }).load("prueba-gris");

describe("WBS 3.6.1.02, AC-152 · sesión gris de prueba", () => {
  it.each(["max", "nova"] as const)("%s: conserva el relato, muestra primero el sustituto y no emite méritos", async hero => {
    const session = startGrayZone(await load(), hero);
    const intro = session.read();
    expect(intro).toMatchObject({ hero, beatId: "inicio", phase: "story",
      lines: [{ who: hero, text: "Esta es la prueba.", audioSrc: null }] });
    expect(session.dispatch({ type: "STORY", beatId: "inicio", input: { type: "NEXT" } })).toMatchObject({ beatId: "paseo", phase: "story" });
    const arrive = { type: "STORY", beatId: "paseo", input: { type: "ARRIVE", spotId: "actividad" } } as const;
    const pending = session.dispatch(arrive);
    expect(pending).toMatchObject({ beatId: "paseo", phase: "placeholder", activity: "SONGS", spotId: "actividad",
      lines: [{ who: hero === "max" ? "nova" : "max", text: "Hemos llegado.", audioSrc: null }] });
    expect(JSON.stringify(pending)).not.toMatch(/fixture\.gray\.discovery|\bAWARD\b|Fin de la prueba/);
    if (pending.phase !== "placeholder") throw Error("Falta sustituto");
    expect(session.dispatch(arrive)).toBe(pending);
    expect(session.dispatch({ type: "STORY", beatId: "paseo", input: { type: "NEXT" } })).toBe(pending);
    expect(session.dispatch({ type: "CONFIRM_PLACEHOLDER", token: "otro" })).toBe(pending);
    const done = session.dispatch({ type: "CONFIRM_PLACEHOLDER", token: pending.token });
    expect(done).toMatchObject({ phase: "finished", beatId: "fin",
      lines: [{ who: hero, text: "Fin de la prueba.", audioSrc: null }] });
    expect(JSON.stringify(done)).not.toMatch(/fixture\.gray\.discovery|\bAWARD\b/);
    expect(session.dispatch({ type: "CONFIRM_PLACEHOLDER", token: pending.token })).toBe(done);
    expect(session.dispatch(arrive)).toBe(done);
  });

  it.each([{ activity: "TRIAL" as const }, { hasSongs: true }])("no sustituye la Gran Prueba ni un reto real: %j", async options => {
    const session = startGrayZone(await load(options), "max");
    session.dispatch({ type: "STORY", beatId: "inicio", input: { type: "NEXT" } });
    const blocked = session.dispatch({ type: "STORY", beatId: "paseo", input: { type: "ARRIVE", spotId: "actividad" } });
    expect(blocked).toMatchObject({ phase: "requires-adapter", beatId: "paseo", activity: options.activity ?? "SONGS" });
    expect(session.dispatch({ type: "CONFIRM_PLACEHOLDER", token: "1" })).toBe(blocked);
  });
});
