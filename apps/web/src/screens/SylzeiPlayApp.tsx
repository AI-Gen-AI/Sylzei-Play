import React, { useState } from "react";
import type { AxialSymmetryParams, CausalDagParams, SlotId } from "@sylzei/content-schemas";
import { evaluateAxialSymmetryR1, evaluateCausalDagR2 } from "@sylzei/core";
import { AxialGlyphCanvas } from "../mechanics/AxialGlyphCanvas.js";
import { CausalRelayCanvas } from "../mechanics/CausalRelayCanvas.js";
import { PersistentVideoStage } from "../media/PersistentVideoStage.js";

type ScreenId =
  | "UX_01_ENTRY"
  | "UX_02_SLOTS"
  | "UX_03_NEXO_HUB"
  | "UX_04_MIS_SYLZEI"
  | "UX_06_MAX_ADVENTURE"
  | "UX_10_NOVA_FIXTURE";

const SAMPLE_MAX_PARAMS: AxialSymmetryParams = {
  mechanicType: "R1_AXIAL_SYMMETRY",
  subMode: "CONSTRUCT_MIRROR",
  gridWidth: 8,
  gridHeight: 6,
  axis: { kind: "VERTICAL", x: 3.5 },
  lockedReferencePieces: [
    { x: 1, y: 1, kind: "CRYSTAL_CYAN", orientationDeg: "0" },
    { x: 2, y: 2, kind: "FILAMENT_GOLD", orientationDeg: "0" },
    { x: 2, y: 4, kind: "CRYSTAL_CYAN", orientationDeg: "0" },
  ],
  preplacedMutablePieces: [],
  diagnosticSeals: [],
  conceptualHintText:
    "Max: Observa cuántos pasos separan cada cristal turquesa y filamento dorado del eje central en el Núcleo Latente.",
};

const SAMPLE_NOVA_DAG: CausalDagParams = {
  mechanicType: "R2_CAUSAL_DAG",
  nodes: [
    { id: "stabilize_core", label: "Estabilizar núcleo" },
    { id: "channel_a", label: "Abrir canal A" },
    { id: "channel_b", label: "Abrir canal B" },
    { id: "calibrate_emitter", label: "Calibrar emisor" },
  ],
  edges: [
    { fromPrecondition: "stabilize_core", toStep: "channel_a" },
    { fromPrecondition: "stabilize_core", toStep: "channel_b" },
    { fromPrecondition: "channel_a", toStep: "calibrate_emitter" },
    { fromPrecondition: "channel_b", toStep: "calibrate_emitter" },
  ],
  requiredTargetSteps: ["stabilize_core", "channel_a", "channel_b", "calibrate_emitter"],
  forbiddenSteps: [],
  conceptualHintText: "Nova: Ningún canal puede abrirse antes de estabilizar el núcleo.",
};

