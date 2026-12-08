import {describe,expect,it} from "vitest";
import {PermanentIdSchema} from "@sylzei/content-schemas";
import type {ChallengeVariant,AxialSymmetryParams} from "@sylzei/content-schemas";
import {computeAxialSemanticHash,deriveVerifiedIsomorphicVariant,evaluateAxialSymmetryR1,computeExpectedMirroredPieces,resolveChallengeTurn} from "../src/index.js";
import {applyA,applyB,transfer,input,withHelp,policy} from "./progression-fixture.js";

const template:ChallengeVariant={...applyA,isDerivableTemplate:true};
if(template.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("bad fixture");
const base=template.mechanic;
const derive=(seed:number,excluded=new Set<string>(),ids=new Set<string>())=>
 deriveVerifiedIsomorphicVariant(template,seed,excluded,ids);
const next=(pool:ChallengeVariant[],extra=0,allLedgersForPool={} as ReturnType<typeof input>["allLedgersForPool"])=>
 resolveChallengeTurn(input(applyA,{existingLedger:withHelp(applyA,"A2"),availablePoolVariants:pool,sessionExtraChecksUsed:extra,allLedgersForPool})).nextVariantRecommendation;

describe("WBS 2.2.4 — stable, validated variants",()=>{
 it("returns an independently solvable construction with a permanent ID and different reasoning geometry",()=>{
  const v=derive(0);
  expect(v).not.toBeNull();
  expect(PermanentIdSchema.safeParse(v!.id).success).toBe(true);
  expect(v!.challengeId).toBe(template.challengeId);
  expect(v!.competencyId).toBe(template.competencyId);
  expect(v!.intendedRole).toBe("APPLICATION");
  expect(v!.isDerivableTemplate).toBe(false);
  if(v!.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY")throw Error("wrong mechanic");
  // First admissible shift moves the reference from x=1 to x=2; x'=7-2=5.
  expect(v!.mechanic.lockedReferencePieces).toEqual([{x:2,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"90"}]);
  expect(evaluateAxialSymmetryR1(v!.mechanic,{placedMutablePieces:[{x:5,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"270"}]}).outcomeBand).toBe("SATISFIED");
  expect(evaluateAxialSymmetryR1(v!.mechanic,{placedMutablePieces:[{x:5,y:1,kind:"CRYSTAL_CYAN",orientationDeg:"90"}]}).outcomeBand).not.toBe("SATISFIED");
 });
 it("keeps the identity of the same transformation stable across seed cycles",()=>{
  expect(derive(0)!.mechanic).toEqual(derive(7)!.mechanic);
  expect(derive(0)!.id).toBe(derive(7)!.id);
 });
 it("does not treat a shift parallel to the axis or a simple color permutation as a new group",()=>{
  const shifted:AxialSymmetryParams={...base,lockedReferencePieces:base.lockedReferencePieces.map(p=>({...p,y:p.y+1}))};
  const recolored:AxialSymmetryParams={...base,lockedReferencePieces:base.lockedReferencePieces.map(p=>({...p,kind:"FILAMENT_GOLD"}))};
  expect(computeAxialSemanticHash(shifted)).toBe(computeAxialSemanticHash(base));
  expect(computeAxialSemanticHash(recolored)).toBe(computeAxialSemanticHash(base));
 });
 it("does not derive an unapproved template",()=>{
  expect(deriveVerifiedIsomorphicVariant(applyA,0,new Set())).toBeNull();
 });
 it("does not synthesize a transfer or a repair from an unverified transformed fixture",()=>{
  expect(deriveVerifiedIsomorphicVariant({...transfer,isDerivableTemplate:true},0,new Set())).toBeNull();
 });
 it("skips a previously allocated derived ID",()=>{
  const first=derive(0)!;
  const alternative=derive(0,new Set(),new Set([first.id]));
  expect(alternative).not.toBeNull();
  expect(alternative!.id).not.toBe(first.id);
 });
 it("finds another semantic group or pauses instead of recycling excluded groups",()=>{
  const excluded=new Set<string>();
  for(let i=0;i<8;i++){
   const v=derive(0,excluded);
   if(!v){expect(excluded.size).toBeGreaterThan(0);return;}
   expect(excluded.has(v.semanticGroup)).toBe(false);
   excluded.add(v.semanticGroup);
  }
  throw Error("finite bank must exhaust");
 });
 it("returns null for geometry that cannot be reflected within the board",()=>{
  const impossible:ChallengeVariant={...template,mechanic:{...base,axis:{kind:"VERTICAL",x:100}}};
  expect(deriveVerifiedIsomorphicVariant(impossible,0,new Set())).toBeNull();
 });
 it("rejects a negative or fractional seed without crashing",()=>{
  expect(deriveVerifiedIsomorphicVariant(template,-1,new Set())).toBeNull();
  expect(deriveVerifiedIsomorphicVariant(template,0.5,new Set())).toBeNull();
 });
});

describe("WBS 2.2.4 — fresh recommendations under A2",()=>{
 it("does not substitute a different challenge",()=>{
  const wrong={...applyB,id:"var.max.other_challenge",challengeId:"chal.max.other"};
  const result=next([wrong,applyB]);
  expect(result.kind).toBe("OFFER_FRESH_VARIANT");
  if(result.kind==="OFFER_FRESH_VARIANT")expect(result.variant.id).toBe(applyB.id);
 });
 it("does not substitute a different competency",()=>{
  const wrong={...applyB,id:"var.max.other_competency",competencyId:"comp.logizei.other"};
  const result=next([wrong,applyB]);
  expect(result.kind).toBe("OFFER_FRESH_VARIANT");
  if(result.kind==="OFFER_FRESH_VARIANT")expect(result.variant.id).toBe(applyB.id);
 });
 it("skips a new ID and group carrying the same previously revealed construction",()=>{
  const alias:ChallengeVariant={...applyA,id:"var.max.alias",semanticGroup:"renamed_group"};
  const result=next([alias,applyB]);
  expect(result.kind).toBe("OFFER_FRESH_VARIANT");
  if(result.kind==="OFFER_FRESH_VARIANT")expect(result.variant.id).toBe(applyB.id);
 });
 it("does not recycle a revealed derived ID or semantic group when the static bank is exhausted",()=>{
  const first=derive(0)!;
  const result=next([template,applyB],0,{[applyB.id]:withHelp(applyB,"A2"),[first.id]:withHelp(first,"A2")});
  expect(result.kind).toBe("OFFER_FRESH_VARIANT");
  if(result.kind==="OFFER_FRESH_VARIANT"){
   expect(result.variant.id).not.toBe(first.id);
   expect(result.variant.semanticGroup).not.toBe(first.semanticGroup);
  }
 });
 it("pauses when no approved derivable template or fresh static variant remains",()=>{
  expect(next([applyA,applyB],0,{[applyB.id]:withHelp(applyB,"A2")})).toEqual({kind:"SUGGEST_BREAK_AND_DEFER_PRACTICE"});
 });
 it("does not repeat a revealed static variant and offers a verified derivation if allowed",()=>{
  const result=next([template,applyB],0,{[applyB.id]:withHelp(applyB,"A2")});
  expect(result.kind).toBe("OFFER_FRESH_VARIANT");
  if(result.kind==="OFFER_FRESH_VARIANT"){
   expect(result.isDerivedIsomorphic).toBe(true);
   expect(result.variant.id).not.toBe(template.id);
   expect(result.variant.id).not.toBe(applyB.id);
   expect(result.variant.mechanic.mechanicType).toBe("R1_AXIAL_SYMMETRY");
  }
 });
 it("respects the maximum optional checks even with a fresh bank",()=>{
  expect(next([template,applyB],policy.maxExtraChecksPerSession)).toEqual({kind:"SUGGEST_BREAK_AND_DEFER_PRACTICE"});
 });
});
