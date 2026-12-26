import type { Song, SongRule, Stone } from "@sylzei/content-schemas";

/** Después del seis vuelve el uno. */
const wrap = (n: number): Stone => ((((n - 1) % 6) + 6) % 6) + 1;

/**
 * Escribe la canción completa. Devuelve null si la regla se sale de 1–6 o no cabe en
 * la longitud pedida: una regla así nunca debe llegar a la pantalla.
 */
export function playRule(rule: SongRule, length: number): Stone[] | null {
  const at = (fn: (i: number) => number) => Array.from({ length }, (_, i) => fn(i));
  let notes: number[];
  switch (rule.kind) {
    case "REPEAT":
      notes = at((i) => rule.group[i % rule.group.length]!);
      break;
    case "STEP":
      notes = at((i) => rule.start + i * rule.step);
      break;
    case "COUNT_UP": {
      notes = [];
      for (let n = rule.start; notes.length < length; n++) for (let k = 0; k < n; k++) notes.push(n);
      notes = notes.slice(0, length);
      break;
    }
    case "MIRROR":
      if (rule.half.length * 2 !== length) return null;
      notes = [...rule.half, ...[...rule.half].reverse()];
      break;
    case "REFRAIN": {
      notes = [];
      for (let top = 1; notes.length < length; top++) for (let n = 1; n <= top; n++) notes.push(n);
      notes = notes.slice(0, length);
      break;
    }
    case "INTERLEAVE":
      notes = at((i) => (i % 2 ? rule.b + ((i - 1) / 2) * rule.stepB : rule.a + (i / 2) * rule.stepA));
      break;
    case "ROTATE":
      notes = at((i) => rule.group[(i + Math.floor(i / 3)) % 3]!);
      break;
    case "SELF_COUNT": {
      // Cada piedra n dice cuántas veces suena el número n (sucesión de Golomb).
      const count = [0, 1];
      notes = [1];
      for (let n = 2; notes.length < length; n++) {
        count[n] = 1 + count[n - count[count[n - 1]!]!]!;
        for (let k = 0; k < count[n]!; k++) notes.push(n);
      }
      notes = notes.slice(0, length);
      break;
    }
    case "SUM_WRAP": {
      notes = [rule.a, rule.b];
      while (notes.length < length) notes.push(wrap(notes.at(-1)! + notes.at(-2)!));
      break;
    }
    case "GROWING_JUMP": {
      notes = [rule.start];
      for (let j = rule.jump; notes.length < length; j++) notes.push(wrap(notes.at(-1)! + j));
      break;
    }
  }
  return notes.every((n) => n >= 1 && n <= 6) ? notes : null;
}

const NUMS = [1, 2, 3, 4, 5, 6] as const;
const STEPS = [-2, -1, 0, 1, 2] as const;

/** Todas las reglas que quien juega podría sospechar al oír el principio. */
function* candidateRules(heard: readonly Stone[], length: number): Generator<{ rule: SongRule; free: number }> {
  // `free` = cuántas piedras oídas hacen falta para fijar la regla; las demás la confirman.
  // Cualquier trozo que ya haya empezado a repetirse, también el de seis: «vuelve a empezar entera».
  for (let g = 2; g <= heard.length - 2; g++) yield { rule: { kind: "REPEAT", group: heard.slice(0, g) }, free: g };
  for (const step of STEPS) yield { rule: { kind: "STEP", start: heard[0]!, step }, free: 2 };
  yield { rule: { kind: "COUNT_UP", start: heard[0]! }, free: 1 };
  yield { rule: { kind: "REFRAIN" }, free: 1 };
  yield { rule: { kind: "SELF_COUNT" }, free: 1 };
  if (length % 2 === 0 && heard.length > length / 2) yield { rule: { kind: "MIRROR", half: heard.slice(0, length / 2) }, free: length / 2 };
  if (heard.length > 3) yield { rule: { kind: "ROTATE", group: heard.slice(0, 3) }, free: 3 };
  if (heard.length > 1) {
    yield { rule: { kind: "SUM_WRAP", a: heard[0]!, b: heard[1]! }, free: 2 };
    for (const stepA of STEPS) for (const stepB of STEPS)
      yield { rule: { kind: "INTERLEAVE", a: heard[0]!, stepA, b: heard[1]!, stepB }, free: 4 };
  }
  for (const jump of [1, 2, 3]) yield { rule: { kind: "GROWING_JUMP", start: heard[0]!, jump }, free: 2 };
}

