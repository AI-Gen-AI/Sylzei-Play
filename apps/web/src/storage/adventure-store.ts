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
  /** The point belongs to one zone: `scriptId` is the story's own identifier. */
  load(slotId: SlotId, hero: Hero, scriptId: string): Promise<AdventureSave>;
  commit(slotId: SlotId, hero: Hero, scriptId: string, from: string, change: AdventureChange): Promise<AdventureCommit>;
}

/** Validate new moments against the whole snapshot and earlier items in this batch. */
export function newAdventureEvents(slotId: SlotId, hero: Hero, known: readonly JourneyEvent[], inputs: readonly JourneyEvent[]): JourneyEvent[] {
  const events = new Map(known.map(event => [event.eventId, event]));
  const added: JourneyEvent[] = [];
  for (const input of inputs) {
    const event = JourneyEventSchema.parse(input);
    if (event.slotId !== slotId || event.characterId !== `char.${hero}`) throw Error("Moment belongs to another slot or hero");
    const previous = events.get(event.eventId);
    if (previous) {
      if (JSON.stringify(JourneyEventSchema.parse(previous)) !== JSON.stringify(event)) throw Error("Moment ID already belongs to different data");
    } else {
      events.set(event.eventId, event);
      added.push(event);
    }
  }
  return added;
}

/** Volatile adapter for the new screens. Never a substitute for the child's persisted save. */
export function createMemoryAdventureStore(): AdventureStore {
  const saves = new Map<string, AdventureSave>();
  let revision = 0;
  const keyOf = (slotId: SlotId, hero: Hero, scriptId: string) => `${slotId}:${hero}:${scriptId}`;
  function current(key: string): AdventureSave {
    return saves.get(key) ?? { story: null, trial: null, events: [], grantedFormTier: 1, revision: `${key}:0` };
  }
  return {
    async load(slotId, hero, scriptId) {
      return structuredClone(current(keyOf(slotId, hero, scriptId)));
    },
    async commit(slotId, hero, scriptId, from, change) {
      const key = keyOf(slotId, hero, scriptId), before = current(key);
      if (from !== before.revision) return { status: "STALE", save: structuredClone(before) };

      // No await between comparing and swapping the snapshot. Validate the whole change before writing any of it.
      const story = change.story === undefined ? before.story : StoryStateSchema.parse(change.story);
      const trial = change.trial === undefined ? before.trial : TrialStateSchema.parse(change.trial);
      if ((story && story.hero !== hero) || (trial && trial.hero !== hero)) throw Error("Checkpoint belongs to another hero");

      const added = newAdventureEvents(slotId, hero, before.events, change.moments ?? []);
      const after = { ...before, story, trial, events: [...before.events, ...added], revision: `${key}:${++revision}` };
      saves.set(key, after);
      return { status: "SAVED", save: structuredClone(after) };
    },
  };
}
