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
  parseCase(raw: unknown): Case;
  /** Seeds are unsigned 32-bit integers; levels are integers from 1 to 10. */
  generate(seed: number, level: number): Case;
  start(c: Case): State;
  step(c: Case, s: State, a: Action): { state: State; effects: readonly string[] };
  solve(c: Case): readonly Action[];
  hint(c: Case, s: State): ChallengeHint | null;
}

export function checkGenerationInput(seed: number, level: number): void {
  if (!Number.isInteger(seed) || seed < 0 || seed > 0xffff_ffff) throw new RangeError("seed");
  if (!Number.isInteger(level) || level < 1 || level > 10) throw new RangeError("level");
}
