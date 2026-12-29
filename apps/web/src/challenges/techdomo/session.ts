import { teachFamily, teachIdeasLeft, teachPredict, type TeachState } from "@sylzei/core";
import { type TeachCase, type TeachFeature, type TeachPiece, type TeachPlace } from "@sylzei/content-schemas";
import type { HeroSay, PixelSay, Say } from "../../content/techdomo/frases.js";

/** Los niveles que declara la familia. La pantalla no inventa otros. */
export const TECH_DOMO_LEVELS = teachFamily.levels ?? 0;

export type TechdomoPhase = "intro" | "play" | "failed" | "won";
export type TechdomoAction =
  | { readonly kind: "begin" }
  | { readonly kind: "place"; readonly piece: number; readonly place: TeachPlace }
  | { readonly kind: "remove"; readonly piece: number }
  | { readonly kind: "check" }
  | { readonly kind: "hint" }
  | { readonly kind: "retry" };

/** Lo que la pantalla tiene que enseñar, en orden. No decide nada por su cuenta. */
export type TechdomoEffect =
  | { readonly kind: "say"; readonly say: Say }
  | { readonly kind: "lit"; readonly pieces: readonly number[] }
  /** La pista mira el rasgo: se encienden las bandejas de la regla. */
  | { readonly kind: "rule" }
  | { readonly kind: "returned"; readonly piece: number }
  | { readonly kind: "refused"; readonly piece: number }
  | { readonly kind: "tried"; readonly piece: number }
  | { readonly kind: "wrong"; readonly pieces: readonly number[] }
  /** La pieza que no está en la caja y descubre lo que la máquina aprendió mal (AC-184). */
  | { readonly kind: "extra"; readonly piece: TeachPiece }
  /** Dónde pone la máquina cada pieza que no era ejemplo, después de un intento (AC-185). */
  | { readonly kind: "classified"; readonly placements: readonly { readonly piece: number; readonly tray: TeachPlace }[] }
  | { readonly kind: "crossed"; readonly features: readonly TeachFeature[] }
  | { readonly kind: "completed" };

export interface TechdomoSession {
  readonly level: number;
  /** Semilla del caso que se está jugando. En predecir, cada intento trae otro caso. */
  readonly seed: number;
  readonly case: TeachCase;
  readonly play: TeachState;
  readonly phase: TechdomoPhase;
  /** Intentos sobre este nivel, empezando en 1. */
  readonly attempt: number;
  /** Ya ha fallado alguna vez en este nivel: «a la primera» deja de contar. */
  readonly failed: boolean;
  /** La frase de «la máquina cree otra cosa» ya se ha dicho en esta sesión. */
  readonly seenFailure: boolean;
  /** Toca decir la pista (al reintentar o al pedirla); se calla en cuanto se mueve una pieza. */
  readonly speakHint: boolean;
  /** Lo que la máquina ha entendido mal en el último fallo de enseñar. */
  readonly learned?: TeachFeature;
  /** Las piezas que sobraban o estaban en otra bandeja en el último fallo. */
  readonly wrongPieces: readonly number[];
  /** El rasgo del nivel anterior, para no repetir el cartel de las bandejas. */
  readonly previousTarget?: TeachFeature;
}

/** Dos piezas son la misma si coinciden en todo lo que se ve. */
const samePiece = (a: TeachPiece, b: TeachPiece) =>
  a.shape === b.shape && a.color === b.color && a.hole === b.hole && a.size === b.size && a.mark === b.mark;

const pixel = (say: PixelSay): Say => ({ who: "pixel", say });
const hero = (say: HeroSay): Say => ({ who: "hero", say });

