import { describe, expect, it } from "vitest";
import {
  ChallengeVariantSchema, EvidenceRecordSchema, PermanentIdSchema, SaveSlotSchema,
  MasteryPolicySchema,
} from "../src/index.js";

const meta = {
  id: "var.max.contract_probe",
  challengeId: "chal.max.symmetry_core",
  competencyId: "comp.logizei.axial_reflection",
  contentVersion: "2.3.4", rubricVersion: "5.6.7",
  title: "Contract fixture", promptText: "Synthetic fixture",
  activityFamily: "F1", intendedRole: "APPLICATION",
  semanticGroup: "fixture_group",
};
const r1 = {
  mechanicType: "R1_AXIAL_SYMMETRY", subMode: "CONSTRUCT_MIRROR",
  gridWidth: 8, gridHeight: 6, axis: {kind: "VERTICAL", x: 3.5},
  lockedReferencePieces: [{x: 1, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "0"}],
  conceptualHintText: "Reflect each piece",
};
const r2 = {
  mechanicType: "R2_CAUSAL_DAG",
  nodes: [{id: "step_a", label: "Step A"}, {id: "step_b", label: "Step B"}],
  edges: [{fromPrecondition: "step_a", toStep: "step_b"}],
  requiredTargetSteps: ["step_a", "step_b"],
  conceptualHintText: "Arrange steps in order",
};
const date = "2026-12-08T12:00:00Z";
const slot = {
  slotId: "slot_1", emblemId: "SPIRAL", createdAtIso: date, lastActiveAtIso: date,
  activeCompanionId: "char.max", saveSchemaVersion: 1,
};
const evidence = {
  eventId: "synthetic_event_01", slotId: "slot_1", sessionId: "synthetic_session",
  timestampIso: date, protagonistCharacterId: "char.max", adventureId: "adv.max.symmetry",
  challengeId: meta.challengeId, variantId: meta.id, competencyId: meta.competencyId,
  semanticGroup: meta.semanticGroup, contentVersion: "2.3.4", rubricVersion: "5.6.7",
  policyVersion: "8.9.0", outcomeBand: "SATISFIED", criteriaSatisfied: [],
  assistanceLevel: "A0", evidenceRole: "INDEPENDENT_APPLICATION",
};
const mastery = {
  id: "pol.mastery.fixture", policyVersion: "8.9.0",
  comprehension: {minValidChecks: 1, allowedAssistance: ["A0", "A1"]},
  application: {minDistinctSemanticGroups: 2, allowedAssistance: ["A0"]},
  consolidation: {requireTrueTransferA0: true},
};

describe("WBS 1.1.2.02: mechanical discriminated contracts", () => {
  it.each([r1, r2])("accepts a complete fixture for $mechanicType", mechanic => {
    const parsed = ChallengeVariantSchema.parse({...meta, mechanic});
    expect(parsed.mechanic.mechanicType).toBe(mechanic.mechanicType);
  });
  it.each([4,12])("accepts the declared board dimension boundary %s", dimension => {
    expect(ChallengeVariantSchema.safeParse({...meta, mechanic: {...r1, gridWidth:dimension, gridHeight:dimension}}).success).toBe(true);
  });
  it.each([3,13,4.5])("rejects invalid board dimensions %s", dimension => {
    expect(ChallengeVariantSchema.safeParse({...meta, mechanic:{...r1, gridWidth:dimension}}).success).toBe(false);
    expect(ChallengeVariantSchema.safeParse({...meta, mechanic:{...r1, gridHeight:dimension}}).success).toBe(false);
  });
  it.each([
    {...r2, mechanicType: "R1_AXIAL_SYMMETRY"},
    {...r1, mechanicType: "R2_CAUSAL_DAG"},
    {...r1, mechanicType: "UNKNOWN_MECHANIC"},
    {...r1, axis: undefined},
    {...r2, requiredTargetSteps: undefined},
  ])("rejects an incompatible or incomplete mechanic", mechanic => {
    expect(ChallengeVariantSchema.safeParse({...meta, mechanic}).success).toBe(false);
  });
});

describe("WBS 1.1.2.03: save and version contracts", () => {
  it.each(["slot_1", "slot_2", "slot_3"])("accepts save slot %s", slotId => {
    expect(SaveSlotSchema.parse({...slot, slotId}).slotId).toBe(slotId);
  });
  it.each(["slot_0", "slot_4", "slot_01", "other"])("rejects noncanonical slot %s", slotId => {
    expect(SaveSlotSchema.safeParse({...slot, slotId}).success).toBe(false);
    expect(EvidenceRecordSchema.safeParse({...evidence, slotId}).success).toBe(false);
  });
  it("keeps all four version axes separate from stable identifiers", () => {
    expect(SaveSlotSchema.parse(slot).saveSchemaVersion).toBe(1);
    const v = ChallengeVariantSchema.parse({...meta, mechanic: r1});
    expect(v.contentVersion).toBe("2.3.4");
    expect(v.rubricVersion).toBe("5.6.7");
    expect(v.id).toBe("var.max.contract_probe");
    expect(MasteryPolicySchema.parse(mastery).policyVersion).toBe("8.9.0");
    const e = EvidenceRecordSchema.parse(evidence);
    expect([e.contentVersion,e.rubricVersion,e.policyVersion]).toEqual(["2.3.4","5.6.7","8.9.0"]);
  });
  it.each(["1", 2, undefined])("rejects unsupported save version %s", saveSchemaVersion => {
    expect(SaveSlotSchema.safeParse({...slot, saveSchemaVersion}).success).toBe(false);
  });
  it.each(["contentVersion","rubricVersion","policyVersion"] as const)("rejects an invalid %s in evidence", field => {
    expect(EvidenceRecordSchema.safeParse({...evidence, [field]: "v1"}).success).toBe(false);
  });
  it("validates the policy and variant version fields at their own boundaries", () => {
    expect(MasteryPolicySchema.safeParse({...mastery, policyVersion:"1.2"}).success).toBe(false);
    expect(ChallengeVariantSchema.safeParse({...meta, mechanic:r1,contentVersion:"1.2"}).success).toBe(false);
    expect(ChallengeVariantSchema.safeParse({...meta, mechanic:r2,rubricVersion:"v2"}).success).toBe(false);
  });
  it.each(["char.max.v1","adv.max.symmetry_v2","var.max.v3_probe"])("rejects version token in ID %s", id => {
    expect(PermanentIdSchema.safeParse(id).success).toBe(false);
  });
});
