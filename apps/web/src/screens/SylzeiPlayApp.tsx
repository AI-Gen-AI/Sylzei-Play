import React, { useRef, useState } from "react";
import type { AxialSymmetryParams, CausalDagParams, SaveSlot, SlotId } from "@sylzei/content-schemas";
import { evaluateAxialSymmetryR1, evaluateCausalDagR2 } from "@sylzei/core";
import { AxialGlyphCanvas } from "../mechanics/AxialGlyphCanvas.js";
import { CausalRelayCanvas } from "../mechanics/CausalRelayCanvas.js";
import { PersistentVideoStage } from "../media/PersistentVideoStage.js";
import { ImmersiveBackdrop } from "../components/ImmersiveBackdrop.js";
import { MisSylzeiCollection } from "../components/MisSylzeiCollection.js";
import { ENVIRONMENT_ART } from "../content/media.js";
import { activateSlot, db, requestPersistentStorage } from "../storage/db.js";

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

const SLOT_IDS = ["slot_1", "slot_2", "slot_3"] as const;
const SLOT_EMBLEMS = ["SPIRAL", "COMET", "CRYSTAL"] as const;
const EMBLEM_NAMES: Record<SaveSlot["emblemId"], string> = {
  SPIRAL: "Espiral", COMET: "Cometa", CRYSTAL: "Cristal",
  STAR: "Estrella", LEAF: "Hoja", FEATHER: "Pluma",
};

interface StationButtonProps {
  label: string;
  title: string;
  description: string;
  onSelect: () => void;
}

const StationButton: React.FC<StationButtonProps> = ({ label, title, description, onSelect }) => (
  <button type="button" className="station-card" onClick={onSelect}>
    <span className="station-card__label">{label}</span>
    <span className="station-card__title">{title}</span>
    <span className="station-card__text">{description}</span>
  </button>
);

