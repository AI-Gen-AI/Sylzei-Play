import { describe, expect, it } from "vitest";
import { startStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { readPortableAdventureRows } from "../src/storage/adventure-backup.js";

const point = (scriptId: string, beatId: string) => ({ ...startStory({ ...TORRE, id: scriptId }, "max").state, beatId });

const moment = (eventId: string, characterId = "char.max") => ({
  eventId, slotId: "slot_1", characterId, kind: "DISCOVER", meritKey: "merit.test.torre",
  assistance: "A0", timestampIso: "2026-12-26T10:00:00.000Z", localDay: "2026-12-26",
});

describe("3.6.4.02 · copia estropeada", () => {
  it("aparta lo roto, lo de otra partida y lo repetido, y no se lleva nada bueno por delante", () => {
    const rows = readPortableAdventureRows("slot_1", {
      storyRuns: [{ slotId: "slot_1", hero: "max", story: point(TORRE.id, "carta") }, { slotId: "slot_2", hero: "max", story: point(TORRE.id, "otra") }, "basura"],
      trialRuns: [null, 42],
      journeyEvents: [moment("evento-1"), moment("evento-1"), moment("evento-2", "char.otro"), "roto"],
      zoneRuns: [{ slotId: "slot_1", hero: "max", scriptId: TORRE.id, story: { beatId: "carta" } }],
    });
    expect(rows.storyRuns.map(row => row.story?.beatId)).toEqual(["carta"]);
    expect(rows.zoneRuns).toEqual([]);
    expect(rows.journeyEvents.map(row => row.eventId)).toEqual(["evento-1"]);
    expect(rows.trialRuns).toEqual([]);
    expect(rows.skipped).toBeGreaterThanOrEqual(6);
  });
});

describe("3.2.5.01(c) · copia con una zona por punto", () => {
  it("conserva dos zonas del mismo héroe y no las colapsa", () => {
    const rows = readPortableAdventureRows("slot_1", {
      storyRuns: [], trialRuns: [], journeyEvents: [],
      zoneRuns: [
        { slotId: "slot_1", hero: "max", scriptId: TORRE.id, story: point(TORRE.id, "carta") },
        { slotId: "slot_1", hero: "max", scriptId: "story.ciudadela", story: point("story.ciudadela", "llegada") },
        { slotId: "slot_1", hero: "max", scriptId: "story.ciudadela", story: point("story.ciudadela", "otra") },
      ],
    });
    expect(rows.zoneRuns.map(row => row.scriptId)).toEqual([TORRE.id, "story.ciudadela"]);
    expect(rows.zoneRuns[0]?.story?.beatId).toBe("carta");
    expect(rows.skipped).toBe(1);
  });

  it("una copia anterior a la versión 4 recupera el punto bajo su propio guion", () => {
    const rows = readPortableAdventureRows("slot_1", {
      storyRuns: [{ slotId: "slot_1", hero: "max", story: point(TORRE.id, "carta") }],
      trialRuns: [], journeyEvents: [], zoneRuns: [],
    });
    expect(rows.storyRuns).toEqual([expect.objectContaining({ scriptId: TORRE.id, story: expect.objectContaining({ beatId: "carta" }) })]);
    expect(rows.zoneRuns).toEqual([]);
  });
});
