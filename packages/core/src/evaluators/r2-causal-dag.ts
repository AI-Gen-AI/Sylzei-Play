import type { CausalDagParams } from "@sylzei/content-schemas";
import type { RubricEvaluationResult } from "../contracts.js";

export function evaluateCausalDagR2(
  params: CausalDagParams,
  orderedStepIds: string[]
): RubricEvaluationResult {
  const validNodeIds = new Set(params.nodes.map((n) => n.id));
  if (validNodeIds.size !== params.nodes.length) {
    return { outcomeBand: "INSUFFICIENT", criteriaSatisfied: [], diagnosticCodes: ["INVALID_CAUSAL_GRAPH"] };
  }

  // Validate the entire graph, not just the steps the learner happened to select.
  const adjacency = new Map<string, string[]>();
  const incoming = new Map<string, number>();
  for (const id of validNodeIds) {
    adjacency.set(id, []);
    incoming.set(id, 0);
  }
  for (const { fromPrecondition, toStep } of params.edges) {
    if (!validNodeIds.has(fromPrecondition) || !validNodeIds.has(toStep)) {
      return { outcomeBand: "INSUFFICIENT", criteriaSatisfied: [], diagnosticCodes: ["INVALID_CAUSAL_GRAPH"] };
    }
    adjacency.get(fromPrecondition)!.push(toStep);
    incoming.set(toStep, incoming.get(toStep)! + 1);
  }
  const ready = [...validNodeIds].filter(id => incoming.get(id) === 0);
  let visited = 0;
  while (ready.length > 0) {
    const id = ready.pop()!;
    visited += 1;
    for (const successor of adjacency.get(id)!) {
      const remaining = incoming.get(successor)! - 1;
      incoming.set(successor, remaining);
      if (remaining === 0) ready.push(successor);
    }
  }
  if (visited !== validNodeIds.size) {
    return { outcomeBand: "INSUFFICIENT", criteriaSatisfied: [], diagnosticCodes: ["INVALID_CAUSAL_GRAPH"] };
  }

  const forbiddenSet = new Set(params.forbiddenSteps);
  const seen = new Set<string>();
  const positionById = new Map<string, number>();
  const diagnosticCodes = new Set<string>();

  for (let idx = 0; idx < orderedStepIds.length; idx += 1) {
    const stepId = orderedStepIds[idx]!;
    if (!validNodeIds.has(stepId)) {
      diagnosticCodes.add("UNKNOWN_STEP_ID");
      continue;
    }
    if (forbiddenSet.has(stepId)) {
      diagnosticCodes.add("FORBIDDEN_UNSAFE_STEP_INCLUDED");
    }
    if (seen.has(stepId)) {
      diagnosticCodes.add("DUPLICATE_STEP_IN_SEQUENCE");
      continue;
    }
    seen.add(stepId);
    positionById.set(stepId, idx);
  }

  let missingTargets = 0;
  for (const reqId of params.requiredTargetSteps) {
    if (!positionById.has(reqId)) {
      missingTargets += 1;
    }
  }
  if (missingTargets > 0) {
    diagnosticCodes.add("MISSING_REQUIRED_TARGET_STEP");
  }

  let violatedDependencies = 0;
  for (const edge of params.edges) {
    const toPos = positionById.get(edge.toStep);
    if (toPos !== undefined) {
      const fromPos = positionById.get(edge.fromPrecondition);
      if (fromPos === undefined || fromPos >= toPos) {
        violatedDependencies += 1;
      }
    }
  }
  if (violatedDependencies > 0) {
    diagnosticCodes.add("CAUSAL_PRECONDITION_VIOLATED");
  }

  const criteriaSatisfied: string[] = [];
  if (!diagnosticCodes.has("FORBIDDEN_UNSAFE_STEP_INCLUDED")) {
    criteriaSatisfied.push("NO_UNSAFE_STEPS");
  }
  if (missingTargets === 0) {
    criteriaSatisfied.push("ALL_TARGET_MODULES_CONNECTED");
  }
  if (violatedDependencies === 0 && orderedStepIds.length > 0) {
    criteriaSatisfied.push("CAUSAL_DEPENDENCY_ORDER_VALID");
  }

  if (diagnosticCodes.size === 0) {
    return {
      outcomeBand: "SATISFIED",
      criteriaSatisfied,
      diagnosticCodes: [],
    };
  }

  const outcomeBand =
    violatedDependencies === 0 && orderedStepIds.length > 0 ? "PARTIAL" : "INSUFFICIENT";

  return {
    outcomeBand,
    criteriaSatisfied,
    diagnosticCodes: Array.from(diagnosticCodes),
  };
}
