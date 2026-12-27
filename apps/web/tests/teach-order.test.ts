import { expect, it } from "vitest";
import { shuffle } from "../src/adventure/dialogue/shuffle.js";

it("AC-091: the right reason can come first, second or third", () => {
  const seen = new Set<number>();
  for (let i = 0; i < 300; i++) {
    const order = shuffle(["bien", "brilla", "igual"]);
    expect(order.map(([, k]) => k).sort()).toEqual([0, 1, 2]);
    for (const [text, k] of order) expect(text).toBe(["bien", "brilla", "igual"][k]);
    seen.add(order.findIndex(([, k]) => k === 0));
  }
  expect([...seen].sort()).toEqual([0, 1, 2]);
});
