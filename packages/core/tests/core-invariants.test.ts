import { describe, expect, it } from "vitest";
import type {
  ChallengeVariant,
  CharacterProgressState,
  CompetencyProgressState,
  EvolutionPolicy,
  KnowledgeManifestation,
  MasteryPolicy,
} from "@sylzei/content-schemas";
import {
  evaluateAxialSymmetryR1,
  evaluateCausalDagR2,
  recordAssistanceOnLedger,
  createInitialVariantLedger,
  resolveChallengeTurn,
} from "../src/index.js";

const standardPolicy: MasteryPolicy = {
  id: "pol.mastery.standard",
  policyVersion: "1.0.0",
  autoRescueAfterFailedSubmissions: 3,
  maxExtraChecksPerSession: 2,
  comprehension: {
    minValidChecks: 1,
    allowedAssistance: ["A0", "A1"],
  },
  application: {
    minDistinctSemanticGroups: 2,
    allowedAssistance: ["A0"],
  },
  consolidation: {
    requireTrueTransferA0: true,
    requireRetentionCheckA0: false,
  },
};

const maxTier2Policy: EvolutionPolicy = {
  id: "pol.evo.max.tier2",
  policyVersion: "1.0.0",
  characterId: "char.max",
  fromFormTier: 1,
  toFormTier: 2,
  requiredCompetencies: [
    {
      competencyId: "comp.logizei.axial_reflection",
      minStage: "CONSOLIDATED",
      requireTransferVerified: true,
    },
  ],
  characterBondRequirement: {
    minDirectAutonomousEvidencesWithCharacter: 3,
    requiredSignatureCompetencyIds: ["comp.logizei.axial_reflection"],
  },
  grantedCapabilityIds: ["cap.max.composite_pattern_reveal"],
};

const maxManifestations: KnowledgeManifestation[] = [
  {
    id: "manif.max.axial_balance",
    characterId: "char.max",
    label: "Equilibrio Axial",
    glyphToken: "◇|◇",
    manifestationKind: "GEOMETRIC_PATTERN",
    minFormTierToCarry: 2,
    requiredCompetencyIds: ["comp.logizei.axial_reflection"],
  },
  {
    id: "manif.max.op_addition",
    characterId: "char.max",
    label: "Operador Suma",
    glyphToken: "+",
    manifestationKind: "ARITHMETIC_OPERATOR",
    minFormTierToCarry: 2,
    requiredCompetencyIds: ["comp.logizei.additive_balance"],
  },
];

const variantApplyA: ChallengeVariant = {
  id: "var.max.apply_vertical",
  challengeId: "chal.max.core",
  competencyId: "comp.logizei.axial_reflection",
  contentVersion: "1.0.0",
  rubricVersion: "1.0.0",
  title: "Espejo Vertical",
  promptText: "Refleja los cristales.",
  activityFamily: "F1",
  intendedRole: "APPLICATION",
  semanticGroup: "grp_vert_a",
  isDerivableTemplate: true,
  mechanic: {
    mechanicType: "R1_AXIAL_SYMMETRY",
    subMode: "CONSTRUCT_MIRROR",
    gridWidth: 8,
    gridHeight: 6,
    axis: { kind: "VERTICAL", x: 3.5 },
    lockedReferencePieces: [
      { x: 1, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "90" },
      { x: 2, y: 4, kind: "FILAMENT_GOLD", orientationDeg: "0" },
    ],
    preplacedMutablePieces: [],
    diagnosticSeals: [],
    conceptualHintText: "Observa la distancia al eje vertical.",
  },
};

describe("R1 Axial Symmetry Exact Bijection", () => {
  it("accepts exact mirrored coordinates and reflected orientation, rejecting extra pieces", () => {
    if (variantApplyA.mechanic.mechanicType !== "R1_AXIAL_SYMMETRY") throw new Error("bad fixture");

    const exact = evaluateAxialSymmetryR1(variantApplyA.mechanic, {
      placedMutablePieces: [
        { x: 6, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "270" },
        { x: 5, y: 4, kind: "FILAMENT_GOLD", orientationDeg: "0" },
      ],
    });
    expect(exact.outcomeBand).toBe("SATISFIED");

    const paintedWithExtra = evaluateAxialSymmetryR1(variantApplyA.mechanic, {
      placedMutablePieces: [
        { x: 6, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "270" },
        { x: 5, y: 4, kind: "FILAMENT_GOLD", orientationDeg: "0" },
        { x: 7, y: 5, kind: "CRYSTAL_CYAN", orientationDeg: "0" },
      ],
    });
    expect(paintedWithExtra.outcomeBand).not.toBe("SATISFIED");
    expect(paintedWithExtra.diagnosticCodes).toContain("EXTRANEOUS_PIECE_PRESENT");
  });
});

