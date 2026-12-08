import type {
  AxialSymmetryParams,
  ChallengeVariant,
  GridPiece,
} from "@sylzei/content-schemas";
import {
  computeExpectedMirroredPieces,
  evaluateAxialSymmetryR1,
} from "../evaluators/r1-axial-symmetry.js";

export function computeAxialSemanticHash(params: AxialSymmetryParams): string {
  // Encode the reasoning geometry relative to the axis, not the board position.
  // A parallel translation and a global crystal/filament permutation are not new skills.
  const axis = params.axis;
  const projected = params.lockedReferencePieces.map(piece => {
    let normal: number, tangent: number;
    switch (axis.kind) {
      case "VERTICAL": normal = piece.x - axis.x; tangent = piece.y; break;
      case "HORIZONTAL": normal = piece.y - axis.y; tangent = piece.x; break;
      case "DIAGONAL_MAIN":
        normal = (piece.x - axis.originX) - (piece.y - axis.originY);
        tangent = piece.x + piece.y; break;
      case "DIAGONAL_ANTI":
        normal = (piece.x - axis.originX) + (piece.y - axis.originY);
        tangent = piece.x - piece.y; break;
    }
    return { normal, tangent, kind: piece.kind, orientation: piece.orientationDeg };
  });
  const minTangent = Math.min(...projected.map(p => p.tangent));
  const encode = (swap: boolean) => projected.map(p => {
    const kind = swap && p.kind === "CRYSTAL_CYAN" ? "FILAMENT_GOLD"
      : swap && p.kind === "FILAMENT_GOLD" ? "CRYSTAL_CYAN" : p.kind;
    return JSON.stringify([p.normal, p.tangent - minTangent, kind, p.orientation]);
  }).sort().join("|");
  const canonical = [encode(false), encode(true)].sort()[0];
  return `${params.subMode}#${axis.kind}#${canonical}`;
}

export function deriveVerifiedIsomorphicVariant(
  templateVariant: ChallengeVariant,
  seedIndex: number,
  excludedSemanticGroups: ReadonlySet<string>,
  excludedVariantIds: ReadonlySet<string> = new Set()
): ChallengeVariant | null {
  if (!Number.isSafeInteger(seedIndex) || seedIndex < 0 ||
      !templateVariant.isDerivableTemplate ||
      templateVariant.intendedRole !== "APPLICATION" ||
      templateVariant.mechanic.mechanicType !== "R1_AXIAL_SYMMETRY") {
    return null;
  }
  const base = templateVariant.mechanic;
  // Repair and diagnostic assets need their own validated fixtures.
  if (base.subMode !== "CONSTRUCT_MIRROR" || base.preplacedMutablePieces.length !== 0) {
    return null;
  }

  const candidateOffsets: Array<{ dx: number; dy: number; swapKind: boolean }> = [
    { dx: 0, dy: 1, swapKind: false },
    { dx: 0, dy: -1, swapKind: false },
    { dx: 0, dy: 0, swapKind: true },
    { dx: 0, dy: 1, swapKind: true },
    { dx: 1, dy: 0, swapKind: false },
    { dx: -1, dy: 0, swapKind: false },
    { dx: 1, dy: 1, swapKind: true },
  ];

  for (let step = 0; step < candidateOffsets.length; step += 1) {
    const candidateIndex = (seedIndex % candidateOffsets.length + step) % candidateOffsets.length;
    const candidate = candidateOffsets[candidateIndex]!;
    const candidateId = `${templateVariant.id}_iso_${candidateIndex + 1}`;
    if (excludedVariantIds.has(candidateId)) continue;
    const transformedRefs: GridPiece[] = base.lockedReferencePieces.map((piece) => ({
      x: piece.x + candidate.dx,
      y: piece.y + candidate.dy,
      kind:
        candidate.swapKind && piece.kind === "CRYSTAL_CYAN"
          ? "FILAMENT_GOLD"
          : candidate.swapKind && piece.kind === "FILAMENT_GOLD"
          ? "CRYSTAL_CYAN"
          : piece.kind,
      orientationDeg: piece.orientationDeg,
    }));

    const refsInBounds = transformedRefs.every(
      (p) => p.x >= 0 && p.x < base.gridWidth && p.y >= 0 && p.y < base.gridHeight
    );
    if (!refsInBounds) continue;

    const candidateParams: AxialSymmetryParams = {
      ...base,
      lockedReferencePieces: transformedRefs,
    };

    const expectedMirror = computeExpectedMirroredPieces(candidateParams);
    const refCellSet = new Set(transformedRefs.map((p) => `${p.x}:${p.y}`));
    const mirrorDisjointAndValid = expectedMirror.every(
      (m) =>
        Number.isInteger(m.x) &&
        Number.isInteger(m.y) &&
        m.x >= 0 &&
        m.x < base.gridWidth &&
        m.y >= 0 &&
        m.y < base.gridHeight &&
        !refCellSet.has(`${m.x}:${m.y}`)
    );
    if (!mirrorDisjointAndValid) continue;

    const selfCheck = evaluateAxialSymmetryR1(candidateParams, {
      placedMutablePieces: expectedMirror,
    });
    if (selfCheck.outcomeBand !== "SATISFIED") continue;

    const candidateHash = computeAxialSemanticHash(candidateParams);
    if (candidateHash === computeAxialSemanticHash(base)) continue;
    const semanticHash = `derived_${candidateHash}`;
    if (excludedSemanticGroups.has(semanticHash)) continue;
    return {
      ...templateVariant,
      id: candidateId,
      semanticGroup: semanticHash,
      isDerivableTemplate: false,
      mechanic: candidateParams,
    };
  }

  return null;
}
