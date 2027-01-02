import type { ChallengeVariant, EvidenceRecord, VariantAttemptLedger } from "@sylzei/content-schemas";
import type {
  CoreTurnResolution,
  EvaluationSubmissionInput,
  NextVariantRecommendation,
  RubricEvaluationResult,
} from "../contracts.js";
import { evaluateAxialSymmetryR1 } from "../evaluators/r1-axial-symmetry.js";
import { evaluateCausalDagR2 } from "../evaluators/r2-causal-dag.js";
import { computeAxialSemanticHash, deriveVerifiedIsomorphicVariant } from "../variants/isomorphic-deriver.js";
import { advanceCompetencyProgress } from "./competency-engine.js";
import {
  classifyEvidenceRole,
  createInitialVariantLedger,
  recordAssistanceOnLedger,
  startsNewRun,
} from "./eligibility.js";
import { evaluateCharacterEvolution } from "./evolution-engine.js";

function evaluateMechanic(
  variant: ChallengeVariant,
  response: EvaluationSubmissionInput["playerResponse"]
): RubricEvaluationResult {
  if (
    variant.mechanic.mechanicType === "R1_AXIAL_SYMMETRY" &&
    response.mechanicType === "R1_AXIAL_SYMMETRY"
  ) {
    return evaluateAxialSymmetryR1(variant.mechanic, response);
  }
  if (
    variant.mechanic.mechanicType === "R2_CAUSAL_DAG" &&
    response.mechanicType === "R2_CAUSAL_DAG"
  ) {
    return evaluateCausalDagR2(variant.mechanic, response.orderedStepIds);
  }
  return {
    outcomeBand: "INSUFFICIENT",
    criteriaSatisfied: [],
    diagnosticCodes: ["MECHANIC_RESPONSE_TYPE_MISMATCH"],
  };
}

