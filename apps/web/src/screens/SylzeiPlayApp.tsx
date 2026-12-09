import React, { useEffect, useRef, useState } from "react";
import type { SaveSlot, SlotId } from "@sylzei/content-schemas";
import { MaxStoryScreen } from "./MaxStoryScreen.js";
import { ExplorationScreen } from "./ExplorationScreen.js";
import { NovaStoryScreen } from "./NovaStoryScreen.js";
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
  | "UX_10_NOVA_FIXTURE"
  | "UX_EXPLORATION";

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
  const [maxDraftDirty,setMaxDraftDirty]=useState(false);
  const [adventureSaving,setAdventureSaving]=useState(false);
  const [pendingLeave,setPendingLeave]=useState<"hub"|"slots"|null>(null);
  const leaveDialog=useRef<HTMLDialogElement>(null);
  const leaveTrigger=useRef<HTMLButtonElement|null>(null);
  useEffect(()=>{
    const dialog=leaveDialog.current;
    if(pendingLeave&&dialog){
      if(!dialog.open)dialog.showModal();
      return()=>{if(dialog.open)dialog.close();};
    }
    const trigger=leaveTrigger.current;
    leaveTrigger.current=null;
    if(trigger?.isConnected&&!trigger.disabled)trigger.focus();
  },[pendingLeave]);
  useEffect(()=>{
    if(screen!=="UX_06_MAX_ADVENTURE"||!maxDraftDirty)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};
    window.addEventListener("beforeunload",warn);
    return()=>window.removeEventListener("beforeunload",warn);
  },[screen,maxDraftDirty]);

  function leave(target:"hub"|"slots"){
    if(busy||adventureSaving)return;
    leaveTrigger.current=null;setPendingLeave(null);setMaxDraftDirty(false);
    if(target==="slots")void openSlots();
    else setScreen("UX_03_NEXO_HUB");
  }
  function requestLeave(target:"hub"|"slots",trigger?:HTMLButtonElement){
    if(busy||adventureSaving||pendingLeave)return;
    if(screen==="UX_06_MAX_ADVENTURE"&&maxDraftDirty){leaveTrigger.current=trigger??null;setPendingLeave(target);}
    else leave(target);
  }

  async function openSlots(askPermission = false) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setActiveSave(null);
    setSlotsLoaded(false);
    setStorageError("");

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
    <main className={"play-main"+(screen==="UX_10_NOVA_FIXTURE"?" play-main--nova":"")}>
      {screen !== "UX_01_ENTRY" && (
        <header className="play-bar">
          <p>
            <strong>Sylzei Play</strong> · Mi Universo Sylzei{activeSave ? " · " + EMBLEM_NAMES[activeSave.emblemId] : ""}
          </p>
          {activeSave && (
            <div className="play-actions">
              <button type="button" disabled={busy||adventureSaving||pendingLeave!==null} className="button button--ghost button--compact" onClick={e => requestLeave("hub",e.currentTarget)}>
                Nexo del Saber
              </button>
              <button type="button" disabled={busy||adventureSaving||pendingLeave!==null} className="button button--ghost button--compact" onClick={e => requestLeave("slots",e.currentTarget)}>
                Cambiar partida
              </button>
            </div>
          )}
        </header>
      )}
      {pendingLeave&&<dialog ref={leaveDialog} className="feedback play-leave-confirm" role="alertdialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-detail"
        onCancel={e=>{e.preventDefault();setPendingLeave(null);}}>
        <h2 id="leave-title">¿Salir del reto sin comprobar?</h2>
        <p id="leave-detail">Tu avance guardado se conserva. Si sales, perderás el montaje o la selección temporal de este reto y volverás al último punto guardado.</p>
        <div className="play-actions">
          <button type="button" autoFocus className="button button--primary" onClick={()=>setPendingLeave(null)}>Seguir con Max</button>
          <button type="button" disabled={adventureSaving} className="button button--ghost" onClick={()=>leave(pendingLeave)}>Salir sin comprobar</button>
        </div>
      </dialog>}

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
            <p className="feedback">Vista previa interna: las partidas y preferencias se guardan localmente. La aventura de Max guarda el aprendizaje y el progreso. La aventura de Nova guarda el recorrido y las conexiones, sin acreditar aprendizaje todavía.</p>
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

                                setScreen("UX_06_MAX_ADVENTURE");
                }}
              />
              <StationButton
                label="Estación II · Mis Sylzei"
                title="Mis Sylzei (Formas, Capacidades y Manifestaciones)"
                description="Descubre las capacidades, la forma actual y los recuerdos de tu partida."
                onSelect={() => setScreen("UX_04_MIS_SYLZEI")}
              />
              <StationButton
                label="Estación de exploración"
                title="Explorar con Max o Nova"
                description="Exploración libre, fuera de las aventuras individuales. Descubre accesos a los retos y utiliza tus recuerdos."
                onSelect={() => setScreen("UX_EXPLORATION")}
              />
              <StationButton
                label="Estación III · Relé de Nova"
                title="Relé de Nova: conecta la Ciudadela"
                description="Recorre los módulos con Nova y descubre el orden de conexión."
                onSelect={() => {

                  setScreen("UX_10_NOVA_FIXTURE");
                }}
              />
            </div>
          </div>
        </section>
      )}

      {screen === "UX_04_MIS_SYLZEI" && activeSave && (
        <MisSylzeiCollection key={activeSave.slotId} slotId={activeSave.slotId}
          onBackToHub={() => setScreen("UX_03_NEXO_HUB")}
          onOpenMax={() => setScreen("UX_06_MAX_ADVENTURE")} />
      )}

      {screen === "UX_06_MAX_ADVENTURE" && activeSave && (
        <MaxStoryScreen key={activeSave.slotId} save={activeSave} onBack={()=>requestLeave("hub")} onDraftChange={setMaxDraftDirty} onSavingChange={setAdventureSaving} />
      )}

      {screen === "UX_EXPLORATION" && activeSave && (
        <ExplorationScreen key={activeSave.slotId} slotId={activeSave.slotId}
          onBack={()=>setScreen("UX_03_NEXO_HUB")}
          onOpenMax={()=>{setScreen("UX_06_MAX_ADVENTURE");}}
          onOpenNova={()=>{setScreen("UX_10_NOVA_FIXTURE");}} />
      )}

      {screen === "UX_10_NOVA_FIXTURE" && activeSave && (
        <NovaStoryScreen key={activeSave.slotId} save={activeSave} onBack={()=>requestLeave("hub")} onSavingChange={setAdventureSaving} />
      )}
    </main>
  );
};
