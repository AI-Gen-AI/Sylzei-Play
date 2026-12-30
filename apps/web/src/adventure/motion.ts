/** Less movement: the adult's choice on this device wins; without one, the system setting. */
import { hasDevicePreference, readDevicePreference } from "../storage/device-preferences.js";

export function reducedMotion(): boolean {
  if (hasDevicePreference("reducedMotion")) return readDevicePreference("reducedMotion");
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}
