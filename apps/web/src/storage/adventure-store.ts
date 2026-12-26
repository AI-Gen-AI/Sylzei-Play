import { JourneyEventSchema, StoryStateSchema, TrialStateSchema } from "@sylzei/content-schemas";
import type { FormTier, Hero, JourneyEvent, SlotId, StoryState, TrialState } from "@sylzei/content-schemas";

export interface AdventureSave {
  readonly story: StoryState | null;
  readonly trial: TrialState | null;
  readonly events: readonly JourneyEvent[];
  readonly grantedFormTier: FormTier;
  readonly revision: string;
}

export interface AdventureChange {
  story?: StoryState;
  trial?: TrialState;
  moments?: readonly JourneyEvent[];
}

export type AdventureCommit = { status: "SAVED" | "STALE"; save: AdventureSave };

/** Commit compares the revision and saves the checkpoint and moments together, or writes nothing. */
export interface AdventureStore {
  load(slotId: SlotId, hero: Hero): Promise<AdventureSave>;
  commit(slotId: SlotId, hero: Hero, from: string, change: AdventureChange): Promise<AdventureCommit>;
}

/** Volatile adapter for the new screens. Never a substitute for the child's persisted save. */
export function createMemoryAdventureStore(): AdventureStore {
  const saves = new Map<string, AdventureSave>();
  let revision = 0;
  const keyOf = (slotId: SlotId, hero: Hero) => `${slotId}:${hero}`;
  function current(key: string): AdventureSave {
    return saves.get(key) ?? { story: null, trial: null, events: [], grantedFormTier: 1, revision: `${key}:0` };
  }
  return {
    async load(slotId, hero) {
      return structuredClone(current(keyOf(slotId, hero)));
    },
    async commit(slotId, hero, from, change) {
      const key = keyOf(slotId, hero), before = current(key);
      if (from !== before.revision) return { status: "STALE", save: structuredClone(before) };

      // No await between comparing and swapping the snapshot. Validate the whole change before writing any of it.
      const story = change.story === undefined ? before.story : StoryStateSchema.parse(change.story);
      const trial = change.trial === undefined ? before.trial : TrialStateSchema.parse(change.trial);
      if ((story && story.hero !== hero) || (trial && trial.hero !== hero)) throw Error("Checkpoint belongs to another hero");

      const events = new Map(before.events.map(event => [event.eventId, event]));
      for (const input of change.moments ?? []) {
        const event = JourneyEventSchema.parse(input);
        if (event.slotId !== slotId || event.characterId !== `char.${hero}`) throw Error("Moment belongs to another slot or hero");
        const previous = events.get(event.eventId);
        if (previous) {
          if (JSON.stringify(previous) !== JSON.stringify(event)) throw Error("Moment ID already belongs to different data");
        } else {
          events.set(event.eventId, event);
        }
      }
      const after = { ...before, story, trial, events: [...events.values()], revision: `${key}:${++revision}` };
      saves.set(key, after);
      return { status: "SAVED", save: structuredClone(after) };
    },
  };
}
