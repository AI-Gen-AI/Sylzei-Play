import { describe, expect, it } from "vitest";
import type { CausalDagParams } from "@sylzei/content-schemas";
import { evaluateCausalDagR2 } from "../src/index.js";

const dag:CausalDagParams={
  mechanicType:"R2_CAUSAL_DAG",
  nodes:["aa","bb","cc","unsafe"].map(id=>({id,label:id})),
  edges:[{fromPrecondition:"aa",toStep:"cc"},{fromPrecondition:"bb",toStep:"cc"}],
  requiredTargetSteps:["aa","bb","cc"],forbiddenSteps:["unsafe"],conceptualHintText:"Connect prerequisites",
};
describe("WBS 2.1.3.02 — causal order and input integrity",()=>{
  it.each([["aa","bb","cc"],["bb","aa","cc"]].map(order=>({order})))("accepts valid order $order",({order})=>{
    expect(evaluateCausalDagR2(dag,order).outcomeBand).toBe("SATISFIED");
  });
  it.each([
    {order:["aa","cc","bb"],code:"CAUSAL_PRECONDITION_VIOLATED"},
    {order:["cc","aa","bb"],code:"CAUSAL_PRECONDITION_VIOLATED"},
    {order:["aa","cc"],code:"MISSING_REQUIRED_TARGET_STEP"},
    {order:["aa","bb","aa","cc"],code:"DUPLICATE_STEP_IN_SEQUENCE"},
    {order:["aa","bb","cc","unknown"],code:"UNKNOWN_STEP_ID"},
    {order:["aa","bb","cc","unsafe"],code:"FORBIDDEN_UNSAFE_STEP_INCLUDED"},
  ])("rejects $code",({order,code})=>{
    const result=evaluateCausalDagR2(dag,order);
    expect(result.outcomeBand).not.toBe("SATISFIED");
    expect(result.diagnosticCodes).toContain(code);
  });
  it("accepts a valid optional acyclic branch without requiring it to be selected",()=>{
    const valid={...dag,nodes:[...dag.nodes,{id:"dd",label:"D"},{id:"ee",label:"E"}],
      edges:[...dag.edges,{fromPrecondition:"dd",toStep:"ee"}]};
    expect(evaluateCausalDagR2(valid,["aa","bb","cc"]).outcomeBand).toBe("SATISFIED");
  });
  it("rejects duplicate node definitions as an ambiguous configuration",()=>{
    const invalid={...dag,nodes:[...dag.nodes,{id:"aa",label:"Different step"}]};
    expect(evaluateCausalDagR2(invalid,["aa","bb","cc"]).outcomeBand).toBe("INSUFFICIENT");
  });
  it("rejects an edge to an unknown node even if that branch is not selected",()=>{
    const invalid={...dag,edges:[...dag.edges,{fromPrecondition:"unsafe",toStep:"missing_node"}]};
    const result=evaluateCausalDagR2(invalid,["aa","bb","cc"]);
    expect(result.outcomeBand).toBe("INSUFFICIENT");
    expect(result.criteriaSatisfied).toEqual([]);
  });
  it("rejects a cycle even in an unused optional branch of the configured DAG",()=>{
    const invalid={...dag,nodes:[...dag.nodes,{id:"dd",label:"D"},{id:"ee",label:"E"}],
      edges:[...dag.edges,{fromPrecondition:"dd",toStep:"ee"},{fromPrecondition:"ee",toStep:"dd"}]};
    expect(evaluateCausalDagR2(invalid,["aa","bb","cc"]).outcomeBand).toBe("INSUFFICIENT");
  });
});