/** Lo que va dibujado en las bandejas: se dice al empezar y cuando cambia la regla. */
const RULE: Readonly<Record<TeachFeature, readonly Say[]>> = {
  shape: [pixel("u00"), pixel("u01")],
  color: [pixel("x00"), pixel("x01"), pixel("x02")],
  hole: [pixel("u04"), pixel("u05"), pixel("u06")],
  size: [pixel("u07"), pixel("u08"), pixel("u09")],
  mark: [pixel("x03"), pixel("x04"), pixel("x05")],
};
/** Lo nuevo de cada nivel, tal como lo dice la maqueta. */
const NEW_LEVEL: Readonly<Record<number, readonly Say[]>> = {
  1: [pixel("t05"), hero("t03")],
  2: [pixel("t07")],
  3: [pixel("u03")],
  4: [pixel("x06")],
  8: [pixel("x07"), hero("u16")],
  9: [pixel("x07")],
  10: [pixel("x07")],
  11: [pixel("x08")],
  12: [pixel("x09")],
  14: [hero("t03")],
  15: [pixel("x06")],
  16: [pixel("x10")],
  17: [pixel("x07")],
  18: [pixel("x07")],
  19: [pixel("x07")],
  20: [pixel("x07")],
};
const HINT: Readonly<Record<TeachFeature, Say>> = { shape: hero("v05"), hole: hero("v06"), size: hero("v07"), color: hero("x14"), mark: hero("x15") };
const WITH_THESE: Readonly<Record<TeachFeature, Say>> = { shape: hero("u09"), hole: hero("u10"), size: hero("u11"), color: hero("x16"), mark: hero("x17") };
const WRONG_EXAMPLES: Readonly<Record<TeachFeature, Say>> = { color: hero("v01"), size: hero("v02"), shape: hero("v03"), hole: hero("v04"), mark: hero("x20") };
const WRONG_EXAMPLES_THREE: Readonly<Record<TeachFeature, Say>> = { ...WRONG_EXAMPLES, hole: hero("u02"), mark: hero("x21") };
const SOLVED: Readonly<Record<TeachFeature, Say>> = { shape: hero("t06"), hole: hero("u12"), size: hero("u13"), color: hero("x18"), mark: hero("x19") };
const MIRROR: Readonly<Record<TeachFeature, Say>> = { color: hero("x09"), shape: hero("x10"), hole: hero("x11"), size: hero("x12"), mark: hero("x13") };

const seenBy = (c: Extract<TeachCase, { mode: "PREDICT" }>) => [...c.examples, ...c.shown];

export function startTechdomo(level: number, seed: number, previousTarget?: TeachFeature): TechdomoSession {
  const c = teachFamily.generate(seed, level);
  // El cartel de las bandejas se enseña cuando el rasgo cambia: al empezar un nivel se compara con el
  // rasgo del nivel anterior, no con «nada». Si no, el nivel 8 abierto de cero repetía la frase del 7.
  const antes = previousTarget ?? (level > 1 ? teachFamily.generate(seed, level - 1).target : undefined);
  return {
    level, seed, case: c, play: teachFamily.start(c), phase: "intro", attempt: 1,
    failed: false, seenFailure: false, speakHint: false, wrongPieces: [], previousTarget: antes,
  };
}

/** Lo que dice la maqueta en el momento actual, en orden. */
export function techdomoPhrases(s: TechdomoSession): readonly Say[] {
  const c = s.case;
  if (s.phase === "intro") {
    if (c.mode === "SPOT") return [pixel("u14"), ...RULE[c.target], hero("u14")];
    if (c.mode === "PREDICT") {
      const says: Say[] = [];
      if (s.level === 30) says.push(pixel("x11"));
      says.push(pixel("x12"));
      if (c.shown.length) says.push(pixel("x13"));
      says.push(hero("x00"));
      if (c.unsure) says.push(pixel("x14"));
      const seen = seenBy(c), newColour = c.features.includes("color") && c.pieces.some((p) => !seen.some((e) => e.piece.color === p.color));
      if (s.level === 27 && newColour) says.push(pixel("x15"));
      return says;
    }
    const says: Say[] = [];
    if (s.level % 10 === 0) says.push(pixel("x11"));
    if (s.level === 1 || s.level % 10 === 0 || c.target !== s.previousTarget) says.push(...RULE[c.target]);
    says.push(...(NEW_LEVEL[s.level] ?? []));
    return says;
  }
  if (s.phase === "failed") {
    if (c.mode === "TEACH") {
      const learned = s.learned ?? c.target;
      return [...(s.seenFailure ? [] : [pixel("v02")]), c.slots === 3 ? WRONG_EXAMPLES_THREE[learned] : WRONG_EXAMPLES[learned]];
    }
    if (c.mode !== "PREDICT") return [];
    const seen = seenBy(c), piece = s.wrongPieces[0];
    const expected = piece === undefined ? undefined : teachPredict(c.features, seen, c.pieces[piece]!);
    const placed = piece === undefined ? undefined : s.play.placed.find((x) => x.piece === piece)?.place;
    const alive = teachIdeasLeft(c.features, seen);
    return [
      expected === "UNSURE" ? hero("x06") : placed === "UNSURE" ? hero("x07") : hero("x05"),
      ...(alive.length === 1 ? [MIRROR[alive[0]!]] : []),
    ];
  }
  if (s.phase === "won") {
    const says: Say[] = c.mode === "SPOT" ? [hero("u15")]
      : c.mode === "PREDICT" ? [hero("x04"), c.unsure ? hero("x08") : MIRROR[teachIdeasLeft(c.features, seenBy(c))[0] ?? c.target]]
      : [c.slots === 3 ? hero("x22") : s.attempt === 1 && c.target === "shape" ? hero("t05") : SOLVED[c.target]];
    if (s.level === 10 || s.level === 20) says.push(hero("x23"));
    if (s.level === 30) says.push(hero("t10"), pixel("t09"));
    return says;
  }
  if (!s.speakHint) return [];
  // En el 7 la pista dice la regla y enciende sus bandejas: sin la regla puede haber dos respuestas.
  if (c.mode === "SPOT") return [...RULE[c.target]];
  if (s.attempt < 2) return [];
  if (c.mode === "PREDICT") return [s.attempt % 2 === 0 && c.shown.length ? hero("x03") : hero("x02")];
  if (c.slots === 3) return [s.attempt >= 3 ? hero("u17") : hero("u16")];
  return [s.attempt >= 3 ? WITH_THESE[c.target] : HINT[c.target]];
}