export const SylzeiPlayApp: React.FC = () => {
  const [screen, setScreen] = useState<ScreenId>("UX_01_ENTRY");
  const [activeSave, setActiveSave] = useState<SaveSlot | null>(null);
  const [savedSlots, setSavedSlots] = useState<SaveSlot[]>([]);
  const [slotsLoaded, setSlotsLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const [storageError, setStorageError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [revealA2, setRevealA2] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<string>("");

  async function openSlots(askPermission = false) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActiveSave(null);
    setSlotsLoaded(false);
    setStorageError("");
    setFeedbackBanner("");
    setRevealA2(false);
    setScreen("UX_02_SLOTS");
    if (askPermission) {
      void requestPersistentStorage().then(result => {
        setStorageNotice(result === "GRANTED" ? "" :
          "Las partidas se guardan en este navegador. El navegador podría borrar los datos si necesita espacio.");
      });
    }
    try {
      setSavedSlots(await db.saveSlots.toArray());
      setSlotsLoaded(true);
    } catch {
      setStorageError("No se pueden leer las partidas locales. Revisa el almacenamiento del navegador y vuelve a intentarlo.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function chooseSlot(slotId: SlotId, emblemId: SaveSlot["emblemId"]) {
    if (busyRef.current || !slotsLoaded) return;
    busyRef.current = true;
    setBusy(true);
    setStorageError("");
    try {
      const saved = await activateSlot(slotId, emblemId, new Date().toISOString());
      setActiveSave(saved);
      setScreen("UX_03_NEXO_HUB");
    } catch {
      setStorageError("No se ha podido guardar la partida. No se ha iniciado ninguna travesía. Inténtalo de nuevo.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function togglePreference(key: "audioMuted" | "subtitlesEnabled") {
    if (!activeSave || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setStorageError("");
    try {
      const slotId = activeSave.slotId;
      const saved = await db.transaction("rw", db.saveSlots, async () => {
        const previous = await db.saveSlots.get(slotId);
        if (!previous) throw new Error("Missing save");
        const next = { ...previous, [key]: !previous[key] };
        await db.saveSlots.put(next);
        return next;
      });
      setActiveSave(saved);
    } catch {
      setStorageError("No se ha podido guardar la preferencia. Tu configuración anterior se mantiene.");
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }


  return (
    <main className="play-main">
      {screen !== "UX_01_ENTRY" && (
        <header className="play-bar">
          <p>
            <strong>Sylzei Play</strong> · Mi Universo Sylzei{activeSave ? " · " + EMBLEM_NAMES[activeSave.emblemId] : ""}
          </p>
          {activeSave && (
            <div className="play-actions">
              <button type="button" disabled={busy} className="button button--ghost button--compact" onClick={() => setScreen("UX_03_NEXO_HUB")}>
                Nexo del Saber
              </button>
              <button type="button" disabled={busy} className="button button--ghost button--compact" onClick={() => void openSlots()}>
                Cambiar partida
              </button>
            </div>
          )}
        </header>
      )}

      {screen === "UX_01_ENTRY" && (
        <section className="play-entry" aria-labelledby="play-entry-title">
          <ImmersiveBackdrop src={ENVIRONMENT_ART.granArbol} variant="hero" priority />
          <div className="immersive-content play-entry__content">
            <p className="eyebrow">Sylzei Play</p>
            <h1 id="play-entry-title" className="play-heading">
              El Nexo del Saber
            </h1>
            <p className="play-entry__lede">
              Aprender activa la energía; consolidar y demostrar conocimiento transforma al Sylzei.
            </p>
            <button
              type="button"
              className="button button--primary button--large"
              onClick={() => void openSlots(true)}
            >
              Entrar al Nexo del Saber
            </button>
          </div>
        </section>
      )}

      {screen === "UX_02_SLOTS" && (
        <section className="play-stage" aria-labelledby="slots-title">
          <ImmersiveBackdrop src={ENVIRONMENT_ART.llanuras} />
          <div className="immersive-content play-stage__content">
            <h1 id="slots-title" className="play-heading">
              Elige tu emblema de travesía (3 partidas locales sin datos personales)
            </h1>
            {storageNotice && <p className="feedback" role="status">{storageNotice}</p>}
            {storageError && <p className="feedback" role="alert">{storageError}</p>}
            {busy && <p role="status">Abriendo las partidas locales…</p>}
            {!slotsLoaded && !busy && (
              <button type="button" className="button button--primary" onClick={() => void openSlots()}>Reintentar</button>
            )}
            {slotsLoaded && (
              <div className="choice-grid">
                {SLOT_IDS.map((slot, idx) => {
                  const existing = savedSlots.find(saved => saved.slotId === slot);
                  const emblem = existing?.emblemId ?? SLOT_EMBLEMS[idx]!;
                  return (
                    <button
                      key={slot}
                      type="button"
                      disabled={busy}
                      className="choice-card"
                      onClick={() => void chooseSlot(slot, emblem)}
                    >
                      {existing ? "Continuar" : "Nueva travesía"} · {EMBLEM_NAMES[emblem]}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {screen === "UX_03_NEXO_HUB" && (
        <section className="play-stage play-stage--hub" aria-labelledby="hub-title">
          <ImmersiveBackdrop src={ENVIRONMENT_ART.nexo} />
          <div className="immersive-content play-stage__content">
            <p className="eyebrow">Mi Universo Sylzei</p>
            <h1 id="hub-title" className="play-heading">
              Nexo del Saber
            </h1>
            <p className="feedback">Vista previa interna: las partidas y preferencias se guardan localmente. Los retos aún no guardan aprendizaje ni conceden evolución.</p>
            {storageNotice && <p className="feedback" role="status">{storageNotice}</p>}
            {storageError && <p className="feedback" role="alert">{storageError}</p>}
            {activeSave && (
              <div className="play-actions" aria-label="Preferencias de esta partida">
                <button type="button" className="button button--ghost" disabled={busy} aria-pressed={activeSave.audioMuted} onClick={() => void togglePreference("audioMuted")}>
                  {activeSave.audioMuted ? "Audio silenciado" : "Audio activado"}
                </button>
                <button type="button" className="button button--ghost" disabled={busy} aria-pressed={activeSave.subtitlesEnabled} onClick={() => void togglePreference("subtitlesEnabled")}>
                  {activeSave.subtitlesEnabled ? "Subtítulos activados" : "Subtítulos desactivados"}
                </button>
              </div>
            )}
            <div className="station-grid">
              <StationButton
                label="Estación I · Aventuras"
                title="Aventuras: Max y el Núcleo Latente de Simetría"
                description="Completa la simetría del núcleo en el Campo de los Ensayos."
                onSelect={() => {
                  setFeedbackBanner("");
                  setRevealA2(false);
                  setScreen("UX_06_MAX_ADVENTURE");
                }}
              />
              <StationButton
                label="Estación II · Mis Sylzei"
                title="Mis Sylzei (Formas, Capacidades y Manifestaciones)"
                description="Revisa las formas de Max y Nova. Ver una forma no concede progreso."
                onSelect={() => setScreen("UX_04_MIS_SYLZEI")}
              />
              <StationButton
                label="Estación III · Relé de Nova"
                title="Validación Técnica R2: Relé de Nova (Techzei)"
                description="Ordena las dependencias del relé causal de Nova."
                onSelect={() => {
                  setFeedbackBanner("");
                  setScreen("UX_10_NOVA_FIXTURE");
                }}
              />
            </div>
          </div>
        </section>
      )}

      {screen === "UX_04_MIS_SYLZEI" && (
        <MisSylzeiCollection onBackToHub={() => setScreen("UX_03_NEXO_HUB")} />
      )}

      {screen === "UX_06_MAX_ADVENTURE" && (
        <section className="play-stage play-stage--challenge" aria-labelledby="challenge-title">
          <ImmersiveBackdrop src={ENVIRONMENT_ART.campoEnsayos} />
          <div className="immersive-content play-stage__content">
            <p className="eyebrow">Max · Logizei</p>
            <h1 id="challenge-title" className="play-heading">
              Max en el Campo de los Ensayos — Núcleo Latente de Simetría
            </h1>
            <p>Reto de demostración: todavía no guarda resultados de aprendizaje ni activa evolución.</p>
            <PersistentVideoStage
              videoSrc={null}
              posterSrc={ENVIRONMENT_ART.campoEnsayos}
              captionsVttSrc={null}
              subtitlesEnabled={activeSave?.subtitlesEnabled ?? true}
              audioMuted={activeSave?.audioMuted ?? false}
              isActiveStage={false}
              fallbackNarrativeText="Un núcleo orgánico-mineral brilla en una mitad y espera completar sus conexiones simétricas."
              onEnded={() => undefined}
            />
            {feedbackBanner && (
              <div className="feedback feedback--primary" role="status">
                {feedbackBanner}
              </div>
            )}
            <div className="challenge-board">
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
                      : "Aún falta ajustar la simetría. Observa las distancias al eje y vuelve a intentarlo."
                  );
                }}
              />
            </div>
          </div>
        </section>
      )}

      {screen === "UX_10_NOVA_FIXTURE" && (
        <section className="play-stage" aria-labelledby="nova-title">
          <ImmersiveBackdrop src={ENVIRONMENT_ART.ciudadela} />
          <div className="immersive-content play-stage__content">
            <p className="eyebrow">Nova · Techzei</p>
            <h1 id="nova-title" className="play-heading">
              Validación Técnica R2: Relé de Nova (Techzei)
            </h1>
            {feedbackBanner && (
              <div className="feedback feedback--accent" role="status">
                {feedbackBanner}
              </div>
            )}
            <div className="challenge-board">
              <CausalRelayCanvas
                params={SAMPLE_NOVA_DAG}
                onSubmitSequence={(steps) => {
                  const res = evaluateCausalDagR2(SAMPLE_NOVA_DAG, steps);
                  setFeedbackBanner(
                    res.outcomeBand === "SATISFIED"
                      ? "Secuencia causal válida (R2): el relé del Nexo ha quedado conectado."
                      : "Revisa qué pasos deben ocurrir antes de otros y vuelve a intentarlo."
                  );
                }}
              />
            </div>
          </div>
        </section>
      )}
    </main>
  );
};
