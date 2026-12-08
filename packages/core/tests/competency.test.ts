import {describe,expect,it} from "vitest";
import type {ChallengeVariant,CompetencyProgressState,AssistanceLevel,EvidenceRecord,CharacterProgressState,VariantAttemptLedger} from "@sylzei/content-schemas";
import {resolveChallengeTurn,evaluateCharacterEvolution,createInitialVariantLedger,recordAssistanceOnLedger} from "../src/index.js";
import {COMP,competency,character,policy,evolution,manifestations,recognize,applyA,applyA2,applyB,transfer,input,withHelp,response} from "./progression-fixture.js";

describe("WBS 2.2.3 — competence and independent evolution",()=>{
 it("requires comprehension, distinct autonomous groups and true transfer, preserving acquired form",()=>{
  let comp=competency,char=character;
  let records:EvidenceRecord[]=[];
  const ledgers:Record<string,VariantAttemptLedger>={};
  const step=(v:ChallengeVariant,help:AssistanceLevel="A0",correct=true,sessionId="session_one",actualResponse=response(v,correct))=>{
   let ledger=ledgers[v.id]??createInitialVariantLedger("slot_1",v,sessionId);
   if(help!=="A0")ledger=recordAssistanceOnLedger(ledger,help,"USER_HINT",sessionId);
   const result=resolveChallengeTurn(input(v,{eventId:"evt_step_"+records.length,existingCompetencyState:comp,
    allCompetenciesInSlot:{[COMP]:comp},existingCharacterState:char,priorEvidenceRecordsInSlot:records,
    sessionId,existingLedger:ledger,allLedgersForPool:ledgers,playerResponse:actualResponse}));
   ledgers[v.id]=result.updatedLedger;
   comp=result.updatedCompetency;char=result.updatedCharacter;records=[...records,result.evidenceRecord];
   return result;
  };
  expect(step(recognize,"A1").updatedCompetency.accreditedStage).toBe("COMPREHENDED");
  expect(step(applyA).updatedCompetency.distinctAppliedSemanticGroups).toEqual(["vertical_group"]);
  expect(step(applyA2).updatedCompetency.distinctAppliedSemanticGroups).toEqual(["vertical_group"]);
  expect(step(applyB,"A1").updatedCompetency.distinctAppliedSemanticGroups).toEqual(["vertical_group"]);
  expect(step(applyB).updatedCompetency.distinctAppliedSemanticGroups).toEqual(["vertical_group"]);
  const applied=step(applyB,"A0",true,"session_two");
  expect(applied.updatedCompetency.accreditedStage).toBe("APPLIED");
  expect(applied.updatedCharacter.currentFormTier).toBe(1);
  expect(step(transfer,"A2").updatedCompetency.transferVerified).toBe(false);
  if(transfer.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("bad repair fixture");
  const fresh:ChallengeVariant={...transfer,id:"var.max.repair_fresh",mechanic:{...transfer.mechanic,
   lockedReferencePieces:[{x:2,y:3,kind:"FILAMENT_GOLD",orientationDeg:"0"}],
   preplacedMutablePieces:[{x:6,y:0,kind:"CORRUPTED_SHARD",orientationDeg:"0"}]}};
  const ascended=step(fresh,"A0",true,"session_two",{mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[{x:5,y:3,kind:"FILAMENT_GOLD",orientationDeg:"0"}]});
  expect(ascended.updatedCompetency.accreditedStage).toBe("CONSOLIDATED");
  expect(ascended.updatedCharacter.currentFormTier).toBe(2);
  expect(ascended.pendingPresentationToEnqueue?.status).toBe("PENDING");
  expect(ascended.updatedCharacter.unlockedManifestationIds).toEqual(["manif.max.axial_balance"]);
  const failed=step(applyA,"A0",false);
  expect(failed.updatedCompetency.accreditedStage).toBe("CONSOLIDATED");
  expect(failed.updatedCharacter.currentFormTier).toBe(2);
  expect(failed.pendingPresentationToEnqueue).toBeNull();
 });
 it("does not grant true transfer for ordinary construction mislabeled as transfer",()=>{
  const mislabeled:ChallengeVariant={...applyA,intendedRole:"TRUE_TRANSFER"};
  const result=resolveChallengeTurn(input(mislabeled));
  expect(result.rubricOutcome.outcomeBand).toBe("SATISFIED");
  expect(result.evidenceRecord.evidenceRole).toBe("PRACTICE");
  expect(result.updatedCompetency.transferVerified).toBe(false);
 });
 const consolidated:CompetencyProgressState={...competency,exposureRecorded:true,comprehensionChecksPassed:1,distinctAppliedSemanticGroups:["vertical_group","horizontal_group"],transferVerified:true,accreditedStage:"CONSOLIDATED"};
 const e=resolveChallengeTurn(input(applyA)).evidenceRecord;
 const direct:EvidenceRecord[]=[{...e,eventId:"evt_direct_a"},{...e,eventId:"evt_direct_b",variantId:applyB.id,semanticGroup:applyB.semanticGroup},{...e,eventId:"evt_direct_c",variantId:transfer.id,evidenceRole:"TRUE_TRANSFER",semanticGroup:transfer.semanticGroup}];
 function evaluate(records:EvidenceRecord[],ch:CharacterProgressState=character,comps:Record<string,CompetencyProgressState>={[COMP]:consolidated}){
  return evaluateCharacterEvolution({previousCharacter:ch,allCompetenciesInSlot:comps,allEvidenceRecordsInSlot:records,evolutionPoliciesForCharacter:[evolution],characterManifestations:manifestations,timestampIso:"2026-12-08T12:00:00Z",triggerEventId:"evt_evolution"});
 }
 it("requires direct autonomous evidence rather than another character's results",()=>{
  expect(evaluate(direct.map(x=>({...x,protagonistCharacterId:"char.nova"}))).updatedCharacter.currentFormTier).toBe(1);
  expect(evaluate(direct).updatedCharacter.currentFormTier).toBe(2);
 });
 it("does not count the same evidence event three times for character bond",()=>{
  const result=evaluate([direct[0]!,direct[0]!,direct[0]!]);
  expect(result.updatedCharacter.currentFormTier).toBe(1);
  expect(result.pendingPresentation).toBeNull();
 });
 it("does not borrow autonomous evidence from a different save slot",()=>{
  expect(evaluate(direct.map(x=>({...x,slotId:"slot_2"}))).updatedCharacter.currentFormTier).toBe(1);
 });
 it("does not borrow an accredited competency from a different save slot",()=>{
  expect(evaluate(direct,character,{[COMP]:{...consolidated,slotId:"slot_2"}}).updatedCharacter.currentFormTier).toBe(1);
 });
 it("does not passively evolve Nova on Max's competence",()=>{
  const result=evaluate(direct,{...character,characterId:"char.nova",unlockedCapabilityIds:[]});
  expect(result.updatedCharacter.currentFormTier).toBe(1);
  expect(result.pendingPresentation).toBeNull();
 });
 it("does not regress a previous form when no new evidence is available",()=>{
  const acquired:CharacterProgressState={...character,currentFormTier:2,grantedUnderPolicyVersion:"1.0.0",unlockedManifestationIds:["manif.max.axial_balance"]};
  const result=evaluate([],acquired,{});
  expect(result.updatedCharacter.currentFormTier).toBe(2);
  expect(result.updatedCharacter.unlockedManifestationIds).toEqual(["manif.max.axial_balance"]);
  expect(result.pendingPresentation).toBeNull();
 });
});
