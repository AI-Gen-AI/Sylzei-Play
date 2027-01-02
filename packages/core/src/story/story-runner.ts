import { StoneSchema, StoryStateSchema } from "@sylzei/content-schemas";
import type { AssistanceLevel, Award, Beat, Hero, Line, Speaker, Spot, Stone, StoryScript, StoryState } from "@sylzei/content-schemas";

export type StoryInput =
  | { type: "NEXT" }
  | { type: "ARRIVE"; spotId: string }
  | { type: "REVEAL"; stone: number }
  | { type: "PLACE"; stone: number; note: Stone | null }
  | { type: "CHECK" }
  | { type: "HINT" }
  | { type: "PICK"; option: number };

/** Lo que la pantalla debe contar, en orden. */
export type StoryEffect =
  | { type: "SAY"; line: Line }
  | { type: "REVEALED"; stone: number; note: Stone; separates: boolean }
  | { type: "WRONG_STONE"; stone: number }
  /** Ofrecer una pista. Solo cuenta como ayuda si el niño la acepta (HINT). */
  | { type: "OFFER_HINT" }
  | { type: "SONG_COMPLETE" }
  | { type: "OPEN_ACTIVITY"; activity: "SONGS" | "TRIAL" }
  | { type: "AWARD"; award: Award; assistance: AssistanceLevel }
  | { type: "OPEN_PLACE"; place: string }
  | { type: "ENTER"; beatId: string }
  | { type: "FINISH" };

export interface StoryStep { state: StoryState; effects: StoryEffect[] }

type Board = NonNullable<StoryState["board"]>;
type BoardBeat = Extract<Beat, { kind: "IDEAS" | "BUILD" }>;

export function currentBeat(script: StoryScript, state: StoryState): Beat {
  const beat = script.beats.find((b) => b.id === state.beatId);
  if (!beat || state.scriptId !== script.id) throw new Error("El punto guardado no corresponde a esta aventura");
  return beat;
}

/** Quién habla de verdad, según el héroe elegido, y con qué grabación. */
export function castLine(line: Line, hero: Hero): { who: Exclude<Speaker, "hero" | "buddy">; text: string; voice: string } | null {
  if (line.onlyFor && line.onlyFor !== hero) return null;
  const buddy: Hero = hero === "max" ? "nova" : "max";
  const who = line.who === "hero" ? hero : line.who === "buddy" ? buddy : line.who;
  return { who, text: line.text, voice: typeof line.voice === "string" ? line.voice : line.voice[who as Hero] };
}

const freshBoard = (beat: BoardBeat, known: readonly number[] = []): Board => ({
  placed: beat.notes.map((n, i) => (i < beat.heard || known.includes(i) ? n : null)),
  revealed: [...known], misses: 0, hints: 0,
});

function enter(script: StoryScript, state: StoryState, beatId: string): StoryStep {
  const from = script.beats.find((b) => b.id === state.beatId), beat = script.beats.find((b) => b.id === beatId)!;
  // Lo que se destapó al comparar ideas sigue a la vista al completar esa misma canción.
  const known = from?.kind === "IDEAS" && beat.kind === "BUILD" && from.notes.join() === beat.notes.join() ? state.board?.revealed : undefined;
  const effects: StoryEffect[] = [{ type: "ENTER", beatId }];
  const opened = [...state.opened];
  for (const place of beat.opens) if (!opened.includes(place)) { opened.push(place); effects.push({ type: "OPEN_PLACE", place }); }
  if (beat.kind === "END") effects.push({ type: "SAY", line: beat.hook }, { type: "FINISH" });
  return {
    state: {
      ...state, beatId, visited: [], opened, finished: beat.kind === "END",
      board: beat.kind === "IDEAS" || beat.kind === "BUILD" ? freshBoard(beat, known) : null,
    },
    effects,
  };
}

export function startStory(script: StoryScript, hero: Hero): StoryStep {
  const blank: StoryState = { scriptId: script.id, contentVersion: script.contentVersion, hero, beatId: script.start, visited: [], board: null, opened: [], finished: false };
  return enter(script, blank, script.start);
}

