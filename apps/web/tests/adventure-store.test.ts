import { describe, expect, it } from "vitest";
import { JourneyEventSchema } from "@sylzei/content-schemas";
import { newMoment, startStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { createMemoryAdventureStore } from "../src/storage/adventure-store.js";

const moment = (id: string, slotId: "slot_1" | "slot_2" = "slot_1") => newMoment([], JourneyEventSchema.parse({
  eventId: id, slotId, characterId: "char.max", kind: "DISCOVER", meritKey: "merit.test.torre",
  assistance: "A0", timestampIso: "2026-12-26T10:00:00.000Z", localDay: "2026-12-26",
}));

const checkpoint = () => startStory(TORRE, "max").state;

describe("3.2.5.01(a): AdventureStore in memory", () => {
  it("saves the story checkpoint and awarded moment together and loads it from a new read", async () => {
    const store = createMemoryAdventureStore(), story = checkpoint(), reward = moment("test.initial");
    const first = await store.load("slot_1", "max", TORRE.id);
    expect(first).toMatchObject({ story: null, trial: null, events: [], grantedFormTier: 1 });
    const result = await store.commit("slot_1", "max", TORRE.id, first.revision, { story, moments: [reward] });
    expect(result.status).toBe("SAVED");
    expect(result.save.revision).not.toBe(first.revision);
    expect(await store.load("slot_1", "max", TORRE.id)).toEqual(result.save);
    expect(result.save).toMatchObject({ story, events: [reward] });
  });

  it("applies only the first of two commits on the same revision and returns the saved state to the other", async () => {
    const store = createMemoryAdventureStore();
    const { revision } = await store.load("slot_1", "max", TORRE.id);
    const [winner, stale] = await Promise.all([
      store.commit("slot_1", "max", TORRE.id, revision, { story: checkpoint(), moments: [moment("test.first")] }),
      store.commit("slot_1", "max", TORRE.id, revision, { story: { ...checkpoint(), finished: true }, moments: [moment("test.second")] }),
    ]);
    expect(winner.status).toBe("SAVED");
    expect(stale).toEqual({ status: "STALE", save: winner.save });
    expect(stale.save.events.map(event => event.eventId)).toEqual(["test.first"]);
    expect(stale.save.story?.finished).toBe(false);
  });

  it("rejects a moment for another slot without moving the story or storing any moment", async () => {
    const store = createMemoryAdventureStore(), first = await store.load("slot_1", "max", TORRE.id);
    await expect(store.commit("slot_1", "max", TORRE.id, first.revision, { story: checkpoint(), moments: [moment("test.first"), moment("test.wrong", "slot_2")] })).rejects.toThrow(/slot or hero/i);
    expect(await store.load("slot_1", "max", TORRE.id)).toEqual(first);
  });

  it("deduplicates an identical retry, isolates slots and heroes, and never exposes mutable state", async () => {
    const store = createMemoryAdventureStore(), story = checkpoint(), reward = moment("test.retry");
    const snapshots = await Promise.all([store.load("slot_1", "max", TORRE.id), store.load("slot_1", "nova", TORRE.id), store.load("slot_2", "max", TORRE.id)]);
    expect(new Set(snapshots.map(save => save.revision)).size).toBe(3);
    const first = await store.commit("slot_1", "max", TORRE.id, snapshots[0]!.revision, { story, moments: [reward] });
    const again = await store.commit("slot_1", "max", TORRE.id, first.save.revision, { moments: [reward] });
    story.finished = true;
    if (again.save.story) again.save.story.finished = true;
    expect(await store.load("slot_1", "max", TORRE.id)).toMatchObject({ story: { finished: false }, events: [reward] });
    expect(await store.load("slot_1", "nova", TORRE.id)).toEqual(snapshots[1]);
    expect(await store.load("slot_2", "max", TORRE.id)).toEqual(snapshots[2]);
  });
});