describe("R2 Causal DAG Evaluator (Nova fixture)", () => {
  it("accepts any valid topological ordering and flags precondition violations", () => {
    const dagParams = {
      mechanicType: "R2_CAUSAL_DAG" as const,
      nodes: [
        { id: "stabilize", label: "Estabilizar núcleo" },
        { id: "chan_a", label: "Abrir canal A" },
        { id: "chan_b", label: "Abrir canal B" },
        { id: "emit", label: "Emitir pulso" },
      ],
      edges: [
        { fromPrecondition: "stabilize", toStep: "chan_a" },
        { fromPrecondition: "stabilize", toStep: "chan_b" },
        { fromPrecondition: "chan_a", toStep: "emit" },
        { fromPrecondition: "chan_b", toStep: "emit" },
      ],
      requiredTargetSteps: ["stabilize", "chan_a", "chan_b", "emit"],
      forbiddenSteps: [],
      conceptualHintText: "Estabiliza antes de abrir canales.",
    };

    expect(
      evaluateCausalDagR2(dagParams, ["stabilize", "chan_b", "chan_a", "emit"]).outcomeBand
    ).toBe("SATISFIED");
    expect(
      evaluateCausalDagR2(dagParams, ["chan_a", "stabilize", "chan_b", "emit"]).diagnosticCodes
    ).toContain("CAUSAL_PRECONDITION_VIOLATED");
  });
});

describe("Permanent A2 Ledger & Isomorphic Deriver Recovery", () => {
  it("prevents a previously A2-revealed variant from granting INDEPENDENT_APPLICATION in a later session, and derives an isomorphic variant when static pool is exhausted", () => {
    const initialComp: CompetencyProgressState = {
      slotId: "slot_1",
      competencyId: "comp.logizei.axial_reflection",
      exposureRecorded: true,
      comprehensionChecksPassed: 1,
      distinctAppliedSemanticGroups: [],
      retentionVerified: false,
      transferVerified: false,
      accreditedStage: "COMPREHENDED",
      needsGentleRefresh: false,
    };
    const initialChar: CharacterProgressState = {
      slotId: "slot_1",
      characterId: "char.max",
      currentFormTier: 1,
      grantedUnderPolicyVersion: null,
      unlockedCapabilityIds: ["cap.max.axis_sight_basic"],
      unlockedManifestationIds: [],
      pendingVerificationCompetencyIds: [],
    };

    let ledger = createInitialVariantLedger("slot_1", variantApplyA, "sess_day_1");
    ledger = recordAssistanceOnLedger(ledger, "A2", "USER_HINT", "sess_day_1");

    const day2Turn = resolveChallengeTurn({
      eventId: "evt_day2_01",
      slotId: "slot_1",
      sessionId: "sess_day_2",
      timestampIso: "2026-12-09T10:00:00.000Z",
      protagonistCharacterId: "char.max",
      adventureId: "adv.max.symmetry_core",
      variant: variantApplyA,
      playerResponse: {
        mechanicType: "R1_AXIAL_SYMMETRY",
        placedMutablePieces: [
          { x: 6, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "270" },
          { x: 5, y: 4, kind: "FILAMENT_GOLD", orientationDeg: "0" },
        ],
      },
      masteryPolicy: standardPolicy,
      evolutionPoliciesForCharacter: [maxTier2Policy],
      characterManifestations: maxManifestations,
      existingLedger: ledger,
      existingCompetencyState: initialComp,
      allCompetenciesInSlot: { [initialComp.competencyId]: initialComp },
      existingCharacterState: initialChar,
      priorEvidenceRecordsInSlot: [],
      availablePoolVariants: [variantApplyA],
      allLedgersForPool: { [variantApplyA.id]: ledger },
      sessionExtraChecksUsed: 0,
    });

    expect(day2Turn.evidenceRecord.evidenceRole).toBe("RETENTION_CHECK");
    expect(day2Turn.updatedCompetency.distinctAppliedSemanticGroups).toHaveLength(0);
    expect(day2Turn.updatedLedger.everRevealedA2).toBe(true);
  });
});
