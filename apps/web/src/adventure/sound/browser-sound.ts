import { createVoice } from "./voice.js";

let context: AudioContext | undefined;
const clips = new Map<string, Promise<AudioBuffer>>();
const audio = () => context ??= new AudioContext();

// Safari starts sound only inside a gesture, and may pause it again after a call or a lock.
const wake = () => { if (context && context.state !== "running") void context.resume().catch(() => {}); };
for (const gesture of ["pointerup", "keydown"]) document.addEventListener(gesture, wake, { capture: true });

export const voice = createVoice<AudioBuffer>(url => {
  let clip = clips.get(url);
  if (!clip) {
    clip = fetch(url).then(r => { if (!r.ok) throw Error(String(r.status)); return r.arrayBuffer(); }).then(data => audio().decodeAudioData(data));
    clip.catch(() => clips.delete(url));
    clips.set(url, clip);
  }
  return clip;
}, (clip, ended) => {
  const source = audio().createBufferSource();
  source.buffer = clip;
  source.connect(audio().destination);
  source.onended = ended;
  source.start();
  return () => source.stop();
});

let muted = false;
export function setMuted(on: boolean) { muted = on; voice.mute(on); }

const TONES = [0, 523, 587, 659, 784, 880, 1047];
/**
 * Crea o despierta el audio dentro de un gesto de verdad. Sin gesto el navegador deja el contexto
 * suspendido y no suena nada: por eso las pantallas lo llaman en su primer toque.
 */
export function primeAudio() {
  if (muted) return;
  const c = audio();
  if (c.state !== "running") void c.resume().catch(() => {});
}

/** The six stone notes of the approved mock-up. Devuelve cuantos osciladores ha puesto a sonar. */
export function notes(list: readonly number[], gap = .2): number {
  if (muted || !context) return 0;
  if (context.state !== "running") void context.resume().catch(() => {});
  list.forEach((n, i) => {
    const o = context!.createOscillator(), g = context!.createGain(), at = context!.currentTime + i * gap;
    o.type = "triangle"; o.frequency.value = TONES[n] ?? 440;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(.1, at + .02); g.gain.exponentialRampToValueAtTime(.0008, at + .5);
    o.connect(g).connect(context!.destination); o.start(at); o.stop(at + .5);
  });
  return list.length;
}
