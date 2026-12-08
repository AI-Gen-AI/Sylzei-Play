import React, { useState } from "react";
import type { CausalDagParams } from "@sylzei/content-schemas";

export interface CausalRelayCanvasProps {
  params: CausalDagParams;
  onSubmitSequence: (orderedStepIds: string[]) => void;
}

export const CausalRelayCanvas: React.FC<CausalRelayCanvasProps> = ({
  params,
  onSubmitSequence,
}) => {
  const [selectedOrder, setSelectedOrder] = useState<string[]>([]);
  const [techScanActive, setTechScanActive] = useState(false);

  const toggleStep = (stepId: string) => {
    setSelectedOrder((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId]
    );
  };

  return (
    <div style={{ display: "grid", gap: 14, padding: 16, background: "#111936", borderRadius: 16 }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <strong>Fixture Técnico R2 — Relé de Nova (Techzei)</strong>
        <button
          type="button"
          onClick={() => setTechScanActive((v) => !v)}
          style={{
            minHeight: 56,
            padding: "10px 16px",
            borderRadius: 12,
            border: "2px solid #38bdf8",
            background: techScanActive ? "#38bdf8" : "#0f172a",
            color: techScanActive ? "#0f172a" : "#7dd3fc",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Capacidad de Nova: Tech-Scan (A0)
        </button>
      </div>

      {techScanActive && (
        <div style={{ fontSize: 14, color: "#7dd3fc", background: "#0f172a", padding: 12, borderRadius: 10 }}>
          Dependencias detectadas:{" "}
          {params.edges.map((e) => `${e.fromPrecondition} → ${e.toStep}`).join("  |  ")}
        </div>
      )}

      <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
        {params.nodes.map((node) => {
          const orderIdx = selectedOrder.indexOf(node.id);
          return (
            <button
              key={node.id}
              type="button"
              onClick={() => toggleStep(node.id)}
              style={{
                minHeight: 56,
                padding: "10px 16px",
                borderRadius: 12,
                border: orderIdx >= 0 ? "2px solid #38bdf8" : "1px solid #475569",
                background: orderIdx >= 0 ? "#1e3a8a" : "#0f172a",
                color: "#f8fafc",
                cursor: "pointer",
              }}
            >
              {orderIdx >= 0 ? `[${orderIdx + 1}] ` : ""}
              {node.label}
            </button>
          );
        })}
      </div>

      <div>
        <button
          type="button"
          onClick={() => onSubmitSequence(selectedOrder)}
          style={{
            minHeight: 56,
            padding: "12px 22px",
            borderRadius: 12,
            border: "none",
            background: "#38bdf8",
            color: "#0f172a",
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          Probar secuencia causal
        </button>
      </div>
    </div>
  );
};
