import { describe, expect, it } from "vitest";
import { previewSlotBackup } from "../src/screens/adults/backup-preview";

const slot = { slotId:"slot_1", emblemId:"SPIRAL", createdAtIso:"2026-12-26T12:00:00Z",
  lastActiveAtIso:"2026-12-26T12:00:00Z", activeCompanionId:"char.max", subtitlesEnabled:true, audioMuted:false, saveSchemaVersion:1 };
const v1 = { slot, narrativeProgress:[], characterProgress:[], competencyProgress:[], variantLedger:[],
  evidenceRecords:[], pendingPresentations:[] };
const v2 = { ...v1, replayCheckpoints:[] };
const v3 = { ...v2, storyRuns:[], trialRuns:[], journeyEvents:[{ bad: true }] };
// Synthetic envelope fixture; the browser cases also use real engine exports.
function copy(saveSchemaVersion: number, payload: unknown) {
  const text=JSON.stringify(payload);
  let checksum=2166136261;
  for(let i=0;i<text.length;i++) checksum=Math.imul(checksum^text.charCodeAt(i),16777619);
  return { format:"sylzei-play-slot-backup", exportedAtIso:slot.createdAtIso,
    saveSchemaVersion, payload, checksumHex:(checksum>>>0).toString(16).padStart(8,"0") };
}

describe("3.2.5.02 / AC-081, AC-130 read-only backup preview", () => {
  it("accepts older V1 and V2 backups without claiming new adventure data", () => {
    expect(previewSlotBackup(copy(1,v1))).toMatchObject({ version:1, source:"slot_1", skipped:0 });
    expect(previewSlotBackup(copy(2,v2))).toMatchObject({ version:2, source:"slot_1", skipped:0 });
  });
  it("counts an unusable V3 row but refuses a modified payload or a malformed envelope", () => {
    const original=copy(3,v3);
    expect(previewSlotBackup(original)).toMatchObject({ version:3, source:"slot_1", skipped:1 });
    expect(() => previewSlotBackup({...original,payload:{...v3,journeyEvents:[]}})).toThrow();
    expect(() => previewSlotBackup(copy(3,{...v3,journeyEvents:null}))).toThrow();
    expect(() => previewSlotBackup(copy(4,v3))).toThrow();
  });
});
