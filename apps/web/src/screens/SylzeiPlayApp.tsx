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
    <main className="play-main">
      {screen !== "UX_01_ENTRY" && (
        <header className="play-bar">
          <p>
            <strong>Sylzei Play</strong> · Mi Universo Sylzei ({activeSlot})
          </p>
          <div className="play-actions">
            <button type="button" className="button button--ghost button--compact" onClick={() => setScreen("UX_03_NEXO_HUB")}>
              Nexo del Saber
            </button>
            <button type="button" className="button button--ghost button--compact" onClick={() => setScreen("UX_02_SLOTS")}>
              Cambiar partida
            </button>
          </div>
        </header>
      )}

      {screen === "UX_01_ENTRY" && (
        <section className="play-hero">
          <p className="eyebrow">Sylzei Play</p>
          <h1 className="play-heading">El Nexo del Saber</h1>
          <p>Aprender activa la energía; consolidar y demostrar conocimiento transforma al Sylzei.</p>
          <button
            type="button"
            className="button button--primary button--large"
            onClick={() => setScreen("UX_02_SLOTS")}
          >
            Entrar al Nexo del Saber
          </button>
        </section>
      )}

      {screen === "UX_02_SLOTS" && (
        <section className="panel">
          <h2 className="play-heading">Elige tu emblema de travesía (3 partidas locales sin datos personales)</h2>
          <div className="choice-grid">
            {(["slot_1", "slot_2", "slot_3"] as const).map((slot, idx) => (
              <button
                key={slot}
                type="button"
                className="choice-card"
                onClick={() => {
                  setActiveSlot(slot);
                  setScreen("UX_03_NEXO_HUB");
                }}
              >
                Partida {idx + 1} ({["Espiral", "Cometa", "Cristal"][idx]})
              </button>
            ))}
          </div>
        </section>
      )}

      {screen === "UX_03_NEXO_HUB" && (
        <section className="panel">
          <h2 className="play-heading">Mi Universo Sylzei — Nexo del Saber</h2>
          <div className="choice-grid">
            <button
              type="button"
              className="choice-card choice-card--hub"
              onClick={() => {
                setFeedbackBanner("");
                setRevealA2(false);
                setScreen("UX_06_MAX_ADVENTURE");
              }}
            >
              Aventuras: Max y el Núcleo Latente de Simetría
            </button>
            <button
              type="button"
              className="choice-card choice-card--hub"
              onClick={() => setScreen("UX_04_MIS_SYLZEI")}
            >
              Mis Sylzei (Formas, Capacidades y Manifestaciones)
            </button>
            <button
              type="button"
              className="choice-card choice-card--hub"
              onClick={() => {
                setFeedbackBanner("");
                setScreen("UX_10_NOVA_FIXTURE");
              }}
            >
              Validación Técnica R2: Relé de Nova (Techzei)
            </button>
          </div>
        </section>
      )}

      {screen === "UX_04_MIS_SYLZEI" && (
        <section className="panel">
          <h2 className="play-heading">Mis Sylzei — Max (Logizei)</h2>
          <p>Referencia canónica Nivel I: SYL-MAX-05 · Nivel II: SYL-MAX-06 (Operadores + − × ÷ latentes hasta acreditar aritmética).</p>
        </section>
      )}

      {screen === "UX_06_MAX_ADVENTURE" && (
        <section className="panel">
          <h2 className="play-heading">Max en el Campo de los Ensayos — Núcleo Latente de Simetría</h2>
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
          {feedbackBanner && <div className="feedback feedback--primary">{feedbackBanner}</div>}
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
        <section className="panel">
          {feedbackBanner && <div className="feedback feedback--accent">{feedbackBanner}</div>}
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
