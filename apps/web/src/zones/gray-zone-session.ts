import { castLine, currentBeat, resumeStory, stepStory, type StoryEffect, type StoryInput, type StoryStep } from "@sylzei/core";
import type { Hero, Line, Speaker, StoryState } from "@sylzei/content-schemas";
import type { ZonePack } from "../../../../packages/content-schemas/src/zone.schema.js";

type Activity = Extract<StoryEffect, { type: "OPEN_ACTIVITY" }>["activity"];
type GrayLine = Readonly<{ who: Exclude<Speaker, "hero" | "buddy">; text: string; audioSrc: string | null }>;
type View = Readonly<{ hero: Hero; beatId: string; lines: readonly GrayLine[]; challenge: Readonly<{ familyId: string; caseId: string }> | null }>;
export type GrayZoneView = View & Readonly<
  { phase: "story" | "finished" }
  | { phase: "placeholder"; activity: "SONGS"; spotId: string; token: string }
  | { phase: "requires-adapter"; activity: Activity; spotId: string }
>;
export type GrayZoneAction =
  | { type: "STORY"; beatId: string; input: StoryInput }
  /** La familia del reto dice que se ha llegado. Es la única forma de pasar un CHALLENGE. */
  | { type: "SOLVED"; beatId: string }
  | { type: "CONFIRM_PLACEHOLDER"; token: string };

/**
 * Sesion de revision en memoria. No expone efectos de merito ni conoce un puerto de guardado:
 * quien la monta le pasa el punto guardado (si lo hay) y guarda lo que devuelve `state()`.
 */
export function startGrayZone(pack: ZonePack, hero: Hero, saved: StoryState | null = null) {
  const { story } = pack;
  const hasSongs = pack.challenges.some(c => c.familyId === "songs");
  const say = (effects: readonly StoryEffect[]) => effects.flatMap(e => e.type === "SAY" ? [e.line] : []);
  function present(lines: readonly Line[]): GrayLine[] {
    return lines.flatMap(line => {
      const spoken = castLine(line, hero);
      return spoken ? [{ who: spoken.who, text: spoken.text, audioSrc: pack.voices[spoken.voice] ?? null }] : [];
    });
  }
  function after(step: StoryStep, lines: readonly Line[]): GrayZoneView {
    const beat = currentBeat(story, step.state);
    return { hero, beatId: beat.id, phase: step.state.finished ? "finished" : "story",
      challenge: beat.kind === "CHALLENGE" ? { familyId: beat.familyId, caseId: beat.caseId } : null,
      lines: present(beat.kind === "TALK" && step.effects.some(e => e.type === "ENTER") ? [...lines, ...beat.lines] : lines) };
  }

  let step = resumeStory(story, saved, hero), view = after(step, say(step.effects));
  let confirmation = 0;
  let pending: { token: string; next: StoryStep; afterActivity: Line[] } | null = null;

  function dispatch(action: GrayZoneAction): GrayZoneView {
    if (action.type === "CONFIRM_PLACEHOLDER") {
      if (!pending || action.token !== pending.token) return view;
      step = pending.next;
      view = after(step, pending.afterActivity);
      pending = null;
      return view;
    }
    if (view.phase !== "story" || action.beatId !== view.beatId) return view;
    const beat = currentBeat(story, step.state);
    // AC-182: el reto lo cierra la familia. Un avanzar suelto no salta un tablero.
    if ((beat.kind === "CHALLENGE") !== (action.type === "SOLVED")) return view;
    const input: StoryInput = action.type === "SOLVED" ? { type: "NEXT" } : action.input;
    const next = stepStory(story, step.state, input);
    if (next.state === step.state && !next.effects.length) return view;

    const activityIndex = next.effects.findIndex(e => e.type === "OPEN_ACTIVITY");
    const event = next.effects[activityIndex];
    if (event?.type === "OPEN_ACTIVITY") {
      if (action.type !== "STORY" || action.input.type !== "ARRIVE") return view;
      const presented = { hero, beatId: view.beatId, spotId: action.input.spotId, challenge: null,
        lines: present(say(next.effects.slice(0, activityIndex))) };
      if (event.activity !== "SONGS" || hasSongs) {
        view = { ...presented, phase: "requires-adapter", activity: event.activity };
        return view;
      }
      const token = String(++confirmation);
      pending = { token, next, afterActivity: say(next.effects.slice(activityIndex + 1)) };
      view = { ...presented, phase: "placeholder", activity: "SONGS", token };
      return view;
    }

    step = next;
    view = after(step, say(step.effects));
    return view;
  }

  return { read: () => view, dispatch, beat: () => currentBeat(story, step.state), state: () => step.state };
}
