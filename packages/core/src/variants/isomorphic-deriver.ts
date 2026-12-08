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
  const sortedRefs = [...params.lockedReferencePieces]
    .sort((a, b) => a.x - b.x || a.y - b.y)
    .map((p) => `${p.x},${p.y}:${p.kind}:${p.orientationDeg}`)
    .join("|");
  const axisTag =
    params.axis.kind === "VERTICAL"
      ? `V:${params.axis.x}`
      : params.axis.kind === "HORIZONTAL"
      ? `H:${params.axis.y}`
      : `${params.axis.kind}:${params.axis.originX},${params.axis.originY}`;
  return `${params.subMode}#${axisTag}#${sortedRefs}`;
}

export function deriveVerifiedIsomorphicVariant(
  templateVariant: ChallengeVariant,
  seedIndex: number,
  excludedSemanticGroups: Set<string>
): ChallengeVariant | null {
  if (templateVariant.mechanic.mechanicType !== "R1_AXIAL_SYMMETRY") {
    return null;
  }
  const base = templateVariant.mechanic;
  if (base.subMode === "DIAGNOSTIC_MULTI_SEAL") {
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
    const candidate = candidateOffsets[(seedIndex + step) % candidateOffsets.length]!;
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

    const semanticHash = `derived_${computeAxialSemanticHash(candidateParams)}`;
    if (excludedSemanticGroups.has(semanticHash)) continue;

    const cleanIndex = seedIndex + step + 1;
    return {
      ...templateVariant,
      id: `${templateVariant.id}_iso_${cleanIndex}`,
      semanticGroup: semanticHash,
      mechanic: candidateParams,
    };
  }

  return null;
}
