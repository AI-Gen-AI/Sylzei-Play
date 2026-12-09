import type {
  AxialSymmetryParams,
  GridPiece,
  PieceOrientation,
  SymmetryAxis,
} from "@sylzei/content-schemas";
import type { RubricEvaluationResult } from "../contracts.js";

function cellKey(x: number, y: number): string {
  return `${x}:${y}`;
}

export function reflectOrientationAcrossAxis(
  deg: PieceOrientation,
  axis: SymmetryAxis
): PieceOrientation {
  const num = Number(deg) as 0 | 90 | 180 | 270;
  let reflected = num;
  if (axis.kind === "VERTICAL") {
    // 0 (up) -> 0, 180 (down) -> 180, 90 (right) <-> 270 (left)
    if (num === 90) reflected = 270;
    else if (num === 270) reflected = 90;
  } else if (axis.kind === "HORIZONTAL") {
    // 0 (up) <-> 180 (down), 90 -> 90, 270 -> 270
    if (num === 0) reflected = 180;
    else if (num === 180) reflected = 0;
  } else if (axis.kind === "DIAGONAL_MAIN") {
    // Swaps +X (90) <-> +Y (180), -X (270) <-> -Y (0)
    if (num === 0) reflected = 270;
    else if (num === 270) reflected = 0;
    else if (num === 90) reflected = 180;
    else if (num === 180) reflected = 90;
  } else if (axis.kind === "DIAGONAL_ANTI") {
    // Swaps +X (90) <-> -Y (0), -X (270) <-> +Y (180)
    if (num === 0) reflected = 90;
    else if (num === 90) reflected = 0;
    else if (num === 180) reflected = 270;
    else if (num === 270) reflected = 180;
  }
  return String(reflected) as PieceOrientation;
}

export function reflectPieceAcrossAxis(
  piece: GridPiece,
  axis: SymmetryAxis
): { x: number; y: number; orientationDeg: PieceOrientation } {
  if (axis.kind === "VERTICAL") {
    return {
      x: 2 * axis.x - piece.x,
      y: piece.y,
      orientationDeg: reflectOrientationAcrossAxis(piece.orientationDeg, axis),
    };
  }
  if (axis.kind === "HORIZONTAL") {
    return {
      x: piece.x,
      y: 2 * axis.y - piece.y,
      orientationDeg: reflectOrientationAcrossAxis(piece.orientationDeg, axis),
    };
  }
  if (axis.kind === "DIAGONAL_MAIN") {
    const dx = piece.x - axis.originX;
    const dy = piece.y - axis.originY;
    return {
      x: axis.originX + dy,
      y: axis.originY + dx,
      orientationDeg: reflectOrientationAcrossAxis(piece.orientationDeg, axis),
    };
  }
  const dx = piece.x - axis.originX;
  const dy = piece.y - axis.originY;
  return {
    x: axis.originX - dy,
    y: axis.originY - dx,
    orientationDeg: reflectOrientationAcrossAxis(piece.orientationDeg, axis),
  };
}

export function computeExpectedMirroredPieces(params: AxialSymmetryParams): GridPiece[] {
  return params.lockedReferencePieces.map((ref) => {
    const reflected = reflectPieceAcrossAxis(ref, params.axis);
    return {
      x: reflected.x,
      y: reflected.y,
      kind: ref.kind,
      orientationDeg: reflected.orientationDeg,
    };
  });
}