/**
 * Retoma lo guardado. Nunca falla: si es de otra aventura o de otro héroe, está dañado o su momento ya no
 * existe, empieza de nuevo. Los méritos ya ganados se guardan aparte y no se pierden.
 */
export function resumeStory(script: StoryScript, saved: unknown, hero: Hero): StoryStep {
  const read = StoryStateSchema.safeParse(saved);
  const beat = read.success && read.data.scriptId === script.id && read.data.hero === hero ? script.beats.find((b) => b.id === read.data.beatId) : undefined;
  if (!read.success || !beat) return startStory(script, hero);
  const { board, ...rest } = read.data;
  const has = beat.kind === "IDEAS" || beat.kind === "BUILD";
  // Al destapar una piedra que separa las ideas se sale de ese momento: guardada, sería un callejón.
  const stuck = beat.kind === "IDEAS" && !!board?.revealed.some((i) => beat.ideas[0].notes[i] !== beat.ideas[1].notes[i]);
  const fits = has && board && !stuck && board.placed.length === beat.notes.length && board.revealed.every((i) => i < beat.notes.length)
    && beat.notes.every((n, i) => (i >= beat.heard && !board.revealed.includes(i)) || board.placed[i] === n);
  return { state: { ...rest, contentVersion: script.contentVersion, finished: beat.kind === "END", board: !has ? null : fits ? board : freshBoard(beat) }, effects: [] };
}

const say = (lines: readonly Line[]): StoryEffect[] => lines.map((line) => ({ type: "SAY", line }));
const forNote = (lines: readonly Line[], note: Stone) => lines.filter((l) => l.onNote === undefined || l.onNote === note);
const same = (state: StoryState, effects: StoryEffect[] = []): StoryStep => ({ state, effects });

/**
 * Única puerta de la historia: estado + acción → estado nuevo + lo que hay que contar.
 * No toca pantalla, sonido ni disco. Una acción fuera de lugar no cambia nada, así que un
 * doble toque o una animación tardía no puede saltarse un momento ni cobrar dos veces.
 */
