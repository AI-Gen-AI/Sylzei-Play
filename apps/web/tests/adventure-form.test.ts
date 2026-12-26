import { describe, expect, it } from "vitest";
import { JourneyEventSchema, type JourneyEvent } from "@sylzei/content-schemas";
import { JOURNEY_POLICY, journeyStatus } from "@sylzei/core";
import { formForAdventure } from "../src/storage/adventure-form.js";
import type { AdventureSave } from "../src/storage/adventure-store.js";

function fixture(id: string, kind: JourneyEvent["kind"], extra: Partial<JourneyEvent> = {}): JourneyEvent {
  return JourneyEventSchema.parse({ eventId: `form.${id}`, slotId:"slot_1", characterId:"char.max", kind,
    meritKey:`merit.form.${id}`, assistance:"A0", timestampIso:"2026-12-26T12:00:00.000Z", localDay:"2026-12-26",...extra });
}
const blank: AdventureSave={story:null,trial:null,events:[],grantedFormTier:1,revision:"test"};

describe("2.3.1.03: one source for the form used by game screens",()=>{
  it("TC-082: one autonomous puzzle has credit but does not grant a new form",()=>{
    const events = [fixture("only", "BUILD")];
    const result = formForAdventure("slot_1","max",{...blank,events});
    expect(result).toEqual(journeyStatus({events,slotId:"slot_1",characterId:"char.max",policy:JOURNEY_POLICY,grantedFormTier:1}));
    expect(result.formTier).toBe(1);
    expect(result.sparks.zei).toBeGreaterThan(0);
  });
  it("TC-083: preserves historically granted forms even with no credited events and ignores a foreign slot",()=>{
    const events = [fixture("foreign","BUILD",{slotId:"slot_2"}),fixture("nova","BUILD",{characterId:"char.nova"})];
    expect(formForAdventure("slot_1","max",{...blank,grantedFormTier:2,events})).toMatchObject({formTier:2,sparks:{syl:0,zei:0,syn:0}});
    expect(formForAdventure("slot_1","nova",blank).formTier).toBe(1);
  });
  it("requires the Great Trial's earned moment rather than merely a full meter",()=>{
    const events = [...Array.from({length:6},(_,i)=>fixture(`build${i}`,"BUILD")),
      ...Array.from({length:5},(_,i)=>fixture(`recognize${i}`,"RECOGNIZE")),fixture("discover","DISCOVER")];
    expect(formForAdventure("slot_1","max",{...blank,events})).toMatchObject({formTier:1,next:{trialOpen:true}});
    const trial=fixture("trial","GREAT_TRIAL",{toFormTier:2});
    expect(formForAdventure("slot_1","max",{...blank,events:[...events,trial]}).formTier).toBe(2);
  });
});
