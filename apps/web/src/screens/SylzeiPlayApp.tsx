import React, { useEffect, useRef, useState } from "react";
import { SaveSlotSchema, type SaveSlot, type SlotId } from "@sylzei/content-schemas";
import { WorldMapScreen } from "./WorldMapScreen.js";
import { MaxStoryScreen } from "./MaxStoryScreen.js";
import { ExplorationScreen } from "./ExplorationScreen.js";
import { NovaStoryScreen } from "./NovaStoryScreen.js";
import { ImmersiveBackdrop } from "../components/ImmersiveBackdrop.js";
import { MisSylzeiCollection } from "../components/MisSylzeiCollection.js";
import { ENVIRONMENT_ART } from "../content/media.js";
import { activateSlot, db, requestPersistentStorage } from "../storage/db.js";
import "./game-shell.css";

type ScreenId =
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

const LAST_SLOT_KEY="sylzei.play.lastSlot.v1";
function readLastSlot():string|null {try{return localStorage.getItem(LAST_SLOT_KEY);}catch{return null;}}
function rememberSlot(slotId:SlotId){try{localStorage.setItem(LAST_SLOT_KEY,slotId);}catch{/* explicit picker remains available */}}

export const SylzeiPlayApp: React.FC = () => {
  const [screen, setScreen] = useState<ScreenId>("UX_02_SLOTS");
  const [activeSave, setActiveSave] = useState<SaveSlot | null>(null);
  const [savedSlots, setSavedSlots] = useState<SaveSlot[]>([]);
  const [slotsLoaded, setSlotsLoaded] = useState(false);
  const [busy, setBusy] = useState(true);
  const busyRef = useRef(false);
  const initialRead = useRef(true);
  const [storageError, setStorageError] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [settingsOpen,setSettingsOpen]=useState(false);
  const [helpOpen,setHelpOpen]=useState(false);
  useEffect(()=>{setHelpOpen(false);},[screen]);
  const [maxDraftDirty,setMaxDraftDirty]=useState(false);
  const [maxPracticeRequested,setMaxPracticeRequested]=useState(false);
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

  useEffect(()=>{
    // /jugar is already an explicit entry route. Do not ask to enter twice.
    void openSlots(true);
  },[]);

  function leave(target:"hub"|"slots"){
    if(busy||adventureSaving)return;
    leaveTrigger.current=null;setPendingLeave(null);setMaxDraftDirty(false);setSettingsOpen(false);
    if(target==="slots")void openSlots();
    else setScreen("UX_03_NEXO_HUB");
  }
  function requestLeave(target:"hub"|"slots",trigger?:HTMLButtonElement){
    if(busy||adventureSaving||pendingLeave)return;
    if(screen==="UX_06_MAX_ADVENTURE"&&maxDraftDirty){leaveTrigger.current=trigger??null;setPendingLeave(target);}
    else leave(target);
  }

  async function openSlots(resumeLast = false) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setSettingsOpen(false);
    setSlotsLoaded(false);
    setSavedSlots([]);
    setActiveSave(null);
    setStorageError("");

    setScreen("UX_02_SLOTS");
    initialRead.current=resumeLast;
    try {
      const slots=(await db.saveSlots.toArray()).map(slot=>SaveSlotSchema.parse(slot));
      let available=slots;
      const last=resumeLast?slots.find(slot=>slot.slotId===readLastSlot()):undefined;
      if(last){
        const resumed=await db.transaction("rw",db.saveSlots,async()=>{
          const current=await db.saveSlots.get(last.slotId);
          if(!current)return null;
          const saved=SaveSlotSchema.parse({...current,lastActiveAtIso:new Date().toISOString()});
          await db.saveSlots.put(saved);
          return saved;
        });
        if(resumed){setActiveSave(resumed);setScreen("UX_03_NEXO_HUB");}
        else available=(await db.saveSlots.toArray()).map(slot=>SaveSlotSchema.parse(slot));
      }
      setSavedSlots(available);
      setSlotsLoaded(true);
    } catch {
      setActiveSave(null);
      setSavedSlots([]);
      setSlotsLoaded(false);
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
    // Persistence permission is advisory, requested only on explicit selection.
    void requestPersistentStorage().then(result=>setStorageNotice(result==="GRANTED"?"":"Las partidas se guardan en este navegador. El navegador podría borrar los datos si necesita espacio."));
    try {
      const saved = await activateSlot(slotId, emblemId, new Date().toISOString());
      rememberSlot(saved.slotId);
      setActiveSave(saved);
      setSettingsOpen(false);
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


  const adventure=screen==="UX_06_MAX_ADVENTURE"||screen==="UX_10_NOVA_FIXTURE"||screen==="UX_EXPLORATION";
  const context=screen==="UX_06_MAX_ADVENTURE"?"Max":screen==="UX_10_NOVA_FIXTURE"?"Nova":screen==="UX_EXPLORATION"?"Explorar":screen==="UX_04_MIS_SYLZEI"?"Colección":screen==="UX_03_NEXO_HUB"?"Mundo":"Partidas";
  return (
    <main data-game-context={context} className={"play-main game-shell"+(adventure?" game-shell--adventure":"")+(screen==="UX_10_NOVA_FIXTURE"?" play-main--nova":screen==="UX_03_NEXO_HUB"?" play-main--world":"")}>
      {
        <header className="play-bar game-hud" aria-label="Controles del juego" data-game-hud="">
          <div className="game-hud__identity"><strong>Sylzei Play</strong><span>{context}{activeSave?" · "+EMBLEM_NAMES[activeSave.emblemId]:""}</span></div>
          <div className="play-actions game-hud__actions">
          {activeSave && screen!=="UX_02_SLOTS" && (<>
              <button type="button" disabled={busy||adventureSaving||pendingLeave!==null} className="button button--ghost button--compact" onClick={e => requestLeave("hub",e.currentTarget)}>
                Mundo
              </button>
              {<button type="button" disabled={busy||adventureSaving||pendingLeave!==null} className="button button--ghost button--compact" aria-expanded={settingsOpen} aria-controls="world-settings" onClick={()=>{setHelpOpen(false);setSettingsOpen(v=>!v);}}>
                Configuración
              </button>}
          </>)}
          <button type="button" className="button button--ghost button--compact" aria-expanded={helpOpen} aria-controls="game-help" onClick={()=>{setSettingsOpen(false);setHelpOpen(v=>!v);}}>Ayuda</button>
          {!adventure&&(screen==="UX_02_SLOTS"||screen==="UX_03_NEXO_HUB")&&<a className="game-hud__home" href="/">Web de Sylzei</a>}
          </div>
        </header>
      }
      {helpOpen&&<section className="world-settings game-help" id="game-help" data-game-help="" aria-label="Ayuda del juego">
        <h2>Cómo jugar</h2>
        <p>{adventure?"Investiga los objetos y sigue el objetivo del reto. Las pistas y guías se solicitan dentro de la aventura. Puedes volver a Mundo conservando el avance guardado.":"Elige una partida y una aventura en el mapa. Puedes explorar, consultar tu colección o retomar un reto guardado."}</p>
        <p>Versión interna: arte y animaciones provisionales. El progreso se guarda localmente en este navegador; no se solicitan datos personales. No borres sus datos si quieres conservarlo. Nova aún no acredita dominio ni evolución.</p>
        <button type="button" className="button button--ghost button--compact" onClick={()=>setHelpOpen(false)}>Cerrar ayuda</button>
      </section>}
      {settingsOpen&&activeSave&&screen!=="UX_02_SLOTS"&&<section className="world-settings" id="world-settings" data-settings-panel="" aria-label="Configuración de partida">
        <p>Tu partida se guarda en este navegador. Cambiar de navegador o borrar sus datos puede eliminar el progreso local.</p>
        <div className="play-actions">
          <button type="button" className="button button--ghost" disabled={busy||adventureSaving} aria-pressed={activeSave.audioMuted} onClick={()=>void togglePreference("audioMuted")}>{activeSave.audioMuted?"Audio silenciado":"Audio activado"}</button>
          <button type="button" className="button button--ghost" disabled={busy||adventureSaving} aria-pressed={activeSave.subtitlesEnabled} onClick={()=>void togglePreference("subtitlesEnabled")}>{activeSave.subtitlesEnabled?"Subtítulos activados":"Subtítulos desactivados"}</button>
          <button type="button" className="button button--ghost" disabled={busy||adventureSaving} onClick={e=>requestLeave("slots",e.currentTarget)}>Cambiar partida</button>
        </div>
      </section>}
      {storageNotice&&screen==="UX_03_NEXO_HUB"&&<p className="feedback" role="status">{storageNotice}</p>}
      {storageError&&screen!=="UX_02_SLOTS"&&<p className="feedback" role="alert">{storageError}</p>}
      {pendingLeave&&<dialog ref={leaveDialog} className="feedback play-leave-confirm" role="alertdialog" aria-modal="true" aria-labelledby="leave-title" aria-describedby="leave-detail"
        onCancel={e=>{e.preventDefault();setPendingLeave(null);}}>
        <h2 id="leave-title">¿Salir del reto sin comprobar?</h2>
        <p id="leave-detail">Tu avance guardado se conserva. Si sales, perderás el montaje o la selección temporal de este reto y volverás al último punto guardado.</p>
        <div className="play-actions">
          <button type="button" autoFocus className="button button--primary" onClick={()=>setPendingLeave(null)}>Seguir con Max</button>
          <button type="button" disabled={adventureSaving} className="button button--ghost" onClick={()=>leave(pendingLeave)}>Salir sin comprobar</button>
        </div>
      </dialog>}

      {screen === "UX_02_SLOTS" && (
        <section className="play-stage" aria-labelledby="slots-title">
          <ImmersiveBackdrop src={ENVIRONMENT_ART.llanuras} />
          <div className="immersive-content play-stage__content">
            <h1 id="slots-title" className="play-heading">
              Elige tu partida
            </h1>
            <p>Tres partidas locales, sin datos personales. Elige una para comenzar o continuar.</p>
            <p className="feedback" role="status">{storageNotice||"El progreso se guarda en este navegador. Conserva tus datos locales."}</p>
            {storageError && <p className="feedback" role="alert">{storageError}</p>}
            {busy && <p role="status">Abriendo las partidas locales…</p>}
            {!slotsLoaded && !busy && (
              <button type="button" className="button button--primary" onClick={() => void openSlots(initialRead.current)}>Reintentar</button>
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

      {screen === "UX_03_NEXO_HUB" && activeSave && (
        <WorldMapScreen key={activeSave.slotId} slotId={activeSave.slotId}
          onOpen={id=>{setSettingsOpen(false);setMaxPracticeRequested(false);setScreen(id==="max"?"UX_06_MAX_ADVENTURE":"UX_10_NOVA_FIXTURE");}}
          onCollection={()=>{setSettingsOpen(false);setScreen("UX_04_MIS_SYLZEI");}}
          onExplore={()=>{setSettingsOpen(false);setScreen("UX_EXPLORATION");}} />
      )}

      {screen === "UX_04_MIS_SYLZEI" && activeSave && (
        <MisSylzeiCollection key={activeSave.slotId} slotId={activeSave.slotId}
          onBackToHub={() => setScreen("UX_03_NEXO_HUB")}
          onOpenMax={() => {setMaxPracticeRequested(false);setScreen("UX_06_MAX_ADVENTURE");}}
          onPracticeMax={() => {setMaxPracticeRequested(true);setScreen("UX_06_MAX_ADVENTURE");}} />
      )}

      {screen === "UX_06_MAX_ADVENTURE" && activeSave && (
        <MaxStoryScreen key={activeSave.slotId} save={activeSave} initialPractice={maxPracticeRequested} onBack={()=>requestLeave("hub")} onDraftChange={setMaxDraftDirty} onSavingChange={setAdventureSaving} />
      )}

      {screen === "UX_EXPLORATION" && activeSave && (
        <ExplorationScreen key={activeSave.slotId} slotId={activeSave.slotId}
          onBack={()=>setScreen("UX_03_NEXO_HUB")}
          onOpenMax={()=>{setMaxPracticeRequested(false);setScreen("UX_06_MAX_ADVENTURE");}}
          onOpenNova={()=>{setScreen("UX_10_NOVA_FIXTURE");}} />
      )}

      {screen === "UX_10_NOVA_FIXTURE" && activeSave && (
        <NovaStoryScreen key={activeSave.slotId} save={activeSave} onBack={()=>requestLeave("hub")} onSavingChange={setAdventureSaving} />
      )}
    </main>
  );
};
