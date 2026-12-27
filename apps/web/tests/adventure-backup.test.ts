import { describe, expect, it } from "vitest";
import { startStory } from "@sylzei/core";
import { TORRE } from "../src/content/torre/guion.js";
import { readPortableAdventureRows } from "../src/storage/adventure-backup.js";

const point = (scriptId: string, beatId: string) => ({ ...startStory({ ...TORRE, id: scriptId }, "max").state, beatId });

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
