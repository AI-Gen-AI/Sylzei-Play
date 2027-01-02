import { useCallback, useEffect, useRef, useState } from "react";
import type { Hero, JourneyEvent, SlotId, StoryScript, StoryState } from "@sylzei/content-schemas";
import type { AdventureStore } from "./adventure-store.js";
import { createStoryRun, type SavedRun } from "./story-run.js";

export type StoryRunState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | { readonly status: "ready"; readonly story: StoryState; readonly events: readonly JourneyEvent[]; readonly resumed: boolean };

/** Loads one hero's run of one zone and saves it again on demand. A read that fails can be retried. */
export function useStoryRun(store: AdventureStore, slotId: SlotId, hero: Hero, script: StoryScript) {
  const run = useRef<ReturnType<typeof createStoryRun> | null>(null);
  const [state, setState] = useState<StoryRunState>({ status: "loading" });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let live = true;
    const opened = createStoryRun(store, slotId, hero, script);
    run.current = opened;
    setState({ status: "loading" });
    void opened.open().then(next => {
      if (live) setState({ status: "ready", story: next.story, events: next.events, resumed: next.resumed });
    }, () => { if (live) setState({ status: "error" }); });
    return () => { live = false; run.current = null; };
  }, [store, slotId, hero, script, attempt]);
  const reload = useCallback(() => retry(count => count + 1), []);
  const save = useCallback((story: StoryState, moments: readonly JourneyEvent[] = []): Promise<SavedRun | null> => {
    const opened = run.current;
    return opened ? opened.save(story, moments) : Promise.resolve(null);
  }, []);
  return { ...state, save, reload };
}
