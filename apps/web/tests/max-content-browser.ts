import {evaluateAxialSymmetryR1} from "@sylzei/core";
import {SylzeiCharacterSchema} from "@sylzei/content-schemas";
type Test=(name:string,run:()=>Promise<void>)=>Promise<void>;
function check(condition:unknown,message:string){if(!condition)throw Error(message);}
function equal(actual:unknown,expected:unknown,message:string){
 check(JSON.stringify(actual)===JSON.stringify(expected),message+": "+JSON.stringify(actual)+" != "+JSON.stringify(expected));
}
function contentApi(){
 const modules=import.meta.glob("../src/content/max-adventure.ts",{eager:true});
 const mod=modules["../src/content/max-adventure.ts"] as any;
 if(!mod?.loadMaxAdventureBundle||!mod?.parseMaxAdventureBundle)throw Error("Max declarative content contract missing");
 return mod;
}
async function raw(){
 const response=await fetch("/content/max-adventure.alpha.json");
 check(response.ok&&response.headers.get("content-type")?.includes("json"),"Missing declarative content");
 return response.json();
}
async function rejected(change:(value:any)=>void){
 const {parseMaxAdventureBundle}=contentApi();
 const value=await raw();change(value);
 let failed=false;try{parseMaxAdventureBundle(value);}catch{failed=true;}
 check(failed,"Invalid bundle accepted");
}
export async function maxContentCases(test:Test){
 await test("WBS 2.2.1.03: load the actual five-node graph with five independent authored variants per challenge",async()=>{
  const bundle=await contentApi().loadMaxAdventureBundle();
  equal(bundle.adventure.protagonistCharacterId,"char.max","protagonist");
  equal(bundle.adventure.nodes.map((n:any)=>n.id),["N1","N2","N3","N4","N5"],"nodes");
  equal(bundle.adventure.nodes.map((n:any)=>n.nodeKind),["VIDEO_STAGE","CHALLENGE_STAGE","CHALLENGE_STAGE","CHALLENGE_STAGE","CLOSURE_STAGE"],"stage roles");
  equal(bundle.adventure.nodes.slice(0,4).map((n:any)=>n.nextNodeId),["N2","N3","N4","N5"],"links");
  equal(bundle.adventure.nodes.slice(1,4).map((n:any)=>n.variantPoolIds.length),[5,5,5],"bank size");
  equal(bundle.nodeActivityFamilies,{N2:["F2"],N3:["F1"],N4:["F2","F5"]},"families");
  equal(bundle.policyStatus,"PROVISIONAL_INTERNAL","fixture not ratified");
  equal(bundle.variants.length,15,"variant count");
 });
 await test("WBS 2.2.1.03: reject an unreachable or cyclic node and foreign variant link",async()=>{
  await rejected(b=>b.adventure.nodes[2].nextNodeId="N2");
  await rejected(b=>b.adventure.nodes[2].nextNodeId="missing");
  await rejected(b=>b.adventure.nodes[1].variantPoolIds[0]=b.adventure.nodes[2].variantPoolIds[0]);
 });
 await test("WBS 2.2.1.03: reject false role/family and undersized pool",async()=>{
  await rejected(b=>b.variants.find((v:any)=>v.intendedRole==="TRUE_TRANSFER").activityFamily="F1");
  await rejected(b=>b.variants.find((v:any)=>v.intendedRole==="TRUE_TRANSFER").mechanic.subMode="CONSTRUCT_MIRROR");
  await rejected(b=>b.adventure.nodes[2].variantPoolIds.pop());
  await rejected(b=>b.nodeActivityFamilies.N4=["F5"]);
 });
 await test("WBS 2.2.4.01: every authored solution works; false seal labels are rejected",async()=>{
  const b=await contentApi().loadMaxAdventureBundle();
  for(const v of b.variants){
   if(v.intendedRole==="COMPREHENSION"){
    const seals=b.diagnosticBoards[v.id];
    const valid=seals.filter((s:any)=>v.mechanic.diagnosticSeals.find((d:any)=>d.sealId===s.sealId).isSymmetricValid);
    equal(valid.length,1,"exactly one valid seal");
    for(const s of seals){
     const result=evaluateAxialSymmetryR1({...v.mechanic,subMode:"CONSTRUCT_MIRROR",diagnosticSeals:[]},{placedMutablePieces:s.pieces});
     const label=v.mechanic.diagnosticSeals.find((d:any)=>d.sealId===s.sealId);
     equal(result.outcomeBand==="SATISFIED",label.isSymmetricValid,"label mismatch "+v.id);
    }
    equal(evaluateAxialSymmetryR1(v.mechanic,{placedMutablePieces:[],selectedValidSealIds:[valid[0].sealId],selectedDiscordantPiece:v.mechanic.requiredDiscordantPiece}).outcomeBand,"SATISFIED","diagnostic");
   }else{
    const solution=b.solutions[v.id];
    equal(evaluateAxialSymmetryR1(v.mechanic,{placedMutablePieces:solution}).outcomeBand,"SATISFIED","authored solution "+v.id);
    check(evaluateAxialSymmetryR1(v.mechanic,{placedMutablePieces:solution.slice(1)}).outcomeBand!=="SATISFIED","incomplete answer accepted");
   }
  }
  await rejected(b=>{const v=b.variants.find((v:any)=>v.intendedRole==="COMPREHENSION");v.mechanic.diagnosticSeals[0].isSymmetricValid=!v.mechanic.diagnosticSeals[0].isSymmetricValid;});
  await rejected(b=>{const v=b.variants.find((v:any)=>v.intendedRole==="APPLICATION");b.solutions[v.id][0].x=100;});
 });
 await test("WBS 2.2.4.01: distinguish a distance defect from an unreflected translation",async()=>{
  const bundle=await contentApi().loadMaxAdventureBundle();
  for(const v of bundle.variants.filter((v:any)=>v.intendedRole==="COMPREHENSION")){
   const m=v.mechanic;
   const boards=bundle.diagnosticBoards[v.id];
   const get=(reason:string)=>boards.find((s:any)=>s.sealId===m.diagnosticSeals.find((d:any)=>d.defectReason===reason).sealId).pieces;
   const exact=get("NONE"),bad=get("DISTANCE_ERROR");
   // The authored fixture uses one of each kind; compare the independent
   // coordinate differences rather than a solution computed by the core.
   const changed=bad.filter((p:any)=>!exact.some((q:any)=>q.kind===p.kind&&q.x===p.x&&q.y===p.y&&q.orientationDeg===p.orientationDeg));
   equal(changed.length,1,"one moved piece");
   const p=changed[0],q=exact.find((p0:any)=>p0.kind===p.kind);
   const dx=p.x-q.x,dy=p.y-q.y;
   const parallel=m.axis.kind==="VERTICAL"?dy:m.axis.kind==="HORIZONTAL"?dx:m.axis.kind==="DIAGONAL_MAIN"?dx+dy:dx-dy;
   equal(parallel,0,"distance defect must preserve tangential coordinate "+v.id);
   equal(p.orientationDeg,q.orientationDeg,"distance-only defect orientation");
   const t=get("TRANSLATED_NOT_MIRRORED"),ref=m.lockedReferencePieces;
   const offsets=t.map((p:any)=>{const q=ref.find((r:any)=>r.kind===p.kind);equal(p.orientationDeg,q.orientationDeg,"translation preserves orientation");return [p.x-q.x,p.y-q.y];});
   check(offsets.every((o:any)=>JSON.stringify(o)===JSON.stringify(offsets[0])),"not a uniform translation");
  }
  await rejected(b=>{const v=b.variants.find((v:any)=>v.intendedRole==="COMPREHENSION");const d=v.mechanic.diagnosticSeals.find((s:any)=>s.defectReason==="DISTANCE_ERROR");const t=v.mechanic.diagnosticSeals.find((s:any)=>s.defectReason==="TRANSLATED_NOT_MIRRORED");d.defectReason="TRANSLATED_NOT_MIRRORED";t.defectReason="DISTANCE_ERROR";});
 });
 await test("WBS 2.2.4.01: reject duplicate ID, semantic alias and fake repair",async()=>{
  await rejected(b=>b.variants[1].id=b.variants[0].id);
  await rejected(b=>{const v=b.variants.filter((v:any)=>v.intendedRole==="APPLICATION");v[1].mechanic=structuredClone(v[0].mechanic);b.solutions[v[1].id]=structuredClone(b.solutions[v[0].id]);});
  await rejected(b=>{const v=b.variants.find((v:any)=>v.intendedRole==="TRUE_TRANSFER");v.mechanic.preplacedMutablePieces=[];});
 });
 await test("WBS 2.2.1.02/.04: internal policy validation and catalog identity",async()=>{
  const bundle=await contentApi().loadMaxAdventureBundle();
  equal(bundle.masteryPolicy.comprehension.allowedAssistance,["A0","A1"],"allowed comprehension");
  equal(bundle.masteryPolicy.application.minDistinctSemanticGroups,2,"application fixture");
  equal(bundle.evolutionPolicies.map((p:any)=>p.characterId),["char.max"],"no Nova evolution");
  const res=await fetch("/content/catalog.seed.json");
  const catalog=await res.json();
  const chars=catalog.characters.map((c:any)=>SylzeiCharacterSchema.parse(c));
  const max=chars.find((c:any)=>c.id==="char.max");
  equal(max.forms.map((f:any)=>f.approvedSheetCode),["SYL-MAX-05","SYL-MAX-06"],"Max approved forms");
  check(max.manifestations.filter((m:any)=>m.manifestationKind==="ARITHMETIC_OPERATOR").every((m:any)=>!m.requiredCompetencyIds.includes(bundle.competency.id)),"arithmetic unlocked by symmetry");
  await rejected(b=>b.masteryPolicy.comprehension.allowedAssistance.push("A2"));
  await rejected(b=>b.evolutionPolicies[0].characterId="char.nova");
 });
}
