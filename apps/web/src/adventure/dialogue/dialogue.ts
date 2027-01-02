import { castLine } from "@sylzei/core";
import type { Hero, Line } from "@sylzei/content-schemas";

type Cast = NonNullable<ReturnType<typeof castLine>>;
export type SpokenLine = Cast & { name: string };
const names = { max:"Max", nova:"Nova", pixel:"Pixel", static:"…", nulls:"Los Nulos" } satisfies Record<Cast["who"],string>;

export function dialogueLines(lines: readonly Line[], hero: Hero): SpokenLine[] {
  return lines.flatMap(line => {
    const cast = castLine(line,hero);
    return cast ? [{ ...cast, name:names[cast.who] }] : [];
  });
}

export type DialogueState = Readonly<{ beat: string; index: number; delivery: number; done: boolean }>;
export type DialogueAction = { kind: "NEXT" | "REPEAT" | "SKIP"; shown: DialogueState };

export function initialDialogue(beat: string, lines: readonly SpokenLine[]): DialogueState {
  return {beat,index:0,delivery:0,done:lines.length===0};
}
export function readDialogue(state: DialogueState, lines: readonly SpokenLine[]): SpokenLine | null {
  return state.done ? null : lines[state.index] ?? null;
}

/** Replaying a gesture captured on a previous line cannot move a newer line. */
export function stepDialogue(state: DialogueState, lines: readonly SpokenLine[], action: DialogueAction): DialogueState {
  if (state !== action.shown || state.done) return state;
  if (action.kind === "SKIP") return {...state,done:true};
  if (action.kind === "REPEAT") return {...state,delivery:state.delivery+1};
  const index = state.index+1;
  return {...state,index,done:index>=lines.length,delivery:state.delivery+1};
}
