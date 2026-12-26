import { describe, expect, it } from "vitest";
import { ZonePackSchema } from "../src/zone.schema.js";

const fixture = () => ({
  formatVersion: 1, id: "fixture", cast: ["max", "nova"],
  scenes: { patio: { width: 800, height: 600, layers: [],
    walk: [[[0, 50], [100, 50], [100, 100], [0, 100]]], hero: { y: 60, height: 20, perUnit: 0 } } },
  places: { patio: { kind: "scene", sceneId: "patio" } },
  story: {
    id: "story.fixture", contentVersion: "1.0.0", title: "Prueba técnica", bookChapter: 1, start: "inicio",
    beats: [
      { id: "inicio", place: "patio", kind: "TALK", next: "fin", lines: [{ who: "max", text: "Prueba.", voice: "max_m001" }] },
      { id: "fin", place: "patio", kind: "END", hook: { who: "max", text: "Fin de prueba.", voice: "max_m002" }, opens: ["otra"] },
    ],
  },
  challenges: [{ familyId: "family.fixture", caseId: "case.fixture" }],
  voices: {}, opens: ["otra"],
});
const paths = (raw: unknown) => {
  const parsed = ZonePackSchema.safeParse(raw);
  return parsed.success ? [] : parsed.error.issues.map(({ path }) => path.join("."));
};

describe("ZonePack (3.6.1.01)", () => {
  it("lee un archivo JSON sin arte ni grabaciones y conserva las referencias de reto", () => {
    const raw = fixture();
    expect(ZonePackSchema.parse(JSON.parse(JSON.stringify(raw)))).toMatchObject({
      story: { start: "inicio" }, voices: {}, challenges: raw.challenges, opens: raw.opens,
    });
  });
  it("localiza coordenadas fuera del dibujo y polígonos sin superficie", () => {
    const raw = fixture();
    raw.scenes.patio.walk = [[[0, 101], [100, 50], [100, 100]], [[0, 50], [10, 60], [20, 70]]];
    expect(paths(raw)).toEqual(expect.arrayContaining(["scenes.patio.walk.0.0.1", "scenes.patio.walk.1"]));
  });
  it("localiza escenas, lugares, reparto y aperturas que no coinciden", () => {
    const raw = fixture();
    raw.places.patio.sceneId = "ausente";
    raw.story.beats[1]!.place = "ausente";
    raw.cast = ["nova"];
    raw.opens = [];
    expect(paths(raw)).toEqual(expect.arrayContaining(["places.patio.sceneId", "story.beats.1.place", "cast", "opens"]));
  });
  it("rechaza referencias duplicadas, rutas fuera de assets y campos mal escritos", () => {
    const raw = fixture();
    raw.challenges.push(raw.challenges[0]!);
    expect(paths({ ...raw, voices: { max_m001: "https://example.invalid/voice.mp3" } })).toContain("voices.max_m001");
    expect(paths({ ...raw, scenes: { patio: { ...raw.scenes.patio, layer: [] } } })).toContain("scenes.patio");
    expect(paths(raw)).toContain("challenges.1");
  });
  it("mantiene los errores del guion bajo story", () => {
    const raw = fixture();
    raw.story.beats[0]!.next = "ausente";
    expect(paths(raw)).toContain("story.beats.ausente");
  });
});
