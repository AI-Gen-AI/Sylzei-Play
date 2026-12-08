import React, { useState } from "react";
import type {
  AxialSymmetryParams,
  GridPiece,
  GridPieceKind,
} from "@sylzei/content-schemas";
import { computeExpectedMirroredPieces } from "@sylzei/core";

export interface AxialGlyphCanvasProps {
  params: AxialSymmetryParams;
  revealSolutionActive: boolean;
  onRequestConceptualHintA1: () => void;
  onRequestRevealingHelpA2: () => Promise<void>;
  onSubmitCheck: (placedPieces: GridPiece[]) => void;
}

export const AxialGlyphCanvas: React.FC<AxialGlyphCanvasProps> = ({
  params,
  revealSolutionActive,
  onRequestConceptualHintA1,
  onRequestRevealingHelpA2,
  onSubmitCheck,
}) => {
  const [placedPieces, setPlacedPieces] = useState<GridPiece[]>(
    () => params.preplacedMutablePieces
  );
  const [selectedPaletteKind, setSelectedPaletteKind] =
    useState<GridPieceKind>("CRYSTAL_CYAN");
  const [axisSightActive, setAxisSightActive] = useState(false);

  const lockedSet = new Set(params.lockedReferencePieces.map((p) => `${p.x}:${p.y}`));
  const expectedSolution = revealSolutionActive
    ? computeExpectedMirroredPieces(params)
    : [];
  const expectedSet = new Set(expectedSolution.map((p) => `${p.x}:${p.y}`));

  const handleCellTap = (x: number, y: number) => {
    if (lockedSet.has(`${x}:${y}`)) return;
    setPlacedPieces((prev) => {
      const existingIdx = prev.findIndex((p) => p.x === x && p.y === y);
      if (existingIdx >= 0) {
        return prev.filter((_, i) => i !== existingIdx);
      }
      return [
        ...prev,
        {
          x,
          y,
          kind: selectedPaletteKind,
          orientationDeg: "0",
        },
      ];
    });
  };

  const cellSize = 58;
  const svgWidth = params.gridWidth * cellSize;
  const svgHeight = params.gridHeight * cellSize;

  return (
    <div style={{ display: "grid", gap: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        <button
          type="button"
          onClick={() => setAxisSightActive((v) => !v)}
          style={{
            minHeight: 56,
            padding: "10px 18px",
            borderRadius: 12,
            border: "2px solid #facc15",
            background: axisSightActive ? "#facc15" : "#1e293b",
            color: axisSightActive ? "#0f172a" : "#fde047",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Capacidad de Max: Visión de Patrones (A0)
        </button>

        <button
          type="button"
          onClick={() => setSelectedPaletteKind("CRYSTAL_CYAN")}
          style={{
            minHeight: 56,
            padding: "10px 18px",
            borderRadius: 12,
            border: selectedPaletteKind === "CRYSTAL_CYAN" ? "2px solid #38bdf8" : "1px solid #475569",
            background: "#0f172a",
            color: "#7dd3fc",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Cristal Turquesa (◆)
        </button>

        <button
          type="button"
          onClick={() => setSelectedPaletteKind("FILAMENT_GOLD")}
          style={{
            minHeight: 56,
            padding: "10px 18px",
            borderRadius: 12,
            border: selectedPaletteKind === "FILAMENT_GOLD" ? "2px solid #fbbf24" : "1px solid #475569",
            background: "#0f172a",
            color: "#fde68a",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Filamento Dorado (●)
        </button>
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        role="application"
        aria-label="Tablero del Núcleo Latente de Simetría"
        style={{
          width: "100%",
          maxWidth: 560,
          background: "#131c38",
          borderRadius: 16,
          border: "1px solid #334155",
          touchAction: "manipulation",
        }}
      >
        {Array.from({ length: params.gridHeight }).map((_, y) =>
          Array.from({ length: params.gridWidth }).map((__, x) => {
            const key = `${x}:${y}`;
            const locked = params.lockedReferencePieces.find((p) => p.x === x && p.y === y);
            const mutable = placedPieces.find((p) => p.x === x && p.y === y);
            const isGuide = expectedSet.has(key);

            return (
              <g
                key={key}
                onClick={() => handleCellTap(x, y)}
                style={{ cursor: locked ? "default" : "pointer" }}
              >
                <rect
                  x={x * cellSize + 3}
                  y={y * cellSize + 3}
                  width={cellSize - 6}
                  height={cellSize - 6}
                  rx={10}
                  fill={locked ? "#1e293b" : "#0f172a"}
                  stroke={isGuide ? "#4ade80" : axisSightActive ? "#475569" : "#1e293b"}
                  strokeWidth={isGuide ? 3 : 1.5}
                />
                {locked && (
                  <circle
                    cx={x * cellSize + cellSize / 2}
                    cy={y * cellSize + cellSize / 2}
                    r={15}
                    fill={locked.kind === "CRYSTAL_CYAN" ? "#22d3ee" : "#fbbf24"}
                  />
                )}
                {mutable && (
                  <circle
                    cx={x * cellSize + cellSize / 2}
                    cy={y * cellSize + cellSize / 2}
                    r={15}
                    fill={
                      mutable.kind === "CORRUPTED_SHARD"
                        ? "#ef4444"
                        : mutable.kind === "CRYSTAL_CYAN"
                        ? "#38bdf8"
                        : "#facc15"
                    }
                    stroke="#ffffff"
                    strokeWidth={2}
                  />
                )}
              </g>
            );
          })
        )}

        {params.axis.kind === "VERTICAL" && (
          <line
            x1={(params.axis.x + 0.5) * cellSize}
            y1={6}
            x2={(params.axis.x + 0.5) * cellSize}
            y2={svgHeight - 6}
            stroke="#facc15"
            strokeWidth={axisSightActive ? 5 : 3}
            strokeDasharray="8 6"
          />
        )}
        {params.axis.kind === "HORIZONTAL" && (
          <line
            x1={6}
            y1={(params.axis.y + 0.5) * cellSize}
            x2={svgWidth - 6}
            y2={(params.axis.y + 0.5) * cellSize}
            stroke="#facc15"
            strokeWidth={axisSightActive ? 5 : 3}
            strokeDasharray="8 6"
          />
        )}
      </svg>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
        <button
          type="button"
          onClick={() => onSubmitCheck(placedPieces)}
          style={{
            minHeight: 56,
            padding: "12px 24px",
            borderRadius: 12,
            border: "none",
            background: "#22c55e",
            color: "#052e16",
            fontSize: 16,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Comprobar equilibrio
        </button>

        <button
          type="button"
          onClick={onRequestConceptualHintA1}
          style={{
            minHeight: 56,
            padding: "12px 18px",
            borderRadius: 12,
            border: "1px solid #94a3b8",
            background: "#1e293b",
            color: "#f8fafc",
            cursor: "pointer",
          }}
        >
          Pista de Max (A1)
        </button>

        <button
          type="button"
          onClick={() => {
            void onRequestRevealingHelpA2();
          }}
          style={{
            minHeight: 56,
            padding: "12px 18px",
            borderRadius: 12,
            border: "1px solid #f59e0b",
            background: "#1e293b",
            color: "#fde68a",
            cursor: "pointer",
          }}
        >
          Práctica guiada / Mostrar guía (A2)
        </button>

        <button
          type="button"
          onClick={() => setPlacedPieces(params.preplacedMutablePieces)}
          style={{
            minHeight: 56,
            padding: "12px 18px",
            borderRadius: 12,
            border: "1px solid #475569",
            background: "transparent",
            color: "#cbd5e1",
            cursor: "pointer",
          }}
        >
          Reiniciar piezas
        </button>
      </div>
    </div>
  );
};
