/**
 * El silencio del adulto. Es una preferencia del aparato (3.4.1.02), no de la partida:
 * quien silencia la tablet silencia todo lo que suena en ella.
 *
 * En esta base todavía no existe `storage/device-preferences.ts`; cuando la rama se apoye
 * en la base que trae #73, esto pasa a ser `readDevicePreference("audioMuted")` y se borra.
 */
export const AUDIO_MUTED_KEY = "sylzei.audio.muted";

export function deviceAudioMuted(): boolean {
  try {
    return window.localStorage.getItem(AUDIO_MUTED_KEY) === "1";
  } catch {
    return false;
  }
}
