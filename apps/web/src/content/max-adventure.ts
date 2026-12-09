import { z } from "zod";
import {
  AdventureSchema, ChallengeVariantSchema, CompetencySchema, EvolutionPolicySchema,
  GridPieceSchema, MasteryPolicySchema, ActivityFamilySchema, PermanentIdSchema,
  type AxialSymmetryParams, type GridPiece,
} from "@sylzei/content-schemas";
import { computeAxialSemanticHash, evaluateAxialSymmetryR1 } from "@sylzei/core";

const SealBoardSchema = z.object({ sealId: z.string().min(2), pieces: z.array(GridPieceSchema).min(1) });
const BundleSchema = z.object({
  policyStatus: z.literal("PROVISIONAL_INTERNAL"),
  adventure: AdventureSchema,
  nodeActivityFamilies: z.record(z.array(ActivityFamilySchema)),
  storyRoute: z.object({ N2: z.array(PermanentIdSchema).length(1), N3: z.array(PermanentIdSchema).length(2), N4: z.array(PermanentIdSchema).length(1) }),
  competency: CompetencySchema,
  masteryPolicy: MasteryPolicySchema,
  evolutionPolicies: z.array(EvolutionPolicySchema).length(1),
  variants: z.array(ChallengeVariantSchema),
  diagnosticBoards: z.record(PermanentIdSchema, z.array(SealBoardSchema)),
  solutions: z.record(PermanentIdSchema, z.array(GridPieceSchema)),
});
export type MaxAdventureBundle = z.infer<typeof BundleSchema>;

function requireContent(condition: unknown, detail: string): asserts condition {
  if (!condition) throw new Error("Contenido de Max inválido: " + detail);
}
function sameMembers(a: string[], b: string[]): boolean {
  return a.length === b.length && new Set(a).size === a.length && a.every(x => b.includes(x));
}
function cellsAreValid(m: AxialSymmetryParams, pieces: GridPiece[]): boolean {
  const keys = pieces.map(p => p.x + ":" + p.y);
  return new Set(keys).size === keys.length &&
    pieces.every(p => p.x >= 0 && p.x < m.gridWidth && p.y >= 0 && p.y < m.gridHeight);
}

// Authored diagnostic fixtures use distinct kinds to establish correspondence.
function matchesDiagnosticDefect(
  m: AxialSymmetryParams, reference: GridPiece[], exact: GridPiece[],
  actual: GridPiece[], reason: "DISTANCE_ERROR" | "TRANSLATED_NOT_MIRRORED"
): boolean {
  const basis = reason === "DISTANCE_ERROR" ? exact : reference;
  const kinds = new Set(basis.map(p => p.kind));
  if (kinds.size !== basis.length || actual.length !== basis.length ||
      new Set(actual.map(p => p.kind)).size !== actual.length) return false;
  const offsets: {dx:number;dy:number}[] = [];
  for (const p of actual) {
    const q = basis.find(q => q.kind === p.kind);
    if (!q || p.orientationDeg !== q.orientationDeg) return false;
    offsets.push({dx:p.x-q.x,dy:p.y-q.y});
  }
  if (reason === "TRANSLATED_NOT_MIRRORED") {
    const first = offsets[0];
    return !!first && (first.dx !== 0 || first.dy !== 0) &&
      offsets.every(o => o.dx === first.dx && o.dy === first.dy);
  }
  const moved = offsets.filter(o => o.dx !== 0 || o.dy !== 0);
  if (moved.length !== 1) return false;
  const {dx,dy} = moved[0]!;
  return m.axis.kind === "VERTICAL" ? dy === 0 :
    m.axis.kind === "HORIZONTAL" ? dx === 0 :
    m.axis.kind === "DIAGONAL_MAIN" ? dx + dy === 0 : dx - dy === 0;
}