/** Finales distintos, y razonables, que admite lo que ya se ha oído. */
export function possibleEndings(heard: readonly Stone[], length: number): { rule: SongRule; ending: Stone[] }[] {
  const found = new Map<string, { rule: SongRule; ending: Stone[] }>();
  for (const { rule, free } of candidateRules(heard, length)) {
    // Con menos de dos confirmaciones es una corazonada, no una regla que se haya oído.
    if (heard.length - free < 2) continue;
    const notes = playRule(rule, length);
    if (!notes || heard.some((n, i) => n !== notes[i])) continue;
    const ending = notes.slice(heard.length);
    if (!found.has(ending.join())) found.set(ending.join(), { rule, ending });
  }
  return [...found.values()];
}

export function songNotes(song: Pick<Song, "rule" | "length">): Stone[] {
  const notes = playRule(song.rule, song.length);
  if (!notes) throw new Error("La regla no cabe en seis ramas");
  return notes;
}

/** Una canción es justa si lo que se oye deja un único final posible: el suyo. */
export function isFairSong(song: Pick<Song, "rule" | "length" | "visible">): boolean {
  const notes = playRule(song.rule, song.length);
  if (!notes) return false;
  const endings = possibleEndings(notes.slice(0, song.visible), song.length);
  return endings.length === 1 && endings[0]!.ending.join() === notes.slice(song.visible).join();
}

/** Primera piedra equivocada, o null si la canción está completa y bien. */
export function firstWrongStone(song: Pick<Song, "rule" | "length">, placed: readonly (Stone | null)[]): number | null {
  const wrong = songNotes(song).findIndex((n, i) => placed[i] !== n);
  return wrong < 0 ? null : wrong;
}

/** Azar que se puede repetir: la misma semilla da siempre lo mismo. */
export function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Reglas sin parámetros o cuya pista grabada nombra las piedras: no admiten versión nueva. */
export const VARIABLE_RULES = ["REPEAT", "MIRROR", "INTERLEAVE", "ROTATE", "SUM_WRAP", "GROWING_JUMP"] as const;

/**
 * Misma regla con otras piedras. Sirve para repetir otro día sin haber memorizado la
 * respuesta y para la gran prueba. Determinista: la misma semilla da la misma canción.
 */
export function freshSong(song: Song, seed: number): Song | null {
  const rnd = seededRandom(seed), pick = <T>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
  const some = (n: number) => Array.from({ length: n }, () => pick(NUMS));
  const original = songNotes(song).join();
  for (let attempt = 0; attempt < 400; attempt++) {
    let rule: SongRule;
    switch (song.rule.kind) {
      case "REPEAT": rule = { kind: "REPEAT", group: some(song.rule.group.length) }; break;
      case "MIRROR": rule = { kind: "MIRROR", half: some(song.rule.half.length) }; break;
      case "ROTATE": rule = { kind: "ROTATE", group: some(3) }; break;
      case "INTERLEAVE": rule = { kind: "INTERLEAVE", a: pick(NUMS), stepA: pick([-1, 1]), b: pick(NUMS), stepB: 0 }; rule.stepB = -rule.stepA; break;
      case "SUM_WRAP": rule = { kind: "SUM_WRAP", a: pick(NUMS), b: pick(NUMS) }; break;
      case "GROWING_JUMP": rule = { kind: "GROWING_JUMP", start: pick(NUMS), jump: 1 }; break;
      default: return null;
    }
    const stones = rule.kind === "REPEAT" || rule.kind === "ROTATE" ? rule.group : null;
    if (stones && new Set(stones).size !== stones.length) continue;
    if (rule.kind === "MIRROR" && new Set(rule.half).size < 4) continue;
        // Con doce piedras, dos escaleras de 1 a 6 solo admiten una versión: con diez hay de sobra.
    const size = rule.kind === "INTERLEAVE" ? { length: 10, visible: 7 } : {};
    const next = { ...song, ...size, id: `${song.id}.n${seed}`, rule };
    if (!isFairSong(next)) continue;
    const notes = songNotes(next);
    // Una suma o un salto que da vueltas a dos o tres piedras ya no enseña su regla.
    if (rule.kind !== "REPEAT" && [1, 2, 3].some((p) => notes.every((n, i) => i < p || n === notes[i - p]))) continue;
    if (notes.join() !== original) return next;
  }
  return null;
}
