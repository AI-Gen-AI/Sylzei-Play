import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {evaluateCausalDagR2 as r2} from "../../../packages/core/dist/src/evaluators/r2-causal-dag.js";
import {evaluateAxialSymmetryR1 as r1} from "../../../packages/core/dist/src/evaluators/r1-axial-symmetry.js";
import {CausalDagParamsSchema,ChallengeVariantSchema} from "../../../packages/content-schemas/dist/src/mechanics.schema.js";
const load=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),"utf8"));
const max=load("../../../apps/web/public/content/max-adventure.alpha.json");
const sim=load("./ls-sim-v01.json"),dep=load("./ls-dep-v01.json"),future=load("./transfer-nova-design-v01.json");
let passed=0;
function test(label,fn){fn();passed++;console.log("PASS "+label);}
const yes=r=>r.outcomeBand==="SATISFIED";
const permutations=a=>a.length===0?[[]]:a.flatMap((x,i)=>permutations(a.filter((_,j)=>j!==i)).map(p=>[x,...p]));
test("fiches are non-runtime design resources with exact current references",()=>{
 assert.equal(sim.runtimeEnabled,false);assert.equal(dep.runtimeEnabled,false);assert.equal(sim.persistedId,null);assert.equal(dep.persistedId,null);
 assert.equal(sim.competencyId,max.competency.id);assert.equal(sim.policyRef.masteryId,max.masteryPolicy.id);
 assert.equal(sim.policyRef.status,"PROVISIONAL_INTERNAL");assert.equal(dep.policyRef.status,"NARRATIVE_ONLY_PENDING_REVIEW");assert.equal(dep.policyRef.masteryId,null);
 assert.deepEqual(sim.variants.map(x=>x.id),max.variants.map(x=>x.id));assert.equal(new Set(sim.variants.map(x=>x.semanticGroup)).size,15);
});
test("Cartesian arrow reflection, same distance and reversed horizontal direction",()=>{
 const ex=sim.example;const mirror=([x,y])=>[-x,y];
 assert.deepEqual(mirror(ex.originalCenter),ex.reflectedCenter);assert.deepEqual(mirror(ex.originalDirection),ex.reflectedDirection);
 assert.equal(Math.abs(ex.originalCenter[0]),Math.abs(ex.reflectedCenter[0]));assert.notDeepEqual(ex.originalDirection,ex.reflectedDirection);
});
for(const raw of max.variants){
 const v=ChallengeVariantSchema.parse(raw),m=v.mechanic;
 if(m.subMode==="DIAGNOSTIC_MULTI_SEAL"){
  const response={placedMutablePieces:[],selectedValidSealIds:m.diagnosticSeals.filter(s=>s.isSymmetricValid).map(s=>s.sealId),selectedDiscordantPiece:m.requiredDiscordantPiece};
  test(v.id+" correct seal and discordance",()=>assert(yes(r1(m,response))));
  test(v.id+" seal alone cannot count as full diagnosis",()=>assert(!yes(r1(m,{...response,selectedDiscordantPiece:undefined}))));
 }else{
  const placed=max.solutions[v.id];assert(placed?.length);
  test(v.id+" exact catalog solution",()=>assert(yes(r1(m,{placedMutablePieces:placed}))));
  test(v.id+" missing piece rejected",()=>assert(!yes(r1(m,{placedMutablePieces:placed.slice(1)}))));
 }
}
const e=dep.example;
const example=CausalDagParamsSchema.parse({mechanicType:"R2_CAUSAL_DAG",nodes:e.nodes,edges:e.edges.map(([a,b])=>({fromPrecondition:a,toStep:b})),requiredTargetSteps:e.nodes.map(n=>n.id),forbiddenSteps:[],conceptualHintText:"Comprueba ambos requisitos."});
for(const order of permutations(example.nodes.map(x=>x.id)))test("example order "+order.join(","),()=>assert.equal(yes(r2(example,order)),e.validOrders.some(o=>o.join()===order.join())));
test("example gate after one permission is not satisfied",()=>assert(!yes(r2(example,["permission_a","open_gate"]))));
const id=s=>"node_"+s;
const graph=CausalDagParamsSchema.parse({mechanicType:"R2_CAUSAL_DAG",nodes:future.nodes.map(s=>({id:id(s),label:id(s)})),edges:future.edges.map(([a,b])=>({fromPrecondition:id(a),toStep:id(b)})),requiredTargetSteps:future.nodes.map(id),forbiddenSteps:[],conceptualHintText:"Investiga qué requisito falta."});
for(const order of permutations(["t","v","x","y"]))test("future offline S-prefixed "+order.join(","),()=>assert.equal(yes(r2(graph,["s",...order].map(id))),future.validNewOrders.some(o=>o.join()===order.join())));
test("future missing requirement and duplicates rejected",()=>{
 assert(!yes(r2(graph,["s","v","x","y"].map(id))));assert(!yes(r2(graph,["s","t","t","v","x","y"].map(id))));
});
test("new future topology does not mutate live Nova content or policy",()=>{
 const code=readFileSync(new URL("../../../apps/web/src/content/nova-adventure.ts",import.meta.url),"utf8");
 assert(code.includes('NARRATIVE_ONLY_PENDING_REVIEW'));assert(code.includes('nova-diamond-relay'));assert(code.includes('nova-chain-relay'));assert(!code.includes('transfer-nova-design-v01'));
});
console.log("LEARNING_CONTENT_AUTHOR_CHECKS "+passed+"/"+passed);