export function evaluateAxialSymmetryR1(
  params: AxialSymmetryParams,
  response: { placedMutablePieces: GridPiece[]; selectedValidSealIds?: string[]; selectedDiscordantPiece?: { sealId: string; x: number; y: number } }
): RubricEvaluationResult {
  if (params.subMode === "DIAGNOSTIC_MULTI_SEAL") {
    const expectedIds = new Set(
      params.diagnosticSeals.filter((s) => s.isSymmetricValid).map((s) => s.sealId)
    );
    const chosenIds = new Set(response.selectedValidSealIds ?? []);

    if (expectedIds.size === 0 || params.diagnosticSeals.length < 3) {
      return {
        outcomeBand: "INSUFFICIENT",
        criteriaSatisfied: [],
        diagnosticCodes: ["INVALID_DIAGNOSTIC_CONFIG"],
      };
    }

    let missingValid = 0;
    let falsePositives = 0;
    for (const id of expectedIds) {
      if (!chosenIds.has(id)) missingValid += 1;
    }
    for (const id of chosenIds) {
      if (!expectedIds.has(id)) falsePositives += 1;
    }

    if (missingValid === 0 && falsePositives === 0) {
      const target = params.requiredDiscordantPiece;
      const chosen = response.selectedDiscordantPiece;
      if (target && (!chosen || chosen.sealId !== target.sealId || chosen.x !== target.x || chosen.y !== target.y)) {
        return {
          outcomeBand: "PARTIAL",
          criteriaSatisfied: ["MULTI_SEAL_RECOGNITION_EXACT", "REJECTED_NON_MIRROR_DEFECTS"],
          diagnosticCodes: ["DISCORDANT_PIECE_NOT_IDENTIFIED"],
        };
      }
      return {
        outcomeBand: "SATISFIED",
        criteriaSatisfied: ["MULTI_SEAL_RECOGNITION_EXACT", "REJECTED_NON_MIRROR_DEFECTS",
          ...(target ? ["DISCORDANT_PIECE_IDENTIFIED"] : [])],
        diagnosticCodes: [],
      };
    }

    return {
      outcomeBand: chosenIds.size > 0 && falsePositives === 0 ? "PARTIAL" : "INSUFFICIENT",
      criteriaSatisfied: falsePositives === 0 && chosenIds.size > 0 ? ["NO_FALSE_SYMMETRY_SELECTED"] : [],
      diagnosticCodes: [
        ...(missingValid > 0 ? ["MISSED_VALID_SYMMETRIC_SEAL"] : []),
        ...(falsePositives > 0 ? ["SELECTED_ASYMMETRIC_OR_TRANSLATED_SEAL"] : []),
      ],
    };
  }

  const lockedCells = new Set(params.lockedReferencePieces.map((p) => cellKey(p.x, p.y)));
  // Empty or duplicate reference geometry cannot establish a learning outcome.
  if (
    lockedCells.size === 0 ||
    lockedCells.size !== params.lockedReferencePieces.length ||
    params.lockedReferencePieces.some(p =>
      !Number.isInteger(p.x) || !Number.isInteger(p.y) ||
      p.x < 0 || p.x >= params.gridWidth || p.y < 0 || p.y >= params.gridHeight
    )
  ) {
    return {
      outcomeBand: "INSUFFICIENT",
      criteriaSatisfied: [],
      diagnosticCodes: ["UNSOLVABLE_VARIANT_GEOMETRY"],
    };
  }

  const placedMap = new Map<string, GridPiece>();
  const diagnosticCodes = new Set<string>();

  for (const piece of response.placedMutablePieces) {
    if (
      !Number.isInteger(piece.x) ||
      !Number.isInteger(piece.y) ||
      piece.x < 0 ||
      piece.x >= params.gridWidth ||
      piece.y < 0 ||
      piece.y >= params.gridHeight
    ) {
      diagnosticCodes.add("OUT_OF_BOUNDS");
      continue;
    }
    const key = cellKey(piece.x, piece.y);
    if (lockedCells.has(key)) {
      diagnosticCodes.add("OVERLAPS_LOCKED_REFERENCE");
      continue;
    }
    if (placedMap.has(key)) {
      diagnosticCodes.add("DUPLICATE_COORDINATE");
      continue;
    }
    placedMap.set(key, piece);
  }

  const expectedPieces = computeExpectedMirroredPieces(params);
  const expectedMap = new Map<string, GridPiece>();
  for (const exp of expectedPieces) {
    if (
      !Number.isInteger(exp.x) ||
      !Number.isInteger(exp.y) ||
      exp.x < 0 ||
      exp.x >= params.gridWidth ||
      exp.y < 0 ||
      exp.y >= params.gridHeight
    ) {
      return {
        outcomeBand: "INSUFFICIENT",
        criteriaSatisfied: [],
        diagnosticCodes: ["UNSOLVABLE_VARIANT_GEOMETRY"],
      };
    }
    expectedMap.set(cellKey(exp.x, exp.y), exp);
  }

  let missingCount = 0;
  let kindMismatchCount = 0;
  let orientationMismatchCount = 0;

  for (const [key, exp] of expectedMap.entries()) {
    const actual = placedMap.get(key);
    if (!actual) {
      missingCount += 1;
      continue;
    }
    if (actual.kind !== exp.kind) {
      kindMismatchCount += 1;
    }
    if (actual.orientationDeg !== exp.orientationDeg) {
      orientationMismatchCount += 1;
    }
  }

  let extraneousCount = 0;
  let unremovedCorruptedShard = false;
  for (const [key, actual] of placedMap.entries()) {
    if (!expectedMap.has(key)) {
      extraneousCount += 1;
      if (actual.kind === "CORRUPTED_SHARD") {
        unremovedCorruptedShard = true;
      }
    }
  }

  if (missingCount > 0) diagnosticCodes.add("MISSING_REFLECTED_PIECE");
  if (extraneousCount > 0) diagnosticCodes.add("EXTRANEOUS_PIECE_PRESENT");
  if (unremovedCorruptedShard) diagnosticCodes.add("CORRUPTED_SHARD_NOT_REMOVED");
  if (kindMismatchCount > 0) diagnosticCodes.add("PIECE_KIND_MISMATCH");
  if (orientationMismatchCount > 0) diagnosticCodes.add("ORIENTATION_MISMATCH");

  const criteriaSatisfied: string[] = [];
  if (!diagnosticCodes.has("DUPLICATE_COORDINATE") && !diagnosticCodes.has("OUT_OF_BOUNDS")) {
    criteriaSatisfied.push("VALID_SPATIAL_PLACEMENT");
  }
  if (missingCount === 0 && extraneousCount === 0) {
    criteriaSatisfied.push("EXACT_COORDINATE_BIJECTION");
  }
  if (kindMismatchCount === 0 && missingCount === 0) {
    criteriaSatisfied.push("ELEMENT_CORRESPONDENCE");
  }
  if (orientationMismatchCount === 0 && missingCount === 0) {
    criteriaSatisfied.push("REFLECTED_ORIENTATION");
  }
  if (params.subMode === "RESONATOR_EQUILIBRIUM" && !unremovedCorruptedShard && extraneousCount === 0) {
    criteriaSatisfied.push("DISCORDANT_NODE_PURGED");
  }

  if (diagnosticCodes.size === 0) {
    return {
      outcomeBand: "SATISFIED",
      criteriaSatisfied,
      diagnosticCodes: [],
    };
  }

  const matchedPositions = expectedMap.size - missingCount;
  const outcomeBand = matchedPositions > 0 && extraneousCount <= 1 ? "PARTIAL" : "INSUFFICIENT";

  return {
    outcomeBand,
    criteriaSatisfied,
    diagnosticCodes: Array.from(diagnosticCodes),
  };
}