export function resolveChallengeTurn(input: EvaluationSubmissionInput): CoreTurnResolution {
  const baseLedger =
    input.existingLedger ??
    createInitialVariantLedger(input.slotId, input.variant, input.sessionId);

  const isNewSession = startsNewRun(baseLedger, input.sessionId);
  const activeAssistanceBeforeSubmit = isNewSession
    ? "A0"
    : baseLedger.activeRunMaxAssistance;
  const activeFailuresBeforeSubmit = isNewSession
    ? 0
    : baseLedger.activeRunFailedSubmissions;

  const rawRubric = evaluateMechanic(input.variant, input.playerResponse);
  const satisfied = rawRubric.outcomeBand === "SATISFIED";
  const nextFailures = satisfied ? 0 : activeFailuresBeforeSubmit + 1;

  // AJ-04: Si se alcanza el umbral de rescate guiado automático, persiste A2
  const autoTriggeredRevealA2 =
    !satisfied && nextFailures >= input.masteryPolicy.autoRescueAfterFailedSubmissions;

  let workingLedger: VariantAttemptLedger = {
    ...baseLedger,
    lastAttemptSessionId: input.sessionId,
    activeRunMaxAssistance: activeAssistanceBeforeSubmit,
    activeRunFailedSubmissions: nextFailures,
    activeRunSolved: satisfied,
    totalSubmissions: baseLedger.totalSubmissions + 1,
  };

  if (autoTriggeredRevealA2) {
    workingLedger = recordAssistanceOnLedger(
      workingLedger,
      "A2",
      "AUTO_FEEDBACK_REVEAL",
      input.sessionId
    );
  }

  const effectiveAssistance = workingLedger.activeRunMaxAssistance;
  const comprehensionAllowsA1 =
    input.masteryPolicy.comprehension.allowedAssistance.includes("A1");

  let evidenceRole = classifyEvidenceRole({
    variant: input.variant,
    satisfied,
    effectiveAssistance,
    priorLedger: input.existingLedger,
    currentSessionId: input.sessionId,
    competencyState: input.existingCompetencyState,
    comprehensionAllowsA1,
  });

  // A new event ID in a replay is not a new autonomous semantic achievement.
  // Keep the existing eligibility and thresholds; repeated credited groups are
  // practice or later-session retention, also for comprehension and transfer.
  if (["COMPREHENSION","INDEPENDENT_APPLICATION","TRUE_TRANSFER"].includes(evidenceRole)) {
    const credited=input.priorEvidenceRecordsInSlot.find(ev=>
      ev.slotId===input.slotId && ev.protagonistCharacterId===input.protagonistCharacterId &&
      ev.competencyId===input.variant.competencyId && ev.semanticGroup===input.variant.semanticGroup &&
      ["COMPREHENSION","INDEPENDENT_APPLICATION","TRUE_TRANSFER"].includes(ev.evidenceRole));
    if(credited)evidenceRole=effectiveAssistance==="A0"&&credited.sessionId!==input.sessionId?"RETENTION_CHECK":"PRACTICE";
  }

  if (satisfied && effectiveAssistance === "A0" && !workingLedger.everRevealedA2) {
    workingLedger = {
      ...workingLedger,
      autonomousA0SolvedEver: true,
    };
  }

  const evidenceRecord: EvidenceRecord = {
    eventId: input.eventId,
    slotId: input.slotId,
    sessionId: input.sessionId,
    timestampIso: input.timestampIso,
    protagonistCharacterId: input.protagonistCharacterId,
    adventureId: input.adventureId,
    challengeId: input.variant.challengeId,
    variantId: input.variant.id,
    semanticGroup: input.variant.semanticGroup,
    competencyId: input.variant.competencyId,
    contentVersion: input.variant.contentVersion,
    rubricVersion: input.variant.rubricVersion,
    policyVersion: input.masteryPolicy.policyVersion,
    outcomeBand: rawRubric.outcomeBand,
    criteriaSatisfied: rawRubric.criteriaSatisfied,
    assistanceLevel: effectiveAssistance,
    evidenceRole,
  };

  const updatedCompetency = advanceCompetencyProgress(
    input.existingCompetencyState,
    evidenceRecord,
    input.masteryPolicy
  );

  const mergedCompetencies = {
    ...input.allCompetenciesInSlot,
    [updatedCompetency.competencyId]: updatedCompetency,
  };
  const mergedEvidences = [...input.priorEvidenceRecordsInSlot, evidenceRecord];

  const { updatedCharacter, pendingPresentation } = evaluateCharacterEvolution({
    previousCharacter: input.existingCharacterState,
    allCompetenciesInSlot: mergedCompetencies,
    allEvidenceRecordsInSlot: mergedEvidences,
    evolutionPoliciesForCharacter: input.evolutionPoliciesForCharacter,
    characterManifestations: input.characterManifestations,
    timestampIso: input.timestampIso,
    triggerEventId: input.eventId,
  });

  let nextVariantRecommendation: NextVariantRecommendation = { kind: "ADVANCE_NODE" };

  const needsAutonomousFollowUp =
    (satisfied && evidenceRole === "PRACTICE") || autoTriggeredRevealA2;

  if (needsAutonomousFollowUp) {
    if (input.sessionExtraChecksUsed >= input.masteryPolicy.maxExtraChecksPerSession) {
      nextVariantRecommendation = { kind: "SUGGEST_BREAK_AND_DEFER_PRACTICE" };
    } else {
      const mergedLedgers = {
        ...input.allLedgersForPool,
        [workingLedger.variantId]: workingLedger,
      };
      const usedSemanticGroups = new Set<string>([
        ...updatedCompetency.distinctAppliedSemanticGroups,
        ...Object.values(mergedLedgers)
          .filter((l) => l.everRevealedA2)
          .map((l) => l.semanticGroup),
      ]);

      const sameContext = (cand: ChallengeVariant) =>
        cand.challengeId === input.variant.challengeId &&
        cand.competencyId === input.variant.competencyId &&
        cand.intendedRole === input.variant.intendedRole &&
        cand.mechanic.mechanicType === input.variant.mechanic.mechanicType;
      // Do not reissue the same construction under a different authored ID/group.
      const constructionShape = (v: ChallengeVariant) =>
        v.mechanic.mechanicType === "R1_AXIAL_SYMMETRY" &&
        v.mechanic.subMode === "CONSTRUCT_MIRROR"
          ? computeAxialSemanticHash(v.mechanic) : null;
      const usedShapes = new Set<string>();
      for (const v of [input.variant, ...input.availablePoolVariants]) {
        if (!sameContext(v)) continue;
        if (v.id !== input.variant.id &&
            !mergedLedgers[v.id]?.everRevealedA2 &&
            !usedSemanticGroups.has(v.semanticGroup)) continue;
        const shape = constructionShape(v);
        if (shape !== null) usedShapes.add(shape);
      }
      const unrevealedStatic = input.availablePoolVariants.find((cand) => {
        if (cand.id === input.variant.id || !sameContext(cand)) return false;
        const shape = constructionShape(cand);
        if (shape !== null && usedShapes.has(shape)) return false;
        const l = mergedLedgers[cand.id];
        if (l?.everRevealedA2) return false;
        return !usedSemanticGroups.has(cand.semanticGroup);
      });

      if (unrevealedStatic) {
        nextVariantRecommendation = {
          kind: "OFFER_FRESH_VARIANT",
          variant: unrevealedStatic,
          isDerivedIsomorphic: false,
        };
      } else {
        // A derived variant must not recycle a known static or persisted identifier.
        const excludedIds = new Set([
          input.variant.id,
          ...input.availablePoolVariants.map(v => v.id),
          ...Object.keys(mergedLedgers),
        ]);
        for (const v of [input.variant, ...input.availablePoolVariants]) {
          if (sameContext(v) && v.mechanic.mechanicType === "R1_AXIAL_SYMMETRY") {
            usedSemanticGroups.add(`derived_${computeAxialSemanticHash(v.mechanic)}`);
          }
        }
        let derived: ChallengeVariant | null = null;
        for (const template of input.availablePoolVariants) {
          if (!sameContext(template) || !template.isDerivableTemplate) continue;
          derived = deriveVerifiedIsomorphicVariant(
            template, workingLedger.totalSubmissions, usedSemanticGroups, excludedIds
          );
          if (derived) break;
        }
        nextVariantRecommendation = derived
          ? {
              kind: "OFFER_FRESH_VARIANT",
              variant: derived,
              isDerivedIsomorphic: true,
            }
          : { kind: "SUGGEST_BREAK_AND_DEFER_PRACTICE" };
      }
    }
  }

  return {
    rubricOutcome: {
      ...rawRubric,
      autoTriggeredRevealA2,
    },
    updatedLedger: workingLedger,
    evidenceRecord,
    updatedCompetency,
    updatedCharacter,
    pendingPresentationToEnqueue: pendingPresentation,
    nextVariantRecommendation,
  };
}
