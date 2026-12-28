export const AUDIO_MUTED_KEY = "sylzei.audio.muted";
export const REDUCED_MOTION_KEY = "sylzei.motion.reduced";

export type DevicePreference = "audioMuted" | "reducedMotion";

const KEYS: Record<DevicePreference, string> = {
  audioMuted: AUDIO_MUTED_KEY,
  reducedMotion: REDUCED_MOTION_KEY,
};

function defaultArea(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** False when the adult has never touched the switch, so the play shell keeps its own value. */
export function readDevicePreference(preference: DevicePreference, area: Storage | null = defaultArea()): boolean {
  if (!area) return false;
  try {
    return area.getItem(KEYS[preference]) === "1";
  } catch {
    return false;
  }
}

/** True only when the adult has actually chosen a value for this device. */
export function hasDevicePreference(preference: DevicePreference, area: Storage | null = defaultArea()): boolean {
  if (!area) return false;
  try {
    const value = area.getItem(KEYS[preference]);
    return value === "1" || value === "0";
  } catch {
    return false;
  }
}

export function writeDevicePreference(preference: DevicePreference, value: boolean, area: Storage | null = defaultArea()): void {
  if (!area) return;
  try {
    area.setItem(KEYS[preference], value ? "1" : "0");
  } catch {
    // almacenamiento lleno o bloqueado: la pantalla se queda con su valor
  }
}