export function parseMaxAdventureBundle(raw: unknown): MaxAdventureBundle {
  const b = BundleSchema.parse(raw);
  const a = b.adventure;
  requireContent(a.id === "adv.max.symmetry_core" && a.protagonistCharacterId === "char.max", "identidad");
  requireContent(a.entryNodeId === "N1" && a.closureNodeId === "N5", "entrada o cierre");
  requireContent(a.nodes.length === 5 && new Set(a.nodes.map(n => n.id)).size === 5, "nodos");
  const nodes = new Map(a.nodes.map(n => [n.id, n]));
  const first = nodes.get("N1"), last = nodes.get("N5");
  requireContent(first?.nodeKind === "VIDEO_STAGE" && first.nextNodeId === "N2" &&
    first.exposeCompetencyId === b.competency.id && last?.nodeKind === "CLOSURE_STAGE", "exposición/cierre");
  requireContent(b.competency.id === "comp.logizei.axial_reflection" &&
    b.competency.primarySpecialtyId === "spec.logizei" &&
    b.competency.masteryPolicyId === b.masteryPolicy.id &&
    sameMembers(b.competency.allowedActivityFamilies, ["F1", "F2", "F5"]), "competencia");
  requireContent(b.masteryPolicy.comprehension.allowedAssistance.every(x => x !== "A2") &&
    b.masteryPolicy.comprehension.allowedAssistance.includes("A0") &&
    b.masteryPolicy.consolidation.requireTrueTransferA0, "política de autonomía");
  const evolution = b.evolutionPolicies[0]!;
  requireContent(evolution.characterId === "char.max" && evolution.fromFormTier === 1 &&
    evolution.toFormTier === 2 && evolution.requiredCompetencies.length === 1 &&
    evolution.requiredCompetencies[0]?.competencyId === b.competency.id &&
    evolution.requiredCompetencies[0]?.minStage === "CONSOLIDATED" &&
    evolution.requiredCompetencies[0]?.requireTransferVerified &&
    evolution.characterBondRequirement.requiredSignatureCompetencyIds.includes(b.competency.id) &&
    sameMembers(evolution.grantedCapabilityIds, ["cap.max.composite_pattern_reveal"]), "política de evolución");

  const byId = new Map(b.variants.map(v => [v.id, v]));
  requireContent(byId.size === b.variants.length, "IDs de variante duplicados");
  const seen = new Set<string>(), groups = new Set<string>(), shapes = new Set<string>();
  const rules = [
    {id:"N2", next:"N3", family:"F2", families:["F2"], role:"COMPREHENSION", mode:"DIAGNOSTIC_MULTI_SEAL"},
    {id:"N3", next:"N4", family:"F1", families:["F1"], role:"APPLICATION", mode:"CONSTRUCT_MIRROR"},
    {id:"N4", next:"N5", family:"F5", families:["F2","F5"], role:"TRUE_TRANSFER", mode:"RESONATOR_EQUILIBRIUM"},
  ] as const;
  requireContent(sameMembers(Object.keys(b.nodeActivityFamilies), ["N2","N3","N4"]), "familias de nodos");
  for (const rule of rules) {
    const node = nodes.get(rule.id);
    requireContent(node?.nodeKind === "CHALLENGE_STAGE" && node.nextNodeId === rule.next &&
      node.competencyId === b.competency.id, "enlace de " + rule.id);
    requireContent(sameMembers(b.nodeActivityFamilies[rule.id] ?? [], [...rule.families]), "familia de " + rule.id);
    requireContent(node.variantPoolIds.length >= 5 && node.variantPoolIds.length <= 6, "tamaño del banco " + rule.id);
    const required = b.storyRoute[rule.id];
    requireContent(new Set(required).size === required.length && required.every(id => node.variantPoolIds.includes(id)), "recorrido " + rule.id);
    for (const id of node.variantPoolIds) {
      const v = byId.get(id);
      requireContent(v && !seen.has(id) && !groups.has(v.semanticGroup) &&
        v.challengeId === node.challengeId && v.competencyId === node.competencyId &&
        v.activityFamily === rule.family && v.intendedRole === rule.role &&
        v.mechanic.mechanicType === "R1_AXIAL_SYMMETRY" && v.mechanic.subMode === rule.mode,
        "variante " + id);
      seen.add(id); groups.add(v.semanticGroup);
      const m = v.mechanic;
      requireContent(m.lockedReferencePieces.length >= 3 && cellsAreValid(m, m.lockedReferencePieces), "referencias " + id);
      const shape = computeAxialSemanticHash({...m, subMode:"CONSTRUCT_MIRROR"});
      requireContent(!shapes.has(shape), "geometría repetida " + id); shapes.add(shape);
      if (rule.mode === "DIAGNOSTIC_MULTI_SEAL") {
        const boards = b.diagnosticBoards[id] ?? [];
        requireContent(!v.isDerivableTemplate && !m.preplacedMutablePieces.length &&
          m.diagnosticSeals.length === 3 && boards.length === 3 &&
          sameMembers(boards.map(s => s.sealId), m.diagnosticSeals.map(s => s.sealId)) &&
          m.diagnosticSeals.filter(s => s.isSymmetricValid).length === 1 &&
          sameMembers(m.diagnosticSeals.map(s => s.defectReason), ["NONE","DISTANCE_ERROR","TRANSLATED_NOT_MIRRORED"]),
          "sellos " + id);
        const exactSeal = boards.find(s => m.diagnosticSeals.some(label =>
          label.sealId === s.sealId && label.isSymmetricValid))!;
        for (const seal of boards) {
          const label = m.diagnosticSeals.find(s => s.sealId === seal.sealId)!;
          requireContent(cellsAreValid(m, [...m.lockedReferencePieces, ...seal.pieces]), "celdas del sello");
          const result = evaluateAxialSymmetryR1({...m,subMode:"CONSTRUCT_MIRROR",diagnosticSeals:[]},
            {placedMutablePieces:seal.pieces});
          requireContent((result.outcomeBand === "SATISFIED") === label.isSymmetricValid &&
            (label.defectReason === "NONE") === label.isSymmetricValid, "etiqueta geométrica " + id);
          if (label.defectReason !== "NONE") {
            requireContent(matchesDiagnosticDefect(m, m.lockedReferencePieces, exactSeal.pieces,
              seal.pieces, label.defectReason), "motivo geométrico " + id);
          }
          if (label.defectReason === "DISTANCE_ERROR") {
            const moved = seal.pieces.find(p => !exactSeal.pieces.some(q =>
              p.x === q.x && p.y === q.y && p.kind === q.kind && p.orientationDeg === q.orientationDeg));
            const target = m.requiredDiscordantPiece;
            requireContent(moved && target && target.sealId === seal.sealId &&
              target.x === moved.x && target.y === moved.y, "pieza discordante " + id);
          }
        }
      } else {
        const solution = b.solutions[id] ?? [];
        requireContent(!m.diagnosticSeals.length && solution.length === m.lockedReferencePieces.length &&
          evaluateAxialSymmetryR1(m,{placedMutablePieces:solution}).outcomeBand === "SATISFIED",
          "solución " + id);
        if (rule.mode === "RESONATOR_EQUILIBRIUM") {
          const initial = m.preplacedMutablePieces;
          requireContent(!v.isDerivableTemplate && cellsAreValid(m, [...m.lockedReferencePieces, ...initial]) &&
            initial.some(p => p.kind === "CORRUPTED_SHARD") &&
            initial.some(p => p.kind !== "CORRUPTED_SHARD") &&
            initial.length < solution.length &&
            evaluateAxialSymmetryR1(m,{placedMutablePieces:initial}).outcomeBand !== "SATISFIED",
            "reparación real " + id);
        } else {
          requireContent(m.preplacedMutablePieces.length === 0, "construcción inicial " + id);
        }
      }
    }
  }
  requireContent(seen.size === byId.size, "variantes sin nodo");
  requireContent(sameMembers(Object.keys(b.diagnosticBoards), b.variants.filter(v => v.intendedRole === "COMPREHENSION").map(v => v.id)) &&
    sameMembers(Object.keys(b.solutions), b.variants.filter(v => v.intendedRole !== "COMPREHENSION").map(v => v.id)), "tablas de contenido");
  return b;
}

export async function loadMaxAdventureBundle(): Promise<MaxAdventureBundle> {
  const response = await fetch("/content/max-adventure.alpha.json");
  if (!response.ok) throw new Error("No se pudo cargar la aventura de Max");
  return parseMaxAdventureBundle(await response.json());
}
