import { SongSchema, type Song, type SongRule } from "@sylzei/content-schemas";

/** Niveles agrupados por dificultad estimada; la prueba con niños dirá si el orden acierta. */
export const BANDS = ["Para empezar", "Con calma", "Para pensar", "Difícil", "Para mayores"] as const;
export const bandOf = (level: number) => BANDS[Math.floor((level - 1) / 2)]!;

export interface TorreSong { song: Song; hints: [string, string]; reveal: string }

const R: [SongRule, string, string, string, { length: number; visible: number }?][] = [
  // Con seis piedras a la vista, y no cuatro: con cuatro también cabía «1-1-2-1-2-3».
  [{ kind: "REPEAT", group: [1, 1, 2] }, "Suena a golpes: un, un, dos.", "Un, un, dos. Un, un…", "Un, un, dos. Y otra vez.", { length: 9, visible: 6 }],
  [{ kind: "REPEAT", group: [1, 3, 2] }, "Hay un grupo de tres piedras que vuelve.", "Uno, tres, dos. Uno, tres, dos.", "Eran tres piedras que se repiten: uno, tres, dos."],
  [{ kind: "COUNT_UP", start: 1 }, "Cuenta cuántas veces sale cada número.", "Un uno, dos doses, tres treses. ¿Cuántos cuatros?", "Cada número sale tantas veces como dice."],
  [{ kind: "MIRROR", half: [1, 4, 2, 3, 5, 2] }, "Mira las dos piedras del centro.", "Es un espejo. Vuelve atrás, piedra a piedra.", "Era un espejo: la segunda mitad va al revés."],
  [{ kind: "REFRAIN" }, "Siempre vuelve al uno.", "Primero llega hasta uno, luego hasta dos, luego hasta tres.", "Cada vuelta llega un paso más lejos."],
  [{ kind: "INTERLEAVE", a: 1, stepA: 1, b: 6, stepB: -1 }, "Hay dos canciones mezcladas.", "Mira una piedra sí y otra no.", "Eran dos canciones: una sube y la otra baja."],
  [{ kind: "ROTATE", group: [2, 5, 1] }, "Míralas de tres en tres.", "La primera de cada grupo pasa al final del siguiente.", "En cada grupo, la primera piedra pasa al final."],
  [{ kind: "SELF_COUNT" }, "Cuenta cuántas veces sale cada número: una, dos, dos, tres.", "Esa cuenta es la propia canción. ¿Cuántos cincos tocan?", "La canción se cuenta a sí misma: cada piedra dice cuántas veces sale un número."],
  [{ kind: "SUM_WRAP", a: 1, b: 1 }, "Cada piedra nace de las dos anteriores.", "Súmalas. Si pasas de seis, después del seis vuelve el uno.", "Cada piedra es la suma de las dos anteriores."],
  [{ kind: "GROWING_JUMP", start: 1, jump: 1 }, "Mira el salto entre una piedra y la siguiente.", "El salto crece: uno, dos, tres. Y después del seis vuelve el uno.", "El salto crece de uno en uno, y después del seis vuelve el uno."],
];

export const TORRE_SONGS: readonly TorreSong[] = R.map(([rule, h1, h2, reveal, size], i) => ({
  song: SongSchema.parse({ id: `song.torre.n${i + 1}`, level: i + 1, length: 12, visible: 8, ...size, rule }),
  hints: [h1, h2], reveal,
}));

/** Niveles con versión nueva para otro día. En los demás, la regla o su primera pista no admiten otras piedras. */
export const FRESH_LEVELS: readonly number[] = [2, 4, 6, 7, 9, 10];

export interface Spoken { text: string; voice: string }
/**
 * Pistas y explicación de Max, con su grabación (max_m125 a max_m154). En la versión nueva
 * del nivel 2, la segunda pista y la explicación grabadas nombrarían piedras que no están.
 */
export function songHelp(level: number, isFresh: boolean): { hints: Spoken[]; reveal: Spoken } {
  const { hints: [first, second], reveal } = TORRE_SONGS[level - 1]!, base = 125 + (level - 1) * 3;
  const one = { text: first, voice: `max_m${base}` };
  if (isFresh && level === 2) return { hints: [one], reveal: one };
  return { hints: [one, { text: second, voice: `max_m${base + 1}` }], reveal: { text: reveal, voice: `max_m${base + 2}` } };
}

/** Un mérito por nivel. Una versión nueva da la ocasión de completarlo otro día, no de cobrar dos veces. */
export const songMerit = (level: number) => `merit.song.torre_${level}`;

/** Qué ofrecer al terminar una canción. Siempre se puede elegir otra cosa. */
export function afterSong(p: { level: number; cleanStreak: number; misses: number }): { next: number | null; skipTo: number | null; easier: number | null } {
  return {
    next: p.level < 10 ? p.level + 1 : null,
    skipTo: p.cleanStreak >= 2 && p.level <= 8 ? p.level + 2 : null,
    easier: p.misses >= 2 && p.level > 1 ? p.level - 1 : null,
  };
}
