import { describe, expect, it } from "vitest";
import { AUDIO_MUTED_KEY, REDUCED_MOTION_KEY, hasDevicePreference, readDevicePreference, writeDevicePreference } from "../src/storage/device-preferences.js";
import { reducedMotion } from "../src/adventure/motion.js";

function area(initial: Record<string, string> = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => { map.set(key, value); },
    removeItem: (key: string) => { map.delete(key); },
  } as unknown as Storage;
}

describe("preferencias del aparato", () => {
  it("distingue «el adulto no ha elegido» de «ha elegido sonido»", () => {
    const empty = area();
    expect(hasDevicePreference("audioMuted", empty)).toBe(false);
    expect(readDevicePreference("audioMuted", empty)).toBe(false);
    const on = area({ [AUDIO_MUTED_KEY]: "0" });
    expect(hasDevicePreference("audioMuted", on)).toBe(true);
    expect(readDevicePreference("audioMuted", on)).toBe(false);
    const off = area({ [AUDIO_MUTED_KEY]: "1" });
    expect(hasDevicePreference("audioMuted", off)).toBe(true);
    expect(readDevicePreference("audioMuted", off)).toBe(true);
    // Un valor que no es ni "1" ni "0" no cuenta como elección.
    expect(hasDevicePreference("audioMuted", area({ [AUDIO_MUTED_KEY]: "true" }))).toBe(false);
  });

  it("guarda con las dos claves del aparato y sin almacenamiento no hace nada", () => {
    const store = area();
    writeDevicePreference("reducedMotion", true, store);
    expect(store.getItem(REDUCED_MOTION_KEY)).toBe("1");
    writeDevicePreference("reducedMotion", false, store);
    expect(store.getItem(REDUCED_MOTION_KEY)).toBe("0");
    expect(() => writeDevicePreference("audioMuted", true, null)).not.toThrow();
    expect(readDevicePreference("audioMuted", null)).toBe(false);
    expect(hasDevicePreference("audioMuted", null)).toBe(false);
  });

  it("menos movimiento: manda el aparato cuando el adulto eligió", () => {
    const original = { localStorage: globalThis.localStorage, window: globalThis.window };
    const map = new Map<string, string>();
    const store = {
      getItem: (key: string) => map.get(key) ?? null,
      setItem: (key: string, value: string) => { map.set(key, value); },
      removeItem: (key: string) => { map.delete(key); },
    } as unknown as Storage;
    let systemSaysLess = false;
    Object.defineProperty(globalThis, "localStorage", { value: store, configurable: true, writable: true });
    Object.defineProperty(globalThis, "window", { value: { localStorage: store, matchMedia: () => ({ matches: systemSaysLess }) }, configurable: true, writable: true });
    try {
      // El sistema pide menos movimiento y el aparato no ha elegido: manda el sistema.
      systemSaysLess = true;
      expect(reducedMotion()).toBe(true);
      // El aparato dice que no, aunque el sistema lo pida: manda el aparato.
      store.setItem(REDUCED_MOTION_KEY, "0");
      expect(reducedMotion()).toBe(false);
      // Y si dice que sí, aunque el sistema no lo pida.
      store.setItem(REDUCED_MOTION_KEY, "1");
      systemSaysLess = false;
      expect(reducedMotion()).toBe(true);
    } finally {
      Object.defineProperty(globalThis, "localStorage", { value: original.localStorage, configurable: true, writable: true });
      Object.defineProperty(globalThis, "window", { value: original.window, configurable: true, writable: true });
    }
  });
});