/** Las piezas que sirven: las que la pantalla enciende al tercer intento o al pedir pista. */
function solutionPieces(c: Extract<TeachCase, { mode: "TEACH" }>): readonly number[] {
  return teachFamily.solve(c).flatMap((a) => (a.kind === "place" ? [a.piece] : []));
}

const idle = (s: TechdomoSession) => ({ session: s, effects: [] as readonly TechdomoEffect[] });

const trayOf = (piece: TeachPiece, feature: TeachFeature): TeachPlace => (piece[feature] === 0 ? "LEFT" : "RIGHT");

/**
 * Si la máquina acierta con todas las piezas que hay, el niño oye que ha fallado y no lo ve.
 * Llega una pieza que cambia justo en lo que importa: la máquina la pondría en la otra bandeja.
 */
function revealingPiece(c: Extract<TeachCase, { mode: "TEACH" }>, learned: TeachFeature, examples: readonly number[]): TeachPiece | undefined {
  // La máquina solo clasifica las piezas que no se usaron de ejemplo.
  const rest = c.pieces.filter((_, i) => !examples.includes(i));
  if (rest.some((p) => trayOf(p, learned) !== trayOf(p, c.target))) return undefined;
  const piece = rest[0];
  // Cambia solo en lo que importa: la máquina la pondría en la otra bandeja y el fallo se ve.
  return piece ? ({ ...piece, [c.target]: piece[c.target] === 0 ? 1 : 0 } as TeachPiece) : undefined;
}

function fail(s: TechdomoSession, learned: TeachFeature | undefined, wrongPieces: readonly number[], play: TeachState) {
  const c = s.case;
  const effects: TechdomoEffect[] = wrongPieces.length ? [{ kind: "wrong", pieces: wrongPieces }] : [];
  if (c.mode === "TEACH" && learned) {
    const examples = play.placed.map((x) => x.piece);
    effects.push({
      kind: "classified",
      placements: c.pieces.map((p, i) => ({ piece: i, tray: trayOf(p, learned) })).filter((x) => !examples.includes(x.piece)),
    });
    const extra = revealingPiece(c, learned, examples);
    if (extra) effects.push({ kind: "extra", piece: extra });
  }
  if (c.mode === "PREDICT" && s.attempt >= 3) {
    const crossed = c.features.filter((f) => !teachIdeasLeft(c.features, seenBy(c)).includes(f));
    if (crossed.length) effects.push({ kind: "crossed", features: crossed });
  }
  return { session: { ...s, play, phase: "failed" as const, failed: true, learned, wrongPieces }, effects };
}

