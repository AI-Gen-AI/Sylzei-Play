import { describe, expect, it } from "vitest";
import { playSessionLive, startPlaySessionBeat } from "../src/storage/play-session";

class Memory implements Storage {
  private rows = new Map<string, string>();
  get length() { return this.rows.size; }
  clear() { this.rows.clear(); }
  getItem(key: string) { return this.rows.get(key) ?? null; }
  key(index: number) { return [...this.rows.keys()][index] ?? null; }
  removeItem(key: string) { this.rows.delete(key); }
  setItem(key: string, value: string) { this.rows.set(key, value); }
}

const KEY = "sylzei.play.session";

describe("AC-189: una partida en curso se detecta antes de abrir la zona de adultos", () => {
  it("no bloquea si nadie ha escrito nada", () => {
    expect(playSessionLive(1_000, new Memory())).toBe(false);
  });

  it("bloquea mientras el latido está fresco", () => {
    const area = new Memory();
    area.setItem(KEY, JSON.stringify({ tab: 10_000 }));
    expect(playSessionLive(10_000 + 29_000, area)).toBe(true);
  });

  it("deja de bloquear cuando el latido caduca", () => {
    const area = new Memory();
    area.setItem(KEY, JSON.stringify({ tab: 10_000 }));
    expect(playSessionLive(10_000 + 31_000, area)).toBe(false);
  });

  it("bloquea si el valor no se puede leer", () => {
    const area = new Memory();
    area.setItem(KEY, "{");
    expect(playSessionLive(10_000, area)).toBe(true);
  });

  it("escribe al empezar y borra al salir", () => {
    const area = new Memory();
    const stop = startPlaySessionBeat(area);
    expect(playSessionLive(Date.now(), area)).toBe(true);
    stop();
    expect(area.getItem(KEY)).toBeNull();
    expect(playSessionLive(Date.now(), area)).toBe(false);
  });

  it("no borra el latido de otra pestaña que sigue jugando", () => {
    const area = new Memory();
    area.setItem(KEY, JSON.stringify({ otra: Date.now() }));
    const stop = startPlaySessionBeat(area);
    stop();
    expect(area.getItem(KEY)).not.toBeNull();
  });
});
