import type { TeachPiece, TeachPlace } from "@sylzei/content-schemas";

import type { HeroSay, PixelSay, Say } from "../../content/techdomo/frases.js";

/**
 * El ejemplo del nivel 1, tal como lo cuenta la maqueta: el niño enseña, la máquina le copia,
 * se equivoca con una pieza y el niño la pone en su sitio. Frases aprobadas; ninguna nueva.
 */
export type TutorialPhase = "sort" | "copy" | "explain" | "fix" | "close" | "done";
export type TutorialAction =
  | { readonly kind: "place"; readonly piece: number; readonly place: TeachPlace }
  | { readonly kind: "remove"; readonly piece: number }
  | { readonly kind: "next" };

export interface TutorialSession {
  readonly phase: TutorialPhase;
  /** Lo que el niño ha puesto en las bandejas al enseñar. */
  readonly placed: readonly { readonly piece: number; readonly place: TeachPlace }[];
  /** Lo que la máquina ha colocado ya, en orden. */
  readonly machine: readonly { readonly piece: number; readonly tray: TeachPlace }[];
  readonly seenFailure: boolean;
}

const pixel = (say: PixelSay): Say => ({ who: "pixel", say });
const hero = (say: HeroSay): Say => ({ who: "hero", say });

const piece = (shape: 0 | 1, color: 0 | 1): TeachPiece => ({ shape, color, hole: 0, size: 0, mark: 0 });
/** Las cuatro piezas que el niño ordena: redonda azul y cuadrada naranja, dos de cada. */
export const TUTORIAL_PIECES: readonly TeachPiece[] = [piece(0, 0), piece(1, 1), piece(0, 0), piece(1, 1)];
/** Las cuatro que la máquina clasifica después, con lo que hace con cada una. */
export const TUTORIAL_COPY: readonly { readonly piece: TeachPiece; readonly tray: TeachPlace; readonly right: boolean }[] = [
  { piece: piece(0, 0), tray: "LEFT", right: true },
  { piece: piece(1, 1), tray: "RIGHT", right: true },
  { piece: piece(1, 0), tray: "RIGHT", right: false },
  { piece: piece(0, 1), tray: "LEFT", right: true },
];
/** La pieza que la máquina pone mal y que el niño tiene que devolver a su bandeja. */
export const TUTORIAL_WRONG = 2;

export const startTutorial = (): TutorialSession => ({ phase: "sort", placed: [], machine: [], seenFailure: false });

export function tutorialPhrases(s: TutorialSession): readonly Say[] {
  if (s.phase === "sort") return [pixel("v00"), pixel("u00"), pixel("u01"), pixel("u02")];
  if (s.phase === "copy") return [pixel("t12")];
  if (s.phase === "explain") return [hero("v00"), pixel("v01"), pixel("t03")];
  if (s.phase === "fix") return [];
  if (s.phase === "close") return [pixel("t04")];
  return [];
}

export function stepTutorial(s: TutorialSession, action: TutorialAction): { session: TutorialSession; effects: readonly string[] } {
  if (s.phase === "done") return { session: s, effects: [] };
  if (s.phase === "sort") {
    if (action.kind === "place") {
      const placed = [...s.placed.filter((x) => x.piece !== action.piece), { piece: action.piece, place: action.place }];
      const effects = placed.length === 1 ? ["say:t00"] : placed.length === 2 ? ["say:t01"] : [];
      if (placed.length < TUTORIAL_PIECES.length) return { session: { ...s, placed }, effects };
      return { session: { ...s, placed, phase: "copy", machine: [] }, effects };
    }
    if (action.kind === "remove") return { session: { ...s, placed: s.placed.filter((x) => x.piece !== action.piece) }, effects: [] };
    return { session: s, effects: [] };
  }
  if (s.phase === "copy") {
    if (action.kind !== "next") return { session: s, effects: [] };
    const at = s.machine.length;
    const machine = [...s.machine, { piece: at, tray: TUTORIAL_COPY[at]!.tray }];
    const next: TutorialSession = { ...s, machine };
    if (machine.length < 3) return { session: next, effects: [] };
    return { session: { ...next, phase: "explain", seenFailure: true }, effects: ["say:u00"] };
  }
  if (s.phase === "explain") return action.kind === "next" ? { session: { ...s, phase: "fix" }, effects: [] } : { session: s, effects: [] };
  if (s.phase === "fix") {
    if (action.kind !== "place" || action.piece !== TUTORIAL_WRONG || action.place !== "RIGHT") return { session: s, effects: [] };
    return { session: { ...s, phase: "close", machine: [...s.machine, { piece: 3, tray: TUTORIAL_COPY[3]!.tray }] }, effects: ["say:v08"] };
  }
  return action.kind === "next" ? { session: { ...s, phase: "done" }, effects: [] } : { session: s, effects: [] };
}
