import type {ChallengeVariant,CharacterProgressState,CompetencyProgressState,MasteryPolicy,EvolutionPolicy,KnowledgeManifestation,AssistanceLevel} from "@sylzei/content-schemas";
import {createInitialVariantLedger,recordAssistanceOnLedger} from "../src/index.js";
import type {EvaluationSubmissionInput} from "../src/index.js";
export const COMP="comp.logizei.axial_reflection";
export const competency:CompetencyProgressState={slotId:"slot_1",competencyId:COMP,exposureRecorded:false,comprehensionChecksPassed:0,distinctAppliedSemanticGroups:[],retentionVerified:false,transferVerified:false,accreditedStage:"NONE",needsGentleRefresh:false};
export const character:CharacterProgressState={slotId:"slot_1",characterId:"char.max",currentFormTier:1,grantedUnderPolicyVersion:null,unlockedCapabilityIds:["cap.max.axis_sight_basic"],unlockedManifestationIds:[],pendingVerificationCompetencyIds:[]};
// Test policy only; production numerical thresholds remain a product decision.
export const policy:MasteryPolicy={id:"pol.mastery.fixture",policyVersion:"1.0.0",autoRescueAfterFailedSubmissions:3,maxExtraChecksPerSession:2,comprehension:{minValidChecks:1,allowedAssistance:["A0","A1"]},application:{minDistinctSemanticGroups:2,allowedAssistance:["A0"]},consolidation:{requireTrueTransferA0:true,requireRetentionCheckA0:false}};
export const evolution:EvolutionPolicy={id:"pol.evo.max.fixture",policyVersion:"1.0.0",characterId:"char.max",fromFormTier:1,toFormTier:2,requiredCompetencies:[{competencyId:COMP,minStage:"CONSOLIDATED",requireTransferVerified:true}],characterBondRequirement:{minDirectAutonomousEvidencesWithCharacter:3,requiredSignatureCompetencyIds:[COMP]},grantedCapabilityIds:["cap.max.composite_pattern_reveal"]};
export const manifestations:KnowledgeManifestation[]=[
 {id:"manif.max.axial_balance",characterId:"char.max",label:"Axial balance",glyphToken:"mirror",manifestationKind:"GEOMETRIC_PATTERN",minFormTierToCarry:2,requiredCompetencyIds:[COMP]},
 ...["addition","subtraction","multiplication","division"].map((op,i):KnowledgeManifestation=>({id:"manif.max."+op,characterId:"char.max",label:op,glyphToken:["+","−","×","÷"][i]!,manifestationKind:"ARITHMETIC_OPERATOR",minFormTierToCarry:2,requiredCompetencyIds:["comp.logizei."+op]}))
];
function variant(id:string,role:ChallengeVariant["intendedRole"],group:string):ChallengeVariant {
 return {id:"var.max."+id,challengeId:"chal.max.core",competencyId:COMP,contentVersion:"1.0.0",rubricVersion:"1.0.0",title:"Synthetic fixture",promptText:"Reflect pieces",activityFamily:role==="COMPREHENSION"?"F2":"F1",intendedRole:role,semanticGroup:group,isDerivableTemplate:false,
 mechanic:{mechanicType:"R1_AXIAL_SYMMETRY",subMode:role==="TRUE_TRANSFER"?"RESONATOR_EQUILIBRIUM":role==="COMPREHENSION"?"DIAGNOSTIC_MULTI_SEAL":"CONSTRUCT_MIRROR",gridWidth:8,gridHeight:6,axis:{kind:"VERTICAL",x:3.5},lockedReferencePieces:role==="COMPREHENSION"?[]:[{x:1,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"90"}],preplacedMutablePieces:role==="TRUE_TRANSFER"?[{x:7,y:5,kind:"CORRUPTED_SHARD",orientationDeg:"0"}]:[],diagnosticSeals:role==="COMPREHENSION"?[{sealId:"exact",label:"Exact",isSymmetricValid:true,defectReason:"NONE"},{sealId:"distance",label:"Distance",isSymmetricValid:false,defectReason:"DISTANCE_ERROR"},{sealId:"shifted",label:"Shifted",isSymmetricValid:false,defectReason:"TRANSLATED_NOT_MIRRORED"}]:[],conceptualHintText:"Compare reflected locations"}};
}
export const recognize=variant("recognize","COMPREHENSION","recognition_group");
export const applyA=variant("apply_a","APPLICATION","vertical_group");
export const applyA2=variant("apply_other","APPLICATION","vertical_group");
export const applyB=variant("apply_b","APPLICATION","horizontal_group");
if(applyB.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("bad fixture");
applyB.mechanic={...applyB.mechanic,axis:{kind:"HORIZONTAL",y:2.5},lockedReferencePieces:[{x:2,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"0"}]};
export const transfer=variant("repair","TRUE_TRANSFER","repair_group");
export function response(v:ChallengeVariant,correct=true):EvaluationSubmissionInput["playerResponse"]{
 if(v.id===recognize.id)return {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:correct?["exact"]:["shifted"]};
 return {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:correct?[v.id===applyB.id?{x:2,y:4,kind:"CRYSTAL_CYAN",orientationDeg:"180"}:{x:6,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"270"}]:[]};
}
export function input(v:ChallengeVariant,overrides:Partial<EvaluationSubmissionInput>={}):EvaluationSubmissionInput{
 return {eventId:"evt_synthetic_01",slotId:"slot_1",sessionId:"session_one",timestampIso:"2026-12-08T12:00:00Z",protagonistCharacterId:"char.max",adventureId:"adv.max.symmetry_core",variant:v,playerResponse:response(v),masteryPolicy:policy,evolutionPoliciesForCharacter:[evolution],characterManifestations:manifestations,existingLedger:null,existingCompetencyState:competency,allCompetenciesInSlot:{[COMP]:competency},existingCharacterState:character,priorEvidenceRecordsInSlot:[],availablePoolVariants:[],allLedgersForPool:{},sessionExtraChecksUsed:0,...overrides};
}
export function withHelp(v:ChallengeVariant,level:AssistanceLevel,session="session_one"){
 return recordAssistanceOnLedger(createInitialVariantLedger("slot_1",v,session),level,"USER_HINT",session);
}
