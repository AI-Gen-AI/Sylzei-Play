import { DECIDING_STONES, StoneSchema, TRIAL_HEARD, TRIAL_LENGTH, TRIAL_MISSES, TrialStateSchema } from "@sylzei/content-schemas";
import type { AssistanceLevel, Hero, Line, Stone, TrialOrder, TrialPhase, TrialScript, TrialState } from "@sylzei/content-schemas";
import type { JourneyStatus } from "../journey/journey-engine.js";
import { playRule, seededRandom } from "../songs/song-engine.js";

export type TrialInput =
  | { type: "NEXT" }
  | { type: "PICK"; option: number }
  | { type: "REVEAL"; stone: number }
  | { type: "PLACE"; stone: number; note: number | null }
  | { type: "CHECK" }
  | { type: "HINT" }
  /** Usar la habilidad nueva en la pantalla de piedra. */
  | { type: "USE" };

/** Lo que la pantalla debe contar, en orden y después de guardar. */
export type TrialEffect =
  | { type: "SAY"; line: Line }
  | { type: "REVEALED"; stone: number; note: Stone; decides: boolean }
  | { type: "WRONG_STONE"; stone: number }
  | { type: "LIGHTS_OUT" }
  | { type: "SHOW_ANSWER"; notes: Stone[] }
  | { type: "SONG_COMPLETE" }
  /** En la misma transacción se guarda lo que devuelve `greatTrialMoment` con esta ayuda. */
  | { type: "TRIAL_PASSED"; assistance: AssistanceLevel }
  | { type: "OPEN_ACTIVITY"; activity: "SONGS" }
  | { type: "OPEN_PLACE"; place: string }
  | { type: "LEAVE" }
  | { type: "FINISH" };

export interface TrialStep { state: TrialState; effects: TrialEffect[] }
type Trio = readonly [Stone, Stone, Stone];
type Row = NonNullable<TrialState["row"]>;
type Board = NonNullable<TrialState["board"]>;

const ORDERS: readonly TrialOrder[] = ["MIRROR_FIRST", "REPEAT_FIRST"];
const decides = (stone: number) => (DECIDING_STONES as readonly number[]).includes(stone);

/** La fila entera según qué regla va primero. */
export function trialIdea([a, b, c]: Trio, order: TrialOrder): Stone[] {
  return playRule({ kind: "MIRROR", half: order === "MIRROR_FIRST" ? [a, b, c, c, b, a] : [a, b, c, a, b, c] }, TRIAL_LENGTH)!;
}
/** La solución de la fila que toca. */
export function trialNotes(state: TrialState): Stone[] {
  if (!state.row) throw new Error("Aquí todavía no hay ninguna fila");
  return trialIdea(state.row.trio, state.row.order);
}
const isDark = (state: TrialState, stone: number) => state.board?.placed[stone] === null;
/** Luces apagadas que dicen qué idea es la buena. */
export const decidingStones = (state: TrialState): number[] => DECIDING_STONES.filter((i) => isDark(state, i));
/** Las que brillan para orientar, cuando ya se han destapado dos que no deciden. */
export const glowingStones = (state: TrialState): number[] => (state.phase === "REVEAL" && state.board!.revealed.length >= 2 ? decidingStones(state) : []);

