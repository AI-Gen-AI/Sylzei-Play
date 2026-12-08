import type { ChallengeVariant, EvidenceRecord } from "@sylzei/content-schemas";
import type {
  CoreTurnResolution,
  EvaluationSubmissionInput,
  NextVariantRecommendation,
  RubricEvaluationResult,
} from "../contracts.js";
import { evaluateAxialSymmetryR1 } from "../evaluators/r1-axial-symmetry.js";
import { evaluateCausalDagR2 } from "../evaluators/r2-causal-dag.js";
import { deriveVerifiedIsomorphicVariant } from "../variants/isomorphic-deriver.js";
import { advanceCompetencyProgress } from "./competency-engine.js";
import {
  classifyEvidenceRole,
  createInitialVariantLedger,
  recordAssistanceOnLedger,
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

  const isNewSession = baseLedger.lastAttemptSessionId !== input.sessionId;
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

  let workingLedger = {
    ...baseLedger,
    lastAttemptSessionId: input.sessionId,
    activeRunMaxAssistance: activeAssistanceBeforeSubmit,
    activeRunFailedSubmissions: nextFailures,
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

  const evidenceRole = classifyEvidenceRole({
    variant: input.variant,
    satisfied,
    effectiveAssistance,
    priorLedger: input.existingLedger,
    currentSessionId: input.sessionId,
    competencyState: input.existingCompetencyState,
    comprehensionAllowsA1,
  });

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

      const unrevealedStatic = input.availablePoolVariants.find((cand) => {
        if (cand.id === input.variant.id) return false;
        if (cand.intendedRole !== input.variant.intendedRole) return false;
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
        const template =
          input.availablePoolVariants.find(
            (v) => v.isDerivableTemplate && v.intendedRole === input.variant.intendedRole
          ) ?? input.variant;
        const derived = deriveVerifiedIsomorphicVariant(
          template,
          workingLedger.totalSubmissions,
          usedSemanticGroups
        );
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
