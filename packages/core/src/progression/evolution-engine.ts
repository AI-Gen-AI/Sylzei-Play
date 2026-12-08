import type {
  CharacterProgressState,
  CompetencyProgressState,
  CompetencyStage,
  EvolutionPolicy,
  EvidenceRecord,
  KnowledgeManifestation,
  PendingPresentation,
} from "@sylzei/content-schemas";

const STAGE_RANK: Record<CompetencyStage, number> = {
  NONE: 0,
  COMPREHENDED: 1,
  APPLIED: 2,
  CONSOLIDATED: 3,
};

export function evaluateCharacterEvolution(params: {
  previousCharacter: CharacterProgressState;
  allCompetenciesInSlot: Record<string, CompetencyProgressState>;
  allEvidenceRecordsInSlot: EvidenceRecord[];
  evolutionPoliciesForCharacter: EvolutionPolicy[];
  characterManifestations: KnowledgeManifestation[];
  timestampIso: string;
  triggerEventId: string;
}): {
  updatedCharacter: CharacterProgressState;
  pendingPresentation: PendingPresentation | null;
} {
  const {
    previousCharacter,
    allCompetenciesInSlot,
    allEvidenceRecordsInSlot,
    evolutionPoliciesForCharacter,
    characterManifestations,
    timestampIso,
    triggerEventId,
  } = params;

  let currentFormTier = previousCharacter.currentFormTier;
  let grantedUnderPolicyVersion = previousCharacter.grantedUnderPolicyVersion;
  const unlockedCapabilities = new Set(previousCharacter.unlockedCapabilityIds);
  const newlyUnlockedCapabilities: string[] = [];

  const applicablePolicy = evolutionPoliciesForCharacter.find(
    (p) =>
      p.characterId === previousCharacter.characterId &&
      p.fromFormTier === previousCharacter.currentFormTier
  );

  if (applicablePolicy) {
    const competenciesSatisfied = applicablePolicy.requiredCompetencies.every((req) => {
      const state = allCompetenciesInSlot[req.competencyId];
      if (!state) return false;
      const stageOk = STAGE_RANK[state.accreditedStage] >= STAGE_RANK[req.minStage];
      const transferOk = !req.requireTransferVerified || state.transferVerified;
      return stageOk && transferOk;
    });

    const directAutonomousCount = allEvidenceRecordsInSlot.filter(
      (ev) =>
        ev.protagonistCharacterId === previousCharacter.characterId &&
        ev.assistanceLevel === "A0" &&
        (ev.evidenceRole === "COMPREHENSION" ||
          ev.evidenceRole === "INDEPENDENT_APPLICATION" ||
          ev.evidenceRole === "TRUE_TRANSFER")
    ).length;

    const signatureSatisfied =
      applicablePolicy.characterBondRequirement.requiredSignatureCompetencyIds.every(
        (sigCompId) => {
          const st = allCompetenciesInSlot[sigCompId];
          return st !== undefined && STAGE_RANK[st.accreditedStage] >= STAGE_RANK.APPLIED;
        }
      );

    const bondSatisfied =
      directAutonomousCount >=
        applicablePolicy.characterBondRequirement.minDirectAutonomousEvidencesWithCharacter &&
      signatureSatisfied;

    if (competenciesSatisfied && bondSatisfied) {
      currentFormTier = applicablePolicy.toFormTier;
      grantedUnderPolicyVersion = applicablePolicy.policyVersion;
      for (const capId of applicablePolicy.grantedCapabilityIds) {
        if (!unlockedCapabilities.has(capId)) {
          unlockedCapabilities.add(capId);
          newlyUnlockedCapabilities.push(capId);
        }
      }
    }
  }

  // INV-08: Solo se iluminan manifestaciones cuya forma mínima y competencias estén acreditadas
  const unlockedManifestations = new Set(previousCharacter.unlockedManifestationIds);
  const newlyUnlockedManifestations: string[] = [];

  for (const manif of characterManifestations) {
    if (manif.characterId !== previousCharacter.characterId) continue;
    if (currentFormTier < manif.minFormTierToCarry) continue;

    const allRequiredAccredited = manif.requiredCompetencyIds.every((compId) => {
      const st = allCompetenciesInSlot[compId];
      return st !== undefined && STAGE_RANK[st.accreditedStage] >= STAGE_RANK.APPLIED;
    });

    if (allRequiredAccredited && !unlockedManifestations.has(manif.id)) {
      unlockedManifestations.add(manif.id);
      newlyUnlockedManifestations.push(manif.id);
    }
  }

  const updatedCharacter: CharacterProgressState = {
    ...previousCharacter,
    currentFormTier,
    grantedUnderPolicyVersion,
    unlockedCapabilityIds: Array.from(unlockedCapabilities),
    unlockedManifestationIds: Array.from(unlockedManifestations),
  };

  const didEvolveForm = currentFormTier > previousCharacter.currentFormTier;
  const pendingPresentation: PendingPresentation | null = didEvolveForm
    ? {
        presentationId: `pres_${previousCharacter.characterId}_${triggerEventId}`,
        slotId: previousCharacter.slotId,
        characterId: previousCharacter.characterId,
        fromFormTier: previousCharacter.currentFormTier,
        toFormTier: currentFormTier,
        newlyUnlockedCapabilityIds: newlyUnlockedCapabilities,
        newlyUnlockedManifestationIds: newlyUnlockedManifestations,
        createdAtIso: timestampIso,
        status: "PENDING",
      }
    : null;

  return { updatedCharacter, pendingPresentation };
}
