import { describe, expect, it } from "vitest";
import { acceptsPointer, beginChallengeTouch, moveChallengeTouch, finishChallengeTouch, challengeDropTarget } from "../src/mechanics/challenges/challenge-touch.js";

const start = beginChallengeTouch(5, { x: 10, y: 20 });
const box = { left: 0, top: 0, right: 80, bottom: 50 };
const trays = [{ id: "left", rect: { left: 70, top: 0, right: 145, bottom: 50 } }];

describe("AC-172 · gesto común", () => {
  it("26 px exactos inclusive son toque; un movimiento diagonal se mide desde el origen", () => {
    expect(finishChallengeTouch(start, 5, { x: 20, y: 44 })).toEqual({ kind: "tap" });
    expect(finishChallengeTouch(start, 5, { x: 36.1, y: 20 })).toEqual({ kind: "drop", point: { x: 36.1, y: 20 } });
  });
  it("tiembla desde un origen estable y conserva el estado de arrastre si vuelve", () => {
    let drag = moveChallengeTouch(start, 5, { x: 31, y: 20 });
    drag = moveChallengeTouch(drag, 5, { x: 45, y: 20 });
    expect(finishChallengeTouch(drag, 5, { x: 12, y: 20 })).toEqual({ kind: "drop", point: { x: 12, y: 20 } });
    expect(finishChallengeTouch(start, 6, { x: 40, y: 20 })).toBeNull();
    expect(moveChallengeTouch(start, 6, { x: 100, y: 100 })).toBe(start);
  });
  it("el lápiz y el ratón también tocan y arrastran; un segundo dedo o el botón derecho, no", () => {
    for (const pointerType of ["touch", "pen", "mouse"]) expect(acceptsPointer({ isPrimary: true, button: 0, pointerType })).toBe(true);
    expect(acceptsPointer({ isPrimary: false, button: 0, pointerType: "touch" })).toBe(false);
    expect(acceptsPointer({ isPrimary: true, button: 2, pointerType: "mouse" })).toBe(false);
  });
  it("da prioridad a la caja al soltar en el solape; no atrae piezas desde fuera", () => {
    expect(challengeDropTarget({ x: 75, y: 25 }, box, trays)).toEqual({ kind: "box" });
    expect(challengeDropTarget({ x: 81, y: 25 }, box, trays)).toEqual({ kind: "tray", id: "left" });
    expect(challengeDropTarget({ x: 69, y: 51 }, box, trays)).toBeNull();
  });
});