export function stepStory(script: StoryScript, state: StoryState, input: StoryInput): StoryStep {
  const beat = currentBeat(script, state);
  const go = (next: string, before: StoryEffect[]): StoryStep => {
    const entered = enter(script, state, next);
    return { state: entered.state, effects: [...before, ...entered.effects] };
  };
  const pay = (award: Award | undefined, assistance: AssistanceLevel = "A0"): StoryEffect[] => award ? [{ type: "AWARD", award, assistance }] : [];

  switch (beat.kind) {
    case "TALK":
      // La pantalla ya ha contado `lines` al entrar; NEXT significa «he terminado de escuchar».
      return input.type === "NEXT" ? go(beat.next, pay(beat.award)) : same(state);
    case "EXAMPLE":
      return input.type === "NEXT" ? go(beat.next, []) : same(state);
    case "CHALLENGE":
      // El reto lo juega la familia; la pantalla solo manda NEXT cuando la familia dice que ha llegado.
      return input.type === "NEXT" ? go(beat.next, [...pay(beat.award), ...say(beat.done)]) : same(state);
    case "WALK": {
      if (input.type !== "ARRIVE") return same(state);
      const spot = beat.spots.find((p) => p.id === input.spotId);
      if (!spot || !spotReady(beat, state, spot)) return same(state);
      const first = !state.visited.includes(spot.id);
      const effects = [...say(spot.lines), ...(first ? pay(spot.award) : []), ...(spot.activity ? [{ type: "OPEN_ACTIVITY" as const, activity: spot.activity }] : [])];
      if (spot.next) return go(spot.next, effects);
      return same({ ...state, visited: first ? [...state.visited, spot.id] : state.visited }, effects);
    }
    case "CHOICE": {
      const option = input.type === "PICK" ? beat.options[input.option] : undefined;
      return option ? go(option.next, [...say(option.lines), ...pay(option.award)]) : same(state);
    }
    case "TEACH": {
      const option = input.type === "PICK" ? beat.options[input.option] : undefined;
      if (!option) return same(state);
      if (option.reply) return same(state, say([option.reply]));
      return go(beat.next, [...pay(beat.award), ...say(beat.done)]);
    }
    case "IDEAS": {
      const board = state.board ?? freshBoard(beat);
      if (input.type !== "REVEAL" || !Number.isInteger(input.stone) || beat.notes[input.stone] === undefined) return same(state);
      if (input.stone < beat.heard) return same(state, say([beat.say.agreeHeard]));
      if (board.revealed.includes(input.stone)) return same(state, say([beat.say.seen]));
      const note = beat.notes[input.stone]!, separates = beat.ideas[0].notes[input.stone] !== beat.ideas[1].notes[input.stone];
      const revealed = [...board.revealed, input.stone];
      const next = { ...state, board: { ...board, revealed, placed: board.placed.map((n, i) => (i === input.stone ? note : n)) } };
      const shown: StoryEffect = { type: "REVEALED", stone: input.stone, note, separates };
      if (!separates) return same(next, [shown, ...say(beat.say.retry)]);
      const entered = enter(script, next, beat.next);
      // Destapar a ciegas también resuelve, pero vale menos que elegir bien a la primera.
      return { state: entered.state, effects: [shown, ...say(forNote(beat.done, note)), ...pay(beat.award, revealed.length > 1 ? "A1" : "A0"), ...entered.effects] };
    }
    case "BUILD": {
      const board = state.board ?? freshBoard(beat);
      const fixed = (i: number) => i < beat.heard || board.revealed.includes(i);
      const put = (patch: Partial<Board>) => ({ ...state, board: { ...board, ...patch } });
      if (input.type === "PLACE") {
        if (beat.notes[input.stone] === undefined || fixed(input.stone)) return same(state);
        if (input.note !== null && !StoneSchema.safeParse(input.note).success) return same(state);
        return same(put({ placed: board.placed.map((n, i) => (i === input.stone ? input.note : n)) }));
      }
      if (input.type === "HINT") {
        const hint = beat.hints[board.hints];
        if (hint) return same(put({ hints: board.hints + 1 }), say([hint]));
        const stone = beat.notes.findIndex((n, i) => board.placed[i] !== n);
        if (stone < 0) return same(state);
        return same(put({ hints: board.hints + 1, revealed: [...board.revealed, stone], placed: board.placed.map((n, i) => (i === stone ? beat.notes[i]! : n)) }),
          [{ type: "REVEALED", stone, note: beat.notes[stone]!, separates: false }]);
      }
      if (input.type !== "CHECK" || board.placed.some((n) => n === null)) return same(state);
      const wrong = beat.notes.findIndex((n, i) => board.placed[i] !== n);
      if (wrong < 0) return go(beat.next, [{ type: "SONG_COMPLETE" }, ...pay(beat.award, helpUsed(board, beat.hints.length)), ...say(beat.done)]);
      const misses = board.misses + 1;
      // Las piedras acertadas se quedan: equivocarse no obliga a empezar de cero.
      return same(put({ misses, placed: board.placed.map((n, i) => (n === beat.notes[i] ? n : null)) }),
        [{ type: "WRONG_STONE", stone: wrong }, ...say([beat.firstMiss]), ...(misses >= 2 && board.hints === 0 ? [{ type: "OFFER_HINT" as const }] : [])]);
    }
    case "END":
      return same(state);
  }
}

/** Ayuda usada en un tablero: ninguna, pistas, o alguna piedra destapada. */
export function helpUsed(board: Pick<Board, "hints">, hintCount: number): AssistanceLevel {
  return board.hints === 0 ? "A0" : board.hints <= hintCount ? "A1" : "A2";
}

type Walk = Extract<Beat, { kind: "WALK" }>;
/** El sitio que hace avanzar se enciende cuando se han mirado los obligatorios. */
export function spotReady(beat: Walk, state: StoryState, spot: Spot): boolean {
  return !spot.next || beat.spots.every((p) => p.optional || p.next || state.visited.includes(p.id));
}

/** Adónde lleva el rastro de luz ahora mismo: siempre hay uno, y solo uno. */
export function guideSpot(beat: Walk, state: StoryState): Spot {
  return beat.spots.find((p) => !p.optional && !p.next && !state.visited.includes(p.id)) ?? beat.spots.find((p) => p.next)!;
}