export function stepTechdomo(s: TechdomoSession, action: TechdomoAction): { session: TechdomoSession; effects: readonly TechdomoEffect[] } {
  if (s.phase === "won") return idle(s);
  if (action.kind === "begin") {
    if (s.phase !== "intro") return idle(s);
    const lit = s.case.mode === "TEACH" && s.attempt >= 3 ? solutionPieces(s.case) : [];
    return { session: { ...s, phase: "play" }, effects: lit.length ? [{ kind: "lit", pieces: lit }] : [] };
  }
  if (s.phase === "failed") {
    if (action.kind !== "retry") return idle(s);
    const attempt = s.attempt + 1;
    // Enseñar repite el mismo caso; predecir trae otro, porque el anterior ya enseñó la respuesta.
    const seed = s.case.mode === "PREDICT" ? (s.seed + attempt - 1) >>> 0 : s.seed;
    const c = s.case.mode === "PREDICT" ? teachFamily.generate(seed, s.level) : s.case;
    const session: TechdomoSession = {
      ...s, seed, case: c, play: teachFamily.start(c), phase: "play", attempt,
      seenFailure: true, speakHint: true, learned: undefined, wrongPieces: [],
    };
    // Al tercer intento de enseñar brillan unas piezas que sirven; lo demás sigue igual.
    const lit = c.mode === "TEACH" && attempt >= 3 ? solutionPieces(c) : [];
    return { session, effects: lit.length ? [{ kind: "lit", pieces: lit }] : [] };
  }
  if (s.phase !== "play") return idle(s);
  if (action.kind === "check") {
    const step = teachFamily.step(s.case, s.play, { kind: "check" });
    if (step.state.won) return { session: { ...s, play: step.state, phase: "won" }, effects: [{ kind: "completed" }] };
    // Sin piezas suficientes no hay intento: la máquina no empieza hasta que se pulsa con todo puesto.
    if (step.effects.includes("missing") || !step.effects.length) return idle(s);
    const wrong = step.effects.flatMap((e) => (e.startsWith("wrong:piece:") ? [Number(e.slice("wrong:piece:".length))] : []));
    const learned = step.effects.flatMap((e) => (e.startsWith("learned:") ? [e.slice("learned:".length) as TeachFeature] : []))[0];
    return fail(s, learned, wrong, step.state);
  }
  if (action.kind === "hint") {
    const hint = teachFamily.hint(s.case, s.play);
    const next = teachFamily.step(s.case, s.play, { kind: "hint" });
    const target = hint?.target ?? "";
    const lit = /piece:(\d+)$/.exec(target);
    // La pista enseña algo siempre: la pieza que toca, los ejemplos que ya vio o el rasgo que hay que mirar.
    const kase = s.case;
    const examples = target === "examples" && kase.mode === "PREDICT"
      ? kase.pieces.map((_, i) => i).filter((i) => kase.examples.some((e) => samePiece(e.piece, kase.pieces[i]!)))
      : [];
    const effects: TechdomoEffect[] = lit
      ? [{ kind: "lit", pieces: [Number(lit[1])] }]
      : examples.length ? [{ kind: "lit", pieces: examples }]
      : target.startsWith("feature:") || target === "examples" ? [{ kind: "rule" }] : [];
    return { session: { ...s, play: next.state, speakHint: true }, effects };
  }
  if (action.kind === "retry") return idle(s);
  const step = teachFamily.step(s.case, s.play, action);
  const effects: TechdomoEffect[] = [];
  for (const e of step.effects) {
    if (e.startsWith("returned:piece:")) effects.push({ kind: "returned", piece: Number(e.slice("returned:piece:".length)) });
    else if (e.startsWith("wrong-tray:piece:")) effects.push({ kind: "refused", piece: Number(e.slice("wrong-tray:piece:".length)) });
    else if (e.startsWith("was-right:piece:")) effects.push({ kind: "tried", piece: Number(e.slice("was-right:piece:".length)) });
  }
  if (step.state.won) return { session: { ...s, play: step.state, phase: "won" }, effects: [...effects, { kind: "completed" }] };
  // En el 7, tocar una pieza que ya estaba bien no acierta y tampoco es un intento: solo gasta el «a la primera».
  const failed = s.failed || effects.some((e) => e.kind === "tried");
  return { session: { ...s, play: step.state, failed, speakHint: false }, effects };
}
