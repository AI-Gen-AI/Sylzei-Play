import type {
  CompetencyProgressState,
  CompetencyStage,
  EvidenceRecord,
  MasteryPolicy,
} from "@sylzei/content-schemas";

const STAGE_ORDER: Record<CompetencyStage, number> = {
  NONE: 0,
  COMPREHENDED: 1,
  APPLIED: 2,
  CONSOLIDATED: 3,
};

function maxStage(a: CompetencyStage, b: CompetencyStage): CompetencyStage {
  return STAGE_ORDER[a] >= STAGE_ORDER[b] ? a : b;
}

export function advanceCompetencyProgress(
  previous: CompetencyProgressState,
  evidence: EvidenceRecord,
  policy: MasteryPolicy
): CompetencyProgressState {
  let comprehensionChecksPassed = previous.comprehensionChecksPassed;
  const distinctGroups = new Set(previous.distinctAppliedSemanticGroups);
  let retentionVerified = previous.retentionVerified;
  let transferVerified = previous.transferVerified;

  if (evidence.evidenceRole === "COMPREHENSION") {
    comprehensionChecksPassed += 1;
  } else if (evidence.evidenceRole === "INDEPENDENT_APPLICATION") {
    distinctGroups.add(evidence.semanticGroup);
  } else if (evidence.evidenceRole === "TRUE_TRANSFER") {
    transferVerified = true;
  } else if (evidence.evidenceRole === "RETENTION_CHECK") {
    retentionVerified = true;
  }

  let candidateStage: CompetencyStage = "NONE";

  const meetsComprehension =
    comprehensionChecksPassed >= policy.comprehension.minValidChecks ||
    distinctGroups.size > 0;
  if (meetsComprehension) {
    candidateStage = "COMPREHENDED";
  }

  const meetsApplication =
    comprehensionChecksPassed >= policy.comprehension.minValidChecks &&
    distinctGroups.size >= policy.application.minDistinctSemanticGroups;
  if (meetsApplication) {
    candidateStage = "APPLIED";
  }

  const meetsConsolidation =
    meetsApplication &&
    (!policy.consolidation.requireTrueTransferA0 || transferVerified) &&
    (!policy.consolidation.requireRetentionCheckA0 || retentionVerified);
  if (meetsConsolidation) {
    candidateStage = "CONSOLIDATED";
  }

  // INV-07: Monotonía estricta no punitiva
  const accreditedStage = maxStage(previous.accreditedStage, candidateStage);

  return {
    ...previous,
    exposureRecorded: true,
    comprehensionChecksPassed,
    distinctAppliedSemanticGroups: Array.from(distinctGroups),
    retentionVerified,
    transferVerified,
    accreditedStage,
  };
}
