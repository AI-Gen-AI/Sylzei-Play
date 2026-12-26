import {describe, expect, it} from "vitest";
import {comparePixels, pairScreens} from "../tools/screen-compare/compare";

const original = new Uint8ClampedArray([255, 255, 255, 255, 13, 60, 100, 255]);
const change = new Uint8ClampedArray([255, 255, 255, 255, 14, 60, 100, 255]);
const image = (data: Uint8ClampedArray, width = 2, height = 1) => ({data, width, height});

describe("AC-161 · dos tandas de capturas", () => {
  it("TC-161-A: identifica solo la pantalla y el píxel que cambian de color", () => {
    const approved = ["torre-max-01.png", "jardines-nova-01.png", "torre-nova-01.png"];
    const candidate = new Map([
      ["torre-max-01.png", original.slice()],
      ["torre-nova-01.png", change],
      ["jardines-nova-01.png", original.slice()],
    ]);
    const changed = pairScreens(approved, [...candidate.keys()]).flatMap(({name}) => {
      const diff = comparePixels(image(original), image(candidate.get(name)!));
      return diff.kind === "changed" ? [{name, count: diff.count, marker: Array.from(diff.mask)}] : [];
    });
    expect(changed).toEqual([{name:"torre-nova-01.png", count: 1, marker: [255,255,255,255,255,0,122,255]}]);
  });

  it("TC-161-B: diferencia faltantes, nuevas y dimensiones incompatibles", () => {
    expect(pairScreens(["a.png", "b.png"], ["b.png", "c.png"])).toEqual([
      {name:"a.png", kind:"missing"}, {name:"b.png", kind:"paired"}, {name:"c.png", kind:"added"},
    ]);
    expect(comparePixels(image(original), image(original, 1, 2))).toEqual({kind:"size"});
  });

  it("compara también alfa y no acepta un búfer incompleto", () => {
    const transparent = original.slice();
    transparent[3] = 100;
    expect(comparePixels(image(original),image(transparent))).toMatchObject({kind:"changed",count:1});
    expect(() => comparePixels(image(original), image(new Uint8ClampedArray(4)))).toThrow(RangeError);
    expect(comparePixels(image(original), image(original.slice()))).toEqual({kind:"equal"});
  });
});
