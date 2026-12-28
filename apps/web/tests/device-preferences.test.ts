import { describe, expect, it } from "vitest";
import {
  AUDIO_MUTED_KEY, REDUCED_MOTION_KEY, hasDevicePreference, readDevicePreference, writeDevicePreference,
} from "../src/storage/device-preferences";

class Memory implements Storage {
  private rows = new Map<string, string>();
  get length() { return this.rows.size; }
  clear() { this.rows.clear(); }
  getItem(key: string) { return this.rows.get(key) ?? null; }
  key(index: number) { return [...this.rows.keys()][index] ?? null; }
  removeItem(key: string) { this.rows.delete(key); }
  setItem(key: string, value: string) { this.rows.set(key, value); }
}

describe("AC-189: los ajustes de la zona son del aparato, no de la partida", () => {
  it("sin tocar nada, no hay preferencia y el juego conserva la suya", () => {
    const area = new Memory();
    expect(hasDevicePreference("audioMuted", area)).toBe(false);
    expect(readDevicePreference("audioMuted", area)).toBe(false);
    expect(readDevicePreference("reducedMotion", area)).toBe(false);
  });

  it("guarda y lee cada ajuste en su clave", () => {
    const area = new Memory();
    writeDevicePreference("audioMuted", true, area);
    writeDevicePreference("reducedMotion", true, area);
    expect(area.getItem(AUDIO_MUTED_KEY)).toBe("1");
    expect(area.getItem(REDUCED_MOTION_KEY)).toBe("1");
    expect(hasDevicePreference("audioMuted", area)).toBe(true);
    expect(readDevicePreference("audioMuted", area)).toBe(true);
    writeDevicePreference("audioMuted", false, area);
    expect(area.getItem(AUDIO_MUTED_KEY)).toBe("0");
    expect(hasDevicePreference("audioMuted", area)).toBe(true);
    expect(readDevicePreference("audioMuted", area)).toBe(false);
    expect(readDevicePreference("reducedMotion", area)).toBe(true);
  });

  it("un valor que no es un sí o un no no cuenta como elegido", () => {
    const area = new Memory();
    area.setItem(AUDIO_MUTED_KEY, "quizá");
    expect(hasDevicePreference("audioMuted", area)).toBe(false);
    expect(readDevicePreference("audioMuted", area)).toBe(false);
  });

  it("sin almacenamiento no rompe", () => {
    expect(readDevicePreference("audioMuted", null)).toBe(false);
    expect(hasDevicePreference("audioMuted", null)).toBe(false);
    expect(() => writeDevicePreference("audioMuted", true, null)).not.toThrow();
  });
});
