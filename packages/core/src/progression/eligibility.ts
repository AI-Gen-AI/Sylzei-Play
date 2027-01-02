import type {
  AssistanceLevel,
  ChallengeVariant,
  CompetencyProgressState,
  EvidenceRoleRecorded,
  VariantAttemptLedger,
} from "@sylzei/content-schemas";

export function maxAssistance(a: AssistanceLevel, b: AssistanceLevel): AssistanceLevel {
  const rank: Record<AssistanceLevel, number> = { A0: 0, A1: 1, A2: 2 };
  return rank[a] >= rank[b] ? a : b;
}

export function createInitialVariantLedger(
  slotId: VariantAttemptLedger["slotId"],
  variant: ChallengeVariant,
  sessionId: string
): VariantAttemptLedger {
  return {
    slotId,
    variantId: variant.id,
    semanticGroup: variant.semanticGroup,
    everRevealedA2: false,
    firstRevealSource: "NONE",
    activeRunMaxAssistance: "A0",
    activeRunFailedSubmissions: 0,
    autonomousA0SolvedEver: false,
    lastAttemptSessionId: sessionId,
    totalSubmissions: 0,
  };
}

/**
 * Una sesión nueva empieza de cero solo si el intento anterior terminó: resuelto, o con la
 * solución a la vista (eso ya lo recuerda para siempre `everRevealedA2`). Salir y volver a
 * entrar a medias conserva las pistas y los fallos.
 */
export function startsNewRun(ledger: VariantAttemptLedger, sessionId: string): boolean {
  return ledger.lastAttemptSessionId !== sessionId &&
    (ledger.activeRunSolved !== false || ledger.activeRunMaxAssistance === "A2");
}

export function recordAssistanceOnLedger(
  ledger: VariantAttemptLedger,
  level: AssistanceLevel,
  source: "USER_HINT" | "AUTO_FEEDBACK_REVEAL",
  sessionId: string
): VariantAttemptLedger {
  const isNewSession = startsNewRun(ledger, sessionId);
  const baseActive = isNewSession ? "A0" : ledger.activeRunMaxAssistance;
  const nextActive = maxAssistance(baseActive, level);
  const becomesA2 = level === "A2";

  return {
    ...ledger,
    lastAttemptSessionId: sessionId,
    activeRunMaxAssistance: nextActive,
    activeRunSolved: false,
    activeRunFailedSubmissions: isNewSession ? 0 : ledger.activeRunFailedSubmissions,
    everRevealedA2: ledger.everRevealedA2 || becomesA2,
    firstRevealSource:
      !ledger.everRevealedA2 && becomesA2 ? source : ledger.firstRevealSource,
  };
}

export function classifyEvidenceRole(params: {
  variant: ChallengeVariant;
  satisfied: boolean;
  effectiveAssistance: AssistanceLevel;
  priorLedger: VariantAttemptLedger | null;
  currentSessionId: string;
  competencyState: CompetencyProgressState;
  comprehensionAllowsA1: boolean;
}): EvidenceRoleRecorded {
  const {
    variant,
    satisfied,
    effectiveAssistance,
    priorLedger,
    currentSessionId,
    competencyState,
    comprehensionAllowsA1,
  } = params;

  if (!satisfied) {
    return "PRACTICE";
  }

  if (effectiveAssistance === "A2") {
    return "PRACTICE";
  }

  // INV-05 & Corrección 2: Si alguna vez tuvo revelación A2 en la historia del slot,
  // jamás puede acreditar aplicación independiente ni transferencia real.
  if (priorLedger?.everRevealedA2) {
    const solvedCleanInLaterSession =
      effectiveAssistance === "A0" && priorLedger.lastAttemptSessionId !== currentSessionId;
    return solvedCleanInLaterSession ? "RETENTION_CHECK" : "PRACTICE";
  }

  if (variant.intendedRole === "COMPREHENSION") {
    const allowed =
      effectiveAssistance === "A0" ||
      (effectiveAssistance === "A1" && comprehensionAllowsA1);
    return allowed ? "COMPREHENSION" : "PRACTICE";
  }

  // Aplicación y Transferencia real exigen A0 estricto (Corrección 4)
  if (effectiveAssistance !== "A0") {
    return "PRACTICE";
  }

  if (variant.intendedRole === "TRUE_TRANSFER") {
    // A construction or diagnostic exercise is not a real R1 transfer.
    if (variant.mechanic.mechanicType === "R1_AXIAL_SYMMETRY" &&
        variant.mechanic.subMode !== "RESONATOR_EQUILIBRIUM") {
      return "PRACTICE";
    }
    return "TRUE_TRANSFER";
  }

  if (variant.intendedRole === "RETENTION") {
    return "RETENTION_CHECK";
  }

  // INV-06: Si este grupo semántico ya fue acreditado antes en aplicación, cuenta como retención/práctica
  if (competencyState.distinctAppliedSemanticGroups.includes(variant.semanticGroup)) {
    return priorLedger && priorLedger.lastAttemptSessionId !== currentSessionId
      ? "RETENTION_CHECK"
      : "PRACTICE";
  }

  return "INDEPENDENT_APPLICATION";
}