export const SylzeiPlayApp: React.FC = () => {
  const [screen, setScreen] = useState<ScreenId>("UX_01_ENTRY");
  const [activeSlot, setActiveSlot] = useState<SlotId>("slot_1");
  const [revealA2, setRevealA2] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string>("");

  return (
    <main style={{ maxWidth: 960, margin: "0 auto", padding: 24 }}>
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 24,
          borderBottom: "1px solid #1e293b",
          paddingBottom: 12,
        }}
      >
        <div>
          <strong>Sylzei Play</strong> · Mi Universo Sylzei ({activeSlot})
        </div>
        {screen !== "UX_01_ENTRY" && (
          <div style={{ display: "flex", gap: 10 }}>
            <button
              type="button"
              onClick={() => setScreen("UX_03_NEXO_HUB")}
              style={{ minHeight: 44, padding: "8px 14px", borderRadius: 10, cursor: "pointer" }}
            >
              Nexo del Saber
            </button>
            <button
              type="button"
              onClick={() => setScreen("UX_02_SLOTS")}
              style={{ minHeight: 44, padding: "8px 14px", borderRadius: 10, cursor: "pointer" }}
            >
              Cambiar partida
            </button>
          </div>
        )}
      </header>

      {screen === "UX_01_ENTRY" && (
        <section style={{ textAlign: "center", padding: "48px 16px" }}>
          <h1>El Nexo del Saber</h1>
          <p>Aprender activa la energía; consolidar y demostrar conocimiento transforma al Sylzei.</p>
          <button
            type="button"
            onClick={() => setScreen("UX_02_SLOTS")}
            style={{
              minHeight: 60,
              padding: "14px 32px",
              fontSize: 18,
              fontWeight: 700,
              borderRadius: 14,
              border: "none",
              background: "#facc15",
              color: "#0f172a",
              cursor: "pointer",
            }}
          >
            Entrar al Nexo del Saber
          </button>
        </section>
      )}

      {screen === "UX_02_SLOTS" && (
        <section style={{ display: "grid", gap: 16 }}>
          <h2>Elige tu emblema de travesía (3 partidas locales sin datos personales)</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 16 }}>
            {(["slot_1", "slot_2", "slot_3"] as const).map((slot, idx) => (
              <button
                key={slot}
                type="button"
                onClick={() => {
                  setActiveSlot(slot);
                  setScreen("UX_03_NEXO_HUB");
                }}
                style={{
                  minHeight: 110,
                  padding: 20,
                  borderRadius: 16,
                  border: "2px solid #334155",
                  background: "#131c38",
                  color: "#f8fafc",
                  fontSize: 17,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                Partida {idx + 1} ({["Espiral", "Cometa", "Cristal"][idx]})
              </button>
            ))}
          </div>
        </section>
      )}

      {screen === "UX_03_NEXO_HUB" && (
        <section style={{ display: "grid", gap: 16 }}>
          <h2>Mi Universo Sylzei — Nexo del Saber</h2>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14 }}>
            <button
              type="button"
              onClick={() => {
                setFeedbackBanner("");
                setRevealA2(false);
                setScreen("UX_06_MAX_ADVENTURE");
              }}
              style={{ minHeight: 84, borderRadius: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Aventuras: Max y el Núcleo Latente de Simetría
            </button>
            <button
              type="button"
              onClick={() => setScreen("UX_04_MIS_SYLZEI")}
              style={{ minHeight: 84, borderRadius: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Mis Sylzei (Formas, Capacidades y Manifestaciones)
            </button>
            <button
              type="button"
              onClick={() => {
                setFeedbackBanner("");
                setScreen("UX_10_NOVA_FIXTURE");
              }}
              style={{ minHeight: 84, borderRadius: 14, fontWeight: 700, cursor: "pointer" }}
            >
              Validación Técnica R2: Relé de Nova (Techzei)
            </button>
          </div>
        </section>
      )}

      {screen === "UX_04_MIS_SYLZEI" && (
        <section style={{ padding: 20, background: "#131c38", borderRadius: 16 }}>
          <h2>Mis Sylzei — Max (Logizei)</h2>
          <p>Referencia canónica Nivel I: SYL-MAX-05 · Nivel II: SYL-MAX-06 (Operadores + − × ÷ latentes hasta acreditar aritmética).</p>
        </section>
      )}

      {screen === "UX_06_MAX_ADVENTURE" && (
        <section style={{ display: "grid", gap: 16 }}>
          <h2>Max en el Campo de los Ensayos — Núcleo Latente de Simetría</h2>
          <PersistentVideoStage
            videoSrc={null}
            posterSrc="/assets/environments/SYL-LLA-01_Campo_Ensayos.webp"
            captionsVttSrc={null}
            subtitlesEnabled={true}
            audioMuted={false}
            isActiveStage={false}
            fallbackNarrativeText="Un núcleo orgánico-mineral brilla en una mitad y espera completar sus conexiones simétricas."
            onEnded={() => undefined}
          />
          {feedbackBanner && (
            <div style={{ padding: 14, borderRadius: 12, background: "#1e293b", color: "#fde68a" }}>
              {feedbackBanner}
            </div>
          )}
          <AxialGlyphCanvas
            params={SAMPLE_MAX_PARAMS}
            revealSolutionActive={revealA2}
            onRequestConceptualHintA1={() => setFeedbackBanner(SAMPLE_MAX_PARAMS.conceptualHintText)}
            onRequestRevealingHelpA2={async () => {
              setRevealA2(true);
              setFeedbackBanner(
                "Práctica guiada activa (A2): se muestran las posiciones guía. Podrás comprobar tu autonomía en una variante nueva."
              );
            }}
            onSubmitCheck={(pieces) => {
              const res = evaluateAxialSymmetryR1(SAMPLE_MAX_PARAMS, {
                placedMutablePieces: pieces,
              });
              setFeedbackBanner(
                res.outcomeBand === "SATISFIED"
                  ? "¡Equilibrio axial verificado! El Núcleo Latente responde con energía dorada."
                  : `Aún falta ajustar la simetría (${res.diagnosticCodes.join(", ")}).`
              );
            }}
          />
        </section>
      )}

      {screen === "UX_10_NOVA_FIXTURE" && (
        <section style={{ display: "grid", gap: 16 }}>
          {feedbackBanner && (
            <div style={{ padding: 14, borderRadius: 12, background: "#1e293b", color: "#7dd3fc" }}>
              {feedbackBanner}
            </div>
          )}
          <CausalRelayCanvas
            params={SAMPLE_NOVA_DAG}
            onSubmitSequence={(steps) => {
              const res = evaluateCausalDagR2(SAMPLE_NOVA_DAG, steps);
              setFeedbackBanner(
                res.outcomeBand === "SATISFIED"
                  ? "Secuencia causal válida (R2): el relé del Nexo ha quedado conectado."
                  : `Revisa las dependencias del dispositivo (${res.diagnosticCodes.join(", ")}).`
              );
            }}
          />
        </section>
      )}
    </main>
  );
};
