import {describe, expect, it} from "vitest";
import {zones} from "../src/zones/registry";
import {moveMarker, toDraftJson} from "../tools/zone-editor/draft";

const key = {beatId:"patio",spotId:"carta"};

describe("AC-158 · mover una marca de la Torre", () => {
  it("TC-158-A: la exportación solo modifica at, incluido el punto de llegada intacto", async () => {
    const original = await zones.load("torre");
    const before = structuredClone(original);
    const expected = structuredClone(before);
    const walk = expected.story.beats.find(beat => beat.id === key.beatId);
    if (walk?.kind !== "WALK") throw Error("Falta el paseo del patio en Torre");
    const carta = walk.spots.find(spot => spot.id === key.spotId)!;
    carta.at = [55,62];
    expect(JSON.parse(toDraftJson(moveMarker(original,key,[55,62])))).toEqual(expected);
    expect(original).toEqual(before);
    expect(carta.stand).toEqual([53,83]);
  });

  it("TC-158-B: rechaza coordenadas inválidas y cambios sobre sitios que no existen", async () => {
    const original = await zones.load("torre");
    expect(() => moveMarker(original,key,[NaN,40])).toThrow(RangeError);
    expect(() => moveMarker(original,key,[40,101])).toThrow(RangeError);
    expect(() => moveMarker(original,{...key,spotId:"ausente"},[50,50])).toThrow("Sitio no disponible");
    expect(() => moveMarker(original,{...key,beatId:"llegada"},[50,50])).toThrow("Sitio no disponible");
  });
});