/** Reparte una fila nueva. Sale de la semilla: cerrar y volver no sirve para cambiarla. */
function deal(state: TrialState, leaf: 1 | 2, order?: TrialOrder): TrialState {
  // Dos semillas seguidas no deben dar filas parecidas.
  const rnd = seededRandom(Math.imul(state.seed + 1, 0x9e3779b1) + state.dealt);
  const pick = <T>(xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
  let trio: [Stone, Stone, Stone];
  do trio = [pick([1, 2, 3, 4, 5, 6]), pick([1, 2, 3, 4, 5, 6]), pick([1, 2, 3, 4, 5, 6])];
  while (new Set(trio).size < 3 || trio.join() === state.row?.trio.join());
  const row: Row = { trio, order: order ?? pick(ORDERS), loose: leaf === 2 ? pick(DECIDING_STONES) : null };
  return { ...state, leaf, row, dealt: state.dealt + 1, defended: null, phase: leaf === 1 ? "DEFEND" : "ALONE", board: blankBoard(row) };
}
const lit = (row: Row, revealed: readonly number[], stone: number) => stone < TRIAL_HEARD || stone === row.loose || revealed.includes(stone);
function blankBoard(row: Row): Board {
  return { placed: trialIdea(row.trio, row.order).map((n, i) => (lit(row, [], i) ? n : null)), revealed: [], misses: 0, hints: 0 };
}

const isOpen = (script: TrialScript, status: JourneyStatus) => !!status.next?.trialOpen && status.next.toFormTier === script.toFormTier;

/** Lo que pasa al acercarse a la puerta, según los puntos. */
export function knockDoor(script: TrialScript, status: JourneyStatus, firstTime: boolean): { door: "CLOSED" | "SINGING" | "CROSSED"; lines: Line[] } {
  if (status.formTier >= script.toFormTier) return { door: "CROSSED", lines: [] };
  if (isOpen(script, status)) return { door: "SINGING", lines: [] };
  return { door: "CLOSED", lines: firstTime ? [script.door.first, script.door.closed] : [script.door.closed] };
}

/** Null si los puntos todavía no han abierto la puerta, o si ya se cruzó. */
export function startTrial(script: TrialScript, hero: Hero, status: JourneyStatus, seed: number): TrialStep | null {
  if (!isOpen(script, status)) return null;
  return {
    state: { trialId: script.id, hero, phase: "MEET", seed: Number.isSafeInteger(Math.trunc(seed)) ? Math.abs(Math.trunc(seed)) : 0, dealt: 0, leaf: 1, row: null, board: null, defended: null, offered: false, helped: false },
    effects: [],
  };
}

const WON: readonly TrialPhase[] = ["EXPLAIN", "ROOM", "EYES", "DONE"];
const PLAYING: readonly TrialPhase[] = ["DEFEND", "REVEAL", "TOGETHER", "ALONE", "OFFER", "OUT"];

/** Un guardado dañado no debe enseñar una fila imposible ni dejar sin salida. */
function makesSense(s: TrialState): boolean {
  if (!PLAYING.includes(s.phase)) return true;
  const { row, board } = s;
  if (!row || !board) return false;
  if ((row.loose !== null) !== (s.leaf === 2) || (row.loose !== null && !decides(row.loose))) return false;
  if (s.phase !== "OUT" && (s.phase === "ALONE" || s.phase === "OFFER") !== (s.leaf === 2)) return false;
  if ((board.misses >= TRIAL_MISSES) !== (s.phase === "OUT")) return false;
  if ((s.phase === "REVEAL" || s.phase === "TOGETHER") && !s.defended) return false;
  // Mientras se comparan las ideas no se enciende nada a mano: con más luces puestas no quedaría nada que tocar.
  if (s.phase === "DEFEND" && board.revealed.length) return false;
  if (s.phase === "REVEAL" && board.revealed.some(decides)) return false;
  if ((s.phase === "DEFEND" || s.phase === "REVEAL") && board.placed.some((n, i) => n !== null && !lit(row, board.revealed, i))) return false;
  return trialNotes(s).every((n, i) => !lit(row, board.revealed, i) || board.placed[i] === n);
}

/**
 * Retoma lo guardado. Null: no hay nada que enseñar (la puerta está cerrada o ya se cruzó).
 * Si la forma ya está ganada, se ve la transformación aunque se cerrara a medias.
 */
export function resumeTrial(script: TrialScript, saved: unknown, hero: Hero, status: JourneyStatus, seed: number): TrialStep | null {
  const read = TrialStateSchema.safeParse(saved), state = read.success ? read.data : null;
  const again = () => startTrial(script, hero, status, seed);
  if (!state || state.trialId !== script.id || state.hero !== hero || !makesSense(state)) return again();
  if (WON.includes(state.phase)) {
    if (status.formTier < script.toFormTier) return again();
    if (state.phase === "DONE") return null;
    // Explicarlo no da ni quita nada: al volver se va directo a lo que se ha ganado.
    return { state: state.phase === "EXPLAIN" ? { ...state, phase: "ROOM" } : state, effects: [] };
  }
  if (!isOpen(script, status)) return null;
  return { state: state.phase === "OUT" ? deal(state, state.leaf) : state, effects: [] };
}

/** Lo que se dice al entrar en este momento, también al volver. En la sala manda `script.room`. */
export function trialScene(script: TrialScript, state: TrialState): { lines: Line[] } {
  if (state.phase === "DONE") return { lines: [] };
  if (state.phase === "ROOM") return { lines: script.room.flatMap((r) => r.line ?? []) };
  return { lines: script.scenes[state.phase] };
}

const say = (...lines: Line[]): TrialEffect[] => lines.map((line) => ({ type: "SAY", line }));

/**
 * Única puerta de la prueba: estado + acción → estado nuevo + lo que hay que contar. Una acción
 * fuera de lugar no cambia nada, así que un doble toque no salta un momento ni gana dos veces.
 */
export function stepTrial(script: TrialScript, state: TrialState, input: TrialInput): TrialStep {
  const stay: TrialStep = { state, effects: [] };
  const to = (next: TrialState, ...effects: TrialEffect[]): TrialStep => ({ state: next, effects });
  const option = input.type === "PICK" ? input.option : null;

  switch (state.phase) {
    case "MEET":
      return option === 0 ? to({ ...state, phase: "EXAMPLE" }) : option === 1 ? to(state, { type: "LEAVE" }) : stay;
    case "EXAMPLE":
      return input.type === "NEXT" ? to(deal(state, 1)) : stay;
    case "DEFEND": {
      const defended = option === null ? undefined : ORDERS[option];
      return defended ? to({ ...state, defended, phase: "REVEAL" }) : stay;
    }
    case "REVEAL": {
      if (input.type !== "REVEAL" || !isDark(state, input.stone)) return stay;
      const board = state.board!, { stone } = input, note = trialNotes(state)[stone]!;
      const next: TrialState = { ...state, board: { ...board, revealed: [...board.revealed, stone], placed: board.placed.map((n, i) => (i === stone ? note : n)) } };
      const shown: TrialEffect = { type: "REVEALED", stone, note, decides: decides(stone) };
      if (!decides(stone)) return to(next, shown, ...say(script.say.agree));
      return to({ ...next, phase: "TOGETHER" }, shown, ...say(state.defended === state.row!.order ? script.say.yours : script.say.mine));
    }
    case "TOGETHER":
    case "ALONE":
      return lightUp(script, state, input);
    case "OFFER":
      if (option === 0) return to(deal(state, 2), { type: "SHOW_ANSWER", notes: trialNotes(state) }, ...say(...script.say.answerShown));
      return option === 1 ? to({ ...state, phase: "ALONE" }, ...say(script.say.noThanks)) : stay;
    case "OUT":
      if (option === 0) return to(deal(state, state.leaf));
      return option === 1 ? to(state, { type: "OPEN_ACTIVITY", activity: "SONGS" }) : option === 2 ? to(state, { type: "LEAVE" }) : stay;
    case "EXPLAIN": {
      const why = option === null ? undefined : script.why.options[option];
      if (!why) return stay;
      return why.reply ? to(state, ...say(why.reply)) : to({ ...state, phase: "ROOM" }, ...say(script.say.explained));
    }
    case "ROOM":
      return input.type === "NEXT" ? to({ ...state, phase: "EYES" }) : stay;
    case "EYES":
      if (input.type !== "USE") return stay;
      return to({ ...state, phase: "DONE" }, ...say(...script.say.ability), ...script.opens.map((place): TrialEffect => ({ type: "OPEN_PLACE", place })), { type: "FINISH" });
    case "DONE":
      return stay;
  }
}

/** Encender las luces que faltan: igual en las dos hojas, salvo quién ayuda y qué pasa al acertar. */
function lightUp(script: TrialScript, state: TrialState, input: TrialInput): TrialStep {
  const stay: TrialStep = { state, effects: [] }, board = state.board!, alone = state.phase === "ALONE";
  const put = (patch: Partial<Board>): TrialState => ({ ...state, board: { ...board, ...patch } });

  if (input.type === "PLACE") {
    const { stone, note } = input;
    if (board.placed[stone] === undefined || lit(state.row!, board.revealed, stone) || (note !== null && !StoneSchema.safeParse(note).success)) return stay;
    return { state: put({ placed: board.placed.map((n, i) => (i === stone ? note : n)) }), effects: [] };
  }
  if (input.type === "HINT") {
    const hint = (alone ? script.say.hintsAlone : script.say.hintsTogether)[board.hints];
    return hint ? { state: put({ hints: board.hints + 1 }), effects: say(hint) } : stay;
  }
  if (input.type !== "CHECK" || board.placed.includes(null)) return stay;

  const notes = trialNotes(state), wrong = notes.findIndex((n, i) => board.placed[i] !== n);
  if (wrong < 0) {
    const won: TrialState = { ...state, helped: state.helped || board.hints > 0 };
    if (alone) return { state: { ...won, phase: "EXPLAIN" }, effects: [{ type: "SONG_COMPLETE" }, { type: "TRIAL_PASSED", assistance: won.helped ? "A1" : "A0" }] };
    const other = ORDERS.find((o) => o !== state.row!.order);
    return { state: deal(won, 2, other), effects: [{ type: "SONG_COMPLETE" }, ...say(...script.say.firstLeaf)] };
  }
  // La canción se para en la primera equivocada: de ahí en adelante no se ha oído nada.
  const misses = board.misses + 1;
  const next = put({ misses, placed: notes.map((n, i) => (i < wrong || lit(state.row!, board.revealed, i) ? n : null)) });
  const effects: TrialEffect[] = [{ type: "WRONG_STONE", stone: wrong }];
  if (misses >= TRIAL_MISSES) return { state: { ...next, phase: "OUT" }, effects: [...effects, { type: "LIGHTS_OUT" }] };
  const offer = alone && !state.offered;
  return { state: offer ? { ...next, phase: "OFFER", offered: true } : next, effects: [...effects, ...say(script.say.miss)] };
}
