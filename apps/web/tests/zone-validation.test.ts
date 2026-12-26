import { describe, expect, it } from "vitest";
import { createZoneRegistry, zones } from "../src/zones/registry";

const rectangularFloor = [[[0, 50], [100, 50], [100, 100], [0, 100]]];
const west = [[0, 55], [35, 55], [35, 98], [0, 98]];
const east = [[65, 55], [100, 55], [100, 98], [65, 98]];
const fixture = (walk = rectangularFloor, stand = [80, 80]) => ({
  id: "fixture", formatVersion: 1, cast: ["max", "nova"],
  scenes: { caja: { width: 800, height: 600, layers: [], walk, hero: { y: 60, height: 20, perUnit: 0 } } },
  places: { entrada: { kind: "scene", sceneId: "caja" }, salida: { kind: "scene", sceneId: "caja" } },
  story: { id: "story.fixture", contentVersion: "1.0.0", title: "Prueba técnica", bookChapter: 1, start: "inicio", beats: [
    { id: "inicio", place: "entrada", kind: "WALK", spots: [{ id: "visita", label: "Visita", at: [20, 80], stand: [20, 80],
      goal: { who: "buddy", text: "Vamos.", voice: { max: "max_m001", nova: "nova_n001" } }, next: "paseo" }] },
    { id: "paseo", place: "salida", kind: "WALK", spots: [{ id: "baldosa", label: "Baldosa", at: [80, 35], stand,
      goal: { who: "hero", text: "Mira.", voice: { max: "max_m002", nova: "nova_n002" }, onlyFor: "max" },
      lines: [{ who: "max", text: "Ven.", voice: "max_m002" }], activity: "SONGS", next: "fin" }] },
    { id: "fin", place: "salida", kind: "END", hook: { who: "max", text: "Fin.", voice: "max_m002" } },
  ] },
  challenges: [{ familyId: "otra-familia", caseId: "caso" }],
  voices: { max_m001: "/assets/voice/fixture/max_m001.mp3", max_m002: "/assets/voice/fixture/max_m002.mp3",
    nova_n002: "/assets/voice/fixture/nova_n002.mp3" }, opens: [],
});
const registry = (pack: ReturnType<typeof fixture>) => createZoneRegistry({ fixture: async () => pack });

describe("AC-164 · validación de zonas cargadas", () => {
  it("rechaza el stand fuera del suelo y nombra escena, momento y sitio", async () => {
    await expect(registry(fixture(rectangularFloor, [80, 35])).load("fixture")).rejects.toMatchObject({
      message: expect.stringMatching(/caja.*paseo.*baldosa/i),
      issues: [expect.objectContaining({ path: ["story", "beats", 1, "spots", 0, "stand"] })],
    });
  });
  it("rechaza islas desconectadas aunque los dos stands estén dentro del suelo", async () => {
    await expect(registry(fixture([west, east])).load("fixture")).rejects.toMatchObject({
      message: expect.stringMatching(/caja.*paseo.*baldosa.*visita/i),
      issues: [expect.objectContaining({ path: ["story", "beats", 1, "spots", 0, "stand"] })],
    });
  });
  it("admite un rodeo real sin exigir que el segmento directo sea transitable", async () => {
    const connector = [[10, 55], [90, 55], [90, 70], [10, 70]];
    await expect(registry(fixture([west, east, connector])).load("fixture")).resolves.toMatchObject({id: "fixture"});
  });
  it("informa de voces por papel/héroe, voces sin frase y actividad sin retos sin impedir jugar", async () => {
    const source = registry(fixture());
    const result = await source.inspect("fixture");
    expect(await source.load("fixture")).toBe(result.pack);
    expect(result.warnings).toEqual([
      expect.objectContaining({code: "MISSING_VOICE", path: ["story", "beats", 0], voiceId: "nova_n001"}),
      expect.objectContaining({code: "UNUSED_VOICE", path: ["voices", "nova_n002"], voiceId: "nova_n002"}),
      expect.objectContaining({code: "MISSING_SONGS", path: ["story", "beats", 1, "spots", 0, "activity"]}),
    ]);
  });
  it("mantiene cargable la Torre real, con sus actividades SONGS registradas", async () => {
    const {pack, warnings} = await zones.inspect("torre");
    expect(pack.id).toBe("torre");
    expect(warnings.some(w => w.code === "MISSING_SONGS")).toBe(false);
  });
});
