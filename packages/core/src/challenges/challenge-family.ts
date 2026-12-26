/** A zone references only these IDs. Its consumer obtains the raw case independently. */
export interface ChallengeRef {
  readonly familyId: string;
  readonly caseId: string;
}

export interface ChallengeHint {
  readonly level: 1 | 2;
  readonly target: string;
}

/** Pure game rules. The caller owns rendering, input, text and persistence. */
export interface ChallengeFamily<Case, State, Action> {
  readonly id: string;
  /** How many levels exist, up to 100. Ten when missing. A ceiling, not a quota: see docs/specs/v0.7/niveles.md. */
  readonly levels?: number;
  parseCase(raw: unknown): Case;
  /** Seeds are unsigned 32-bit integers; levels are integers from 1 to `levels`. */
  generate(seed: number, level: number): Case;
  start(c: Case): State;
  step(c: Case, s: State, a: Action): { state: State; effects: readonly string[] };
  solve(c: Case): readonly Action[];
  hint(c: Case, s: State): ChallengeHint | null;
}

export function levelsOf(family: { readonly levels?: number }): number {
  const { levels = 10 } = family;
  if (!Number.isInteger(levels) || levels < 1 || levels > 100) throw new RangeError("levels");
  return levels;
}

export function checkGenerationInput(seed: number, level: number, levels = 10): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) throw new RangeError("seed");
  if (!Number.isInteger(level) || level < 1 || level > levels) throw new RangeError("level");
}
