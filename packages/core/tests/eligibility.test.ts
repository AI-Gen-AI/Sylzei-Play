import {describe,expect,it} from "vitest";
import {createInitialVariantLedger,recordAssistanceOnLedger,resolveChallengeTurn} from "../src/index.js";
import type {EvaluationSubmissionInput} from "../src/index.js";
import {recognize,applyA,transfer,withHelp,input,response,policy} from "./progression-fixture.js";

describe("WBS 2.2.2 — assistance and rescue",()=>{
 const matrix=[
  {v:recognize,level:"A0",expected:"COMPREHENSION"},{v:recognize,level:"A1",expected:"COMPREHENSION"},{v:recognize,level:"A2",expected:"PRACTICE"},
  {v:applyA,level:"A0",expected:"INDEPENDENT_APPLICATION"},{v:applyA,level:"A1",expected:"PRACTICE"},{v:applyA,level:"A2",expected:"PRACTICE"},
  {v:transfer,level:"A0",expected:"TRUE_TRANSFER"},{v:transfer,level:"A1",expected:"PRACTICE"},{v:transfer,level:"A2",expected:"PRACTICE"},
 ] as const;
 it.each(matrix)("classifies $v.intendedRole with $level as $expected",({v,level,expected})=>{
  const result=resolveChallengeTurn(input(v,{existingLedger:level==="A0"?null:withHelp(v,level)}));
  expect(result.rubricOutcome.outcomeBand).toBe("SATISFIED");
  expect(result.evidenceRecord.evidenceRole).toBe(expected);
  expect(result.evidenceRecord.assistanceLevel).toBe(level);
 });
 it.each([recognize,transfer])("new replay event cannot repeat a credited semantic achievement: $id",v=>{
  const first=resolveChallengeTurn(input(v));
  const replay=resolveChallengeTurn(input(v,{eventId:"new_replay_event",sessionId:"later_session",existingLedger:first.updatedLedger,existingCompetencyState:first.updatedCompetency,priorEvidenceRecordsInSlot:[first.evidenceRecord]}));
  expect(replay.evidenceRecord.evidenceRole).toBe("RETENTION_CHECK");
  expect(replay.updatedCompetency.comprehensionChecksPassed).toBe(first.updatedCompetency.comprehensionChecksPassed);
 });
 it("does not grant comprehension when policy excludes A1",()=>{
  const result=resolveChallengeTurn(input(recognize,{masteryPolicy:{...policy,comprehension:{...policy.comprehension,allowedAssistance:["A0"]}},existingLedger:withHelp(recognize,"A1")}));
  expect(result.evidenceRecord.evidenceRole).toBe("PRACTICE");
  expect(result.updatedCompetency.comprehensionChecksPassed).toBe(0);
 });
 it.each([applyA,transfer])("previous A2 prevents autonomy in a later session: $id",v=>{
  const result=resolveChallengeTurn(input(v,{sessionId:"session_two",existingLedger:withHelp(v,"A2")}));
  expect(result.updatedLedger.everRevealedA2).toBe(true);
  expect(result.updatedLedger.firstRevealSource).toBe("USER_HINT");
  expect(result.evidenceRecord.evidenceRole).toBe("RETENTION_CHECK");
  expect(result.updatedCompetency.distinctAppliedSemanticGroups).toEqual([]);
  expect(result.updatedCompetency.transferVerified).toBe(false);
 });
 it("preserves maximum assistance and first reveal source",()=>{
  const a=recordAssistanceOnLedger(withHelp(applyA,"A2"),"A1","USER_HINT","session_one");
  const b=recordAssistanceOnLedger(a,"A2","AUTO_FEEDBACK_REVEAL","session_two");
  expect(a.activeRunMaxAssistance).toBe("A2");
  expect(b.everRevealedA2).toBe(true);
  expect(b.firstRevealSource).toBe("USER_HINT");
 });
 it.each([2,3,4])("reveals at configured threshold %i",threshold=>{
  let ledger=null as EvaluationSubmissionInput["existingLedger"];
  for(let i=1;i<=threshold;i++){
   const result=resolveChallengeTurn(input(applyA,{eventId:"evt_fail_"+i,masteryPolicy:{...policy,autoRescueAfterFailedSubmissions:threshold},playerResponse:response(applyA,false),existingLedger:ledger}));
   expect(result.updatedLedger.activeRunFailedSubmissions).toBe(i);
   expect(result.rubricOutcome.autoTriggeredRevealA2).toBe(i===threshold);
   expect(result.updatedLedger.everRevealedA2).toBe(i===threshold);
   expect(result.evidenceRecord.evidenceRole).toBe("PRACTICE");
   ledger=result.updatedLedger;
  }
  expect(ledger!.firstRevealSource).toBe("AUTO_FEEDBACK_REVEAL");
 });
 it("resets consecutive failures after a successful answer",()=>{
  const ledger={...createInitialVariantLedger("slot_1",applyA,"session_one"),activeRunFailedSubmissions:2};
  const correct=resolveChallengeTurn(input(applyA,{existingLedger:ledger}));
  expect(correct.updatedLedger.activeRunFailedSubmissions).toBe(0);
  const failed=resolveChallengeTurn(input(applyA,{existingLedger:correct.updatedLedger,playerResponse:response(applyA,false)}));
  expect(failed.rubricOutcome.autoTriggeredRevealA2).toBe(false);
  expect(failed.updatedLedger.activeRunFailedSubmissions).toBe(1);
 });
 it("resets failures when a manual hint is the first action of a new session",()=>{
  const old={...createInitialVariantLedger("slot_1",applyA,"session_one"),activeRunFailedSubmissions:2,totalSubmissions:2};
  const hinted=recordAssistanceOnLedger(old,"A1","USER_HINT","session_two");
  expect(hinted.activeRunFailedSubmissions).toBe(0);
  const result=resolveChallengeTurn(input(applyA,{sessionId:"session_two",existingLedger:hinted,playerResponse:response(applyA,false)}));
  expect(result.updatedLedger.activeRunFailedSubmissions).toBe(1);
  expect(result.updatedLedger.totalSubmissions).toBe(3);
  expect(result.rubricOutcome.autoTriggeredRevealA2).toBe(false);
 });
 it("retains lifetime reveal history when opening a new session by a hint",()=>{
  const old={...withHelp(applyA,"A2"),activeRunFailedSubmissions:3};
  const next=recordAssistanceOnLedger(old,"A1","USER_HINT","session_two");
  expect(next.activeRunFailedSubmissions).toBe(0);
  expect(next.everRevealedA2).toBe(true);
  expect(next.firstRevealSource).toBe("USER_HINT");
  expect(next.activeRunMaxAssistance).toBe("A1");
 });
 it("leaving and coming back keeps an unsolved hint: solving later is not autonomous",()=>{
  const hinted=withHelp(applyA,"A1");
  const back=resolveChallengeTurn(input(applyA,{sessionId:"session_two",existingLedger:hinted}));
  expect(back.evidenceRecord.assistanceLevel).toBe("A1");
  expect(back.updatedLedger.autonomousA0SolvedEver).toBe(false);
  const later=resolveChallengeTurn(input(applyA,{eventId:"evt_later",sessionId:"session_three",existingLedger:back.updatedLedger}));
  expect(later.evidenceRecord.assistanceLevel).toBe("A0");
 });
 it("leaving and coming back keeps the failures of an unsolved attempt",()=>{
  let ledger=null as EvaluationSubmissionInput["existingLedger"];
  const rescued=[1,2,3].map(i=>{
   const r=resolveChallengeTurn(input(applyA,{eventId:"evt_out_"+i,sessionId:"session_"+i,playerResponse:response(applyA,false),existingLedger:ledger}));
   ledger=r.updatedLedger;return r.rubricOutcome.autoTriggeredRevealA2;
  });
  expect(rescued).toEqual([false,false,true]);
 });
});
