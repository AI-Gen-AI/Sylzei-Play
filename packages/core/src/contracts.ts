import type {
  ChallengeVariant,
  CharacterProgressState,
  CompetencyProgressState,
  EvolutionPolicy,
  EvidenceRecord,
  GridPiece,
  KnowledgeManifestation,
  MasteryPolicy,
  PendingPresentation,
  SlotId,
  VariantAttemptLedger,
} from "@sylzei/content-schemas";

export type PlayerMechanicResponse =
  | {
      mechanicType: "R1_AXIAL_SYMMETRY";
      placedMutablePieces: GridPiece[];
      selectedValidSealIds?: string[];
      selectedDiscordantPiece?: { sealId: string; x: number; y: number };
    }
  | {
      mechanicType: "R2_CAUSAL_DAG";
      orderedStepIds: string[];
    };

export interface RubricEvaluationResult {
  outcomeBand: "INSUFFICIENT" | "PARTIAL" | "SATISFIED";
  criteriaSatisfied: string[];
  diagnosticCodes: string[];
}

export interface EvaluationSubmissionInput {
  eventId: string;
  slotId: SlotId;
  sessionId: string;
  timestampIso: string;
  protagonistCharacterId: string;
  adventureId: string;
  variant: ChallengeVariant;
  playerResponse: PlayerMechanicResponse;
  masteryPolicy: MasteryPolicy;
  evolutionPoliciesForCharacter: EvolutionPolicy[];
  characterManifestations: KnowledgeManifestation[];
  existingLedger: VariantAttemptLedger | null;
  existingCompetencyState: CompetencyProgressState;
  allCompetenciesInSlot: Record<string, CompetencyProgressState>;
  existingCharacterState: CharacterProgressState;
  priorEvidenceRecordsInSlot: EvidenceRecord[];
  availablePoolVariants: ChallengeVariant[];
  allLedgersForPool: Record<string, VariantAttemptLedger>;
  sessionExtraChecksUsed: number;
}

export type NextVariantRecommendation =
  | { kind: "ADVANCE_NODE" }
  | {
      kind: "OFFER_FRESH_VARIANT";
      variant: ChallengeVariant;
      isDerivedIsomorphic: boolean;
    }
  | { kind: "SUGGEST_BREAK_AND_DEFER_PRACTICE" };

export interface CoreTurnResolution {
  rubricOutcome: RubricEvaluationResult & {
    autoTriggeredRevealA2: boolean;
  };
  updatedLedger: VariantAttemptLedger;
  evidenceRecord: EvidenceRecord;
  updatedCompetency: CompetencyProgressState;
  updatedCharacter: CharacterProgressState;
  pendingPresentationToEnqueue: PendingPresentation | null;
  nextVariantRecommendation: NextVariantRecommendation;
}
