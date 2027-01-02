import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SaveSlotSchema, type SaveSlot, type SlotId } from "@sylzei/content-schemas";
import { HomeScreen } from "./ux3/HomeScreen.js";
import { RetosScreen } from "./ux3/RetosScreen.js";
import { MapScreen } from "./ux3/MapScreen.js";
import { TerritoryScreen, type Origin } from "./ux3/TerritoryScreen.js";
import { AdventuresScreen } from "./ux3/AdventuresScreen.js";
import { BottomNav, type Tab } from "./ux3/BottomNav.js";
import { Icon } from "./ux3/icons.js";
import { defaultHero } from "./ux3/hero-data.js";
import { useWorldProgress, type Hero } from "./ux3/progress.js";
import { LOGO_SRC } from "../content/media.js";
import type {CampoEntry} from "../exploration/MaxJourneyVista.js";
import {GameSheet} from "../components/GamePanel.js";
import { MaxStoryScreen } from "./MaxStoryScreen.js";
import { ExplorationScreen, type NovaExplorationReturn } from "./ExplorationScreen.js";
import { NovaStoryScreen } from "./NovaStoryScreen.js";
import { BibliotecaRun } from "./biblioteca/BibliotecaRun.js";
import { ImmersiveBackdrop } from "../components/ImmersiveBackdrop.js";
import { MisSylzeiCollection } from "../components/MisSylzeiCollection.js";
import { ENVIRONMENT_ART } from "../content/media.js";
import { activateSlot, db, requestPersistentStorage } from "../storage/db.js";
import "./game-shell.css";
import "./ux3/ux3.css";
import "./ux3/ux3-shell.css";
import "./ux3/play-canvas.css";
import {AdventureReplayScreen} from "./ux3/AdventureReplayScreen.js";
import {type ReplayScope} from "../storage/adventure-replay.js";
import {primeGameAudio,stopGameAudio} from "../utils/gameAudio.js";
import {LAST_SLOT_KEY,rememberActiveSlot} from "../storage/active-slot.js";
import {hasDevicePreference,readDevicePreference} from "../storage/device-preferences.js";
import { startPlaySessionBeat } from "../storage/play-session.js";

type ScreenId =
  | "UX_02_SLOTS"
  | "UX_01_HOME"
  | "UX_RETOS"
  | "UX_TERRITORY"
  | "UX_ADVENTURES"
  | "UX_03_NEXO_HUB"
  | "UX_04_MIS_SYLZEI"
  | "UX_06_MAX_ADVENTURE"
  | "UX_10_NOVA_FIXTURE"
  | "UX_EXPLORATION"
  | "UX_BIBLIOTECA";

type LeaveTarget = ScreenId | "slots" | "story";
type RouteOrigin=Origin|"exploration";
const ENTRY_ROUTES:Record<Origin,{screen:ScreenId;label:string;tab:Tab}>={
 home:{screen:"UX_01_HOME",label:"Volver a Inicio",tab:"home"},games:{screen:"UX_RETOS",label:"Volver a Retos",tab:"games"},
 map:{screen:"UX_03_NEXO_HUB",label:"Volver al mapa del Nexo",tab:"map"},collection:{screen:"UX_04_MIS_SYLZEI",label:"Volver a Mis Sylzei",tab:"collection"},
 adventures:{screen:"UX_ADVENTURES",label:"Volver a Mis aventuras",tab:"map"},
};
type Position = Record<Hero, number>;
const START_POSITION: Position = { Max: -1, Nova: -1 };
const SLOT_EMBLEMS = ["SPIRAL", "COMET", "CRYSTAL"] as const;
const SLOT_IDS = ["slot_1", "slot_2", "slot_3"] as const;
const EMBLEM_NAMES: Record<SaveSlot["emblemId"], string> = {
  SPIRAL: "Espiral", COMET: "Cometa", CRYSTAL: "Cristal",
  STAR: "Estrella", LEAF: "Hoja", FEATHER: "Pluma",
};

function readLastSlot():string|null {try{return localStorage.getItem(LAST_SLOT_KEY);}catch{return null;}}
const rememberSlot=rememberActiveSlot;
/** El héroe que pide el enlace del Inicio (`/jugar?hero=max|nova`). */
function entryHero():Hero|null {
  try {
    const value=new URLSearchParams(window.location.search).get("hero")?.toLowerCase();
    return value==="max"?"Max":value==="nova"?"Nova":null;
  } catch { return null; }
}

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
  const helpTrigger=useRef<HTMLButtonElement>(null),settingsTrigger=useRef<HTMLButtonElement>(null);
  // In the same commit, before anyone can tap: a later effect would close a panel opened on the new screen.
  useLayoutEffect(()=>{setHelpOpen(false);setSettingsOpen(false);stopGameAudio();},[screen]);
  useEffect(()=>{
    const media=window.matchMedia("(prefers-reduced-motion: reduce)");
    const stop=()=>{if(media.matches)stopGameAudio();};
    media.addEventListener("change",stop);return()=>{media.removeEventListener("change",stop);stopGameAudio();};
  },[]);
  const deviceMute=hasDevicePreference("audioMuted");
  // Con el aparato elegido manda el aparato; sin elección, la partida como hasta ahora.
  const muted=deviceMute?readDevicePreference("audioMuted"):activeSave?.audioMuted??false;
  const saveView=useMemo(()=>activeSave?{...activeSave,audioMuted:muted}:null,[activeSave,muted]);
  useEffect(()=>{if(muted)stopGameAudio();},[muted]);
  const [maxDraftDirty,setMaxDraftDirty]=useState(false);
  const [maxPracticeRequested,setMaxPracticeRequested]=useState(false);
  const [adventureSaving,setAdventureSaving]=useState(false);
  const [pendingLeave,setPendingLeave]=useState<LeaveTarget|null>(null);
  // WBS 3.4.1.01: the home hands the chosen hero over in the address, so one tap
  // from the start screen lands on that hero's world.
  const [lastHero,setLastHero]=useState<Hero|null>(()=>{
    const requested=new URLSearchParams(window.location.search).get("hero");
    return requested==="nova"?"Nova":requested==="max"?"Max":null;
  });
  const [territory,setTerritory]=useState<{hero:Hero;origin:Origin;autoTravel:{destination:number;practice:boolean}|null}>({hero:"Max",origin:"map",autoTravel:null});
  const [mapPos,setMapPos]=useState<Position>(START_POSITION);
  const [adventureOrigin,setAdventureOrigin]=useState<RouteOrigin>("home");
  const [adventureReturn,setAdventureReturn]=useState<ScreenId>("UX_01_HOME");
  const [storySubroute,setStorySubroute]=useState(false);
  const [novaReturn,setNovaReturn]=useState<NovaExplorationReturn>();
  const [campoEntry,setCampoEntry]=useState<CampoEntry|null>(null);
  const [campoReturn,setCampoReturn]=useState<CampoEntry["returnTo"]>();
  const [maxC03Replay,setMaxC03Replay]=useState(false);
  const [replay,setReplay]=useState<ReplayScope|null>(null);
  useEffect(()=>{
    document.body.classList.add("ux3-body");
    return()=>document.body.classList.remove("ux3-body");
  },[]);
  // AC-189: the adult area checks this beat before opening and before touching a save.
  useEffect(()=>startPlaySessionBeat(),[]);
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
    void openSlots(true, entryHero() ?? undefined);
  },[]);

  function leave(target:LeaveTarget){
    if(busy||adventureSaving)return;
    leaveTrigger.current=null;setPendingLeave(null);setMaxDraftDirty(false);setSettingsOpen(false);
    if(target==="story"){
      setReplay(null);setStorySubroute(false);setMaxPracticeRequested(false);
      return;
    }
    setCampoReturn(target==="UX_EXPLORATION"&&screen==="UX_06_MAX_ADVENTURE"?campoEntry?.returnTo:undefined);
    if(target!=="UX_EXPLORATION"||screen!=="UX_10_NOVA_FIXTURE")setNovaReturn(undefined);
    if(target==="slots")void openSlots();
    else setScreen(target);
  }
  function openTerritory(hero:Hero,origin:Origin,autoTravel:{destination:number;practice:boolean}|null=null){
    setLastHero(hero);setTerritory({hero,origin,autoTravel});setSettingsOpen(false);setScreen("UX_TERRITORY");
  }
  function openAdventure(hero:Hero,practice:boolean,origin:RouteOrigin,c03Replay=false,campo:CampoEntry|null=null,back:ScreenId=origin==="exploration"?"UX_EXPLORATION":ENTRY_ROUTES[origin].screen){
    setAdventureReturn(back);setStorySubroute(false);setReplay(null);setCampoEntry(hero==="Max"?campo:null);setLastHero(hero);setAdventureOrigin(origin);setMaxC03Replay(hero==="Max"&&c03Replay);setMaxPracticeRequested(hero==="Max"&&practice);setSettingsOpen(false);
    setScreen(hero==="Max"?"UX_06_MAX_ADVENTURE":"UX_10_NOVA_FIXTURE");
  }
  // La Biblioteca es una zona mas: entra por el mismo camino que la aventura, asi hereda el volver.
  function openBiblioteca(hero:Hero,origin:RouteOrigin){
    setLastHero(hero);setAdventureOrigin(origin);setAdventureReturn(origin==="exploration"?"UX_EXPLORATION":ENTRY_ROUTES[origin].screen);
    setSettingsOpen(false);setScreen("UX_BIBLIOTECA");
  }
  function openReplay(hero:Hero,origin:Origin,destination?:number,back?:ScreenId){
    openAdventure(hero,false,origin,false,null,back);setReplay({hero,destination});
  }
  function replayFromStory(hero:Hero){setStorySubroute(true);setReplay({hero});}
  function practiceFromStory(){setStorySubroute(true);setMaxPracticeRequested(true);}
  const returnLabel=storySubroute?"Volver a la aventura":adventureReturn==="UX_TERRITORY"?"Volver al territorio":adventureOrigin==="exploration"?(screen==="UX_06_MAX_ADVENTURE"?"Volver al Campo":"Volver a la Ciudadela"):ENTRY_ROUTES[adventureOrigin].label;
  function returnFromAdventure(trigger?:HTMLButtonElement){requestLeave(storySubroute?"story":adventureReturn,trigger);}
  function selectTab(tab:Tab,trigger?:HTMLButtonElement){
    const target:ScreenId=tab==="home"?"UX_01_HOME":tab==="games"?"UX_RETOS":tab==="map"?"UX_03_NEXO_HUB":"UX_04_MIS_SYLZEI";
    if(target===screen)return;
    requestLeave(target,trigger);
  }
  function requestLeave(target:LeaveTarget,trigger?:HTMLButtonElement){
    if(busy||adventureSaving||pendingLeave)return;
    if(screen==="UX_06_MAX_ADVENTURE"&&maxDraftDirty){leaveTrigger.current=trigger??null;setPendingLeave(target);}
    else leave(target);
  }

  async function openSlots(resumeLast = false, enterHero?: Hero) {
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
      const resume=async(slot:SaveSlot)=>db.transaction("rw",db.saveSlots,async()=>{
        const current=await db.saveSlots.get(slot.slotId);
        if(!current)return null;
        const saved=SaveSlotSchema.parse({...current,lastActiveAtIso:new Date().toISOString()});
        await db.saveSlots.put(saved);
        return saved;
      });
      // AC-084: el héroe del enlace entra jugando, un toque hasta su territorio.
      // Con partida se sigue en el punto guardado; sin ninguna, la primera libre, sin preguntar.
      const target=last??(enterHero?slots[0]:undefined);
      if(target){
        const resumed=await resume(target);
        if(resumed){rememberSlot(resumed.slotId);setActiveSave(resumed);if(enterHero)openTerritory(enterHero,"map");else setScreen("UX_01_HOME");}
        else available=(await db.saveSlots.toArray()).map(slot=>SaveSlotSchema.parse(slot));
      }else if(enterHero){
        const free=SLOT_IDS.find(id=>!slots.some(slot=>slot.slotId===id));
        if(free){
          const saved=await activateSlot(free,SLOT_EMBLEMS[SLOT_IDS.indexOf(free)]??"SPIRAL",new Date().toISOString());
          rememberSlot(saved.slotId);
          setActiveSave(saved);
          openTerritory(enterHero,"map");
        }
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
      setScreen("UX_01_HOME");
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
  const context=screen==="UX_06_MAX_ADVENTURE"?"Max":screen==="UX_10_NOVA_FIXTURE"?"Nova":screen==="UX_EXPLORATION"?"Explorar":screen==="UX_04_MIS_SYLZEI"?"Colección":screen==="UX_03_NEXO_HUB"||screen==="UX_TERRITORY"||screen==="UX_ADVENTURES"?"Mapa":screen==="UX_RETOS"?"Retos":screen==="UX_BIBLIOTECA"?"Biblioteca":screen==="UX_01_HOME"?"Inicio":"Partidas";
  const activeTab:Tab=screen==="UX_01_HOME"?"home":screen==="UX_RETOS"?"games":screen==="UX_04_MIS_SYLZEI"?"collection":
    adventure&&screen!=="UX_EXPLORATION"?(adventureOrigin==="exploration"?"map":ENTRY_ROUTES[adventureOrigin].tab):
    screen==="UX_TERRITORY"?ENTRY_ROUTES[territory.origin].tab:"map";
  const navigating=activeSave&&screen!=="UX_02_SLOTS";
  const navBusy=busy||adventureSaving||pendingLeave!==null;
  return (
    <div className="ux3-root">
    <main onPointerDownCapture={e=>{if(adventure)primeGameAudio(e.nativeEvent,muted);}}
      onKeyDownCapture={e=>{if(adventure&&!e.repeat)primeGameAudio(e.nativeEvent,muted);}} data-game-context={context} data-ux3-screen-id={screen} className={"play-main game-shell"+(adventure?" game-shell--adventure":"")+(navigating?" ux3-has-nav":"")+(screen==="UX_10_NOVA_FIXTURE"?" play-main--nova":"")}>
      <div className="ux3">
        <header className="top" aria-label="Controles del juego" data-game-hud="">
          <button type="button" className="brand" aria-label="Inicio" disabled={!navigating||navBusy} onClick={e=>selectTab("home",e.currentTarget)}>
            <img src={LOGO_SRC} alt="Sylzei"/></button>
          <span className="ux3-context" aria-label="Contexto"><strong>{context}</strong>{activeSave?<span> · {EMBLEM_NAMES[activeSave.emblemId]}</span>:null}</span>
          <div className="ux3-top-actions">
            <button type="button" ref={helpTrigger} className="iconbtn" aria-label="Ayuda" aria-haspopup="dialog" aria-expanded={helpOpen} aria-controls="game-help" onClick={()=>{setSettingsOpen(false);setHelpOpen(v=>!v);}}><Icon name="help"/></button>
            {adventure&&activeSave&&!deviceMute&&<button type="button" className="iconbtn game-sound" title={activeSave.audioMuted?"Activar sonido":"Silenciar sonido"}
              aria-label={activeSave.audioMuted?"Activar sonido":"Silenciar sonido"} aria-pressed={activeSave.audioMuted} disabled={busy||adventureSaving}
              onClick={e=>{if(activeSave.audioMuted)primeGameAudio(e.nativeEvent,false);void togglePreference("audioMuted");}}>{activeSave.audioMuted?"♩ ×":"♫"}</button>}
            {navigating&&<button type="button" ref={settingsTrigger} className="iconbtn" aria-label="Configuración" disabled={navBusy} aria-haspopup="dialog" aria-expanded={settingsOpen} aria-controls="world-settings" onClick={()=>{setHelpOpen(false);setSettingsOpen(v=>!v);}}><Icon name="settings"/></button>}
          </div>
        </header>
      </div>
      {helpOpen&&<GameSheet id="game-help" title="Cómo jugar" closeLabel="Cerrar ayuda" onClose={()=>setHelpOpen(false)} trigger={helpTrigger} marker="help">
        <p>{adventure?"Investiga los objetos y sigue el objetivo del reto. Las pistas y guías se solicitan dentro de la aventura. Puedes volver por donde entraste conservando el avance guardado.":"Elige una partida. Comienza tu aventura desde Inicio, practica en Retos o viaja desde el Mapa. Tu colección está en Mis Sylzei."}</p>
        <p>Versión interna: arte y animaciones provisionales. El progreso se guarda localmente en este navegador; no se solicitan datos personales. No borres sus datos si quieres conservarlo. Nova aún no acredita dominio ni evolución.</p>
      </GameSheet>}
      {settingsOpen&&activeSave&&screen!=="UX_02_SLOTS"&&<GameSheet id="world-settings" title="Configuración de partida" closeLabel="Cerrar configuración" onClose={()=>setSettingsOpen(false)} trigger={settingsTrigger} marker="settings">
        <p>Tu partida se guarda en este navegador. Cambiar de navegador o borrar sus datos puede eliminar el progreso local.</p>
        {storageError&&<p className="feedback" role="alert">{storageError}</p>}
        <div className="play-actions">
          <button type="button" className="button button--ghost" disabled={busy||adventureSaving} aria-pressed={activeSave.audioMuted} onClick={()=>void togglePreference("audioMuted")}>{activeSave.audioMuted?"Audio silenciado":"Audio activado"}</button>
          <button type="button" className="button button--ghost" disabled={busy||adventureSaving} aria-pressed={activeSave.subtitlesEnabled} onClick={()=>void togglePreference("subtitlesEnabled")}>{activeSave.subtitlesEnabled?"Subtítulos activados":"Subtítulos desactivados"}</button>
          <button type="button" className="button button--ghost" disabled={busy||adventureSaving} onClick={()=>{setSettingsOpen(false);requestLeave("slots",settingsTrigger.current??undefined);}}>Cambiar partida</button>
        </div>
      </GameSheet>}
      {storageNotice&&screen==="UX_01_HOME"&&<p className="feedback" role="status">{storageNotice}</p>}
      {storageError&&!settingsOpen&&screen!=="UX_02_SLOTS"&&<p className="feedback" role="alert">{storageError}</p>}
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

      {screen === "UX_01_HOME" && activeSave && (
        <HomeScreenHost key={activeSave.slotId} slotId={activeSave.slotId} lastHero={lastHero}
          onStart={hero=>openTerritory(hero,"home")}
          onRetos={()=>setScreen("UX_RETOS")}
          onMap={()=>setScreen("UX_03_NEXO_HUB")}
          onCollection={()=>setScreen("UX_04_MIS_SYLZEI")} />
      )}

      {screen === "UX_RETOS" && activeSave && (
        <RetosScreen key={activeSave.slotId} slotId={activeSave.slotId} onTravel={(hero,destination,practice)=>openTerritory(hero,"games",{destination,practice})}
          onRepeatC03={()=>openAdventure("Max",false,"games",true)} onReplay={(hero,index)=>openReplay(hero,"games",index)} />
      )}

      {screen === "UX_03_NEXO_HUB" && activeSave && (
        <MapScreen key={activeSave.slotId} slotId={activeSave.slotId}
          onOpen={hero=>openTerritory(hero,"map")}
          onAdventures={()=>setScreen("UX_ADVENTURES")}
          onBiblioteca={()=>openBiblioteca(lastHero ?? "Max","map")}
          onExplore={()=>{setSettingsOpen(false);setCampoReturn(undefined);setNovaReturn(undefined);setScreen("UX_EXPLORATION");}} />
      )}

      {screen === "UX_ADVENTURES" && activeSave && (
        <AdventuresScreen key={activeSave.slotId} slotId={activeSave.slotId} onBack={()=>setScreen("UX_03_NEXO_HUB")} onOpen={hero=>openTerritory(hero,"adventures")} onReview={hero=>openAdventure(hero,false,"adventures")} onReplay={hero=>openReplay(hero,"adventures")} onPracticeMax={()=>openAdventure("Max",true,"adventures")} />
      )}

      {screen === "UX_TERRITORY" && activeSave && (
        <TerritoryScreen key={activeSave.slotId+territory.hero+territory.origin+String(territory.autoTravel?.destination)} slotId={activeSave.slotId}
          hero={territory.hero} origin={territory.origin} autoTravel={territory.autoTravel}
          position={mapPos[territory.hero]}
          onPosition={index=>setMapPos(p=>({...p,[territory.hero]:index}))}
          onBack={()=>setScreen(ENTRY_ROUTES[territory.origin].screen)}
          onArrive={(hero,_destination,practice)=>openAdventure(hero,practice,territory.origin,false,null,territory.autoTravel?ENTRY_ROUTES[territory.origin].screen:"UX_TERRITORY")}
          onReplay={(hero,index)=>openReplay(hero,territory.origin,index,territory.autoTravel?ENTRY_ROUTES[territory.origin].screen:"UX_TERRITORY")} />
      )}

      {screen === "UX_BIBLIOTECA" && activeSave && (
        <BibliotecaRun key={activeSave.slotId+String(lastHero)} hero={(lastHero ?? "Max") === "Max" ? "max" : "nova"} slotId={activeSave.slotId} onFinish={()=>setScreen(adventureReturn)} />
      )}

      {screen === "UX_04_MIS_SYLZEI" && activeSave && (
        <MisSylzeiCollection key={activeSave.slotId} slotId={activeSave.slotId}
          onBackToHub={() => setScreen("UX_03_NEXO_HUB")}
          onOpenMax={() => openTerritory("Max","collection")}
          onPracticeMax={() => openAdventure("Max",true,"collection")} />
      )}

      {replay&&activeSave&&(screen==="UX_06_MAX_ADVENTURE"||screen==="UX_10_NOVA_FIXTURE")&&<AdventureReplayScreen key={activeSave.slotId+replay.hero+String(replay.destination)}
        save={saveView??activeSave} scope={replay} onBack={returnFromAdventure} backLabel={returnLabel} onSavingChange={setAdventureSaving} onDraftChange={setMaxDraftDirty}/>}
      {screen === "UX_06_MAX_ADVENTURE" && activeSave && !replay && (
        <MaxStoryScreen key={activeSave.slotId+String(maxPracticeRequested)} save={saveView??activeSave} initialPractice={maxPracticeRequested} initialC03Replay={maxC03Replay} campoEntry={campoEntry}
          onBack={returnFromAdventure} backLabel={returnLabel} onReplay={()=>replayFromStory("Max")} onPractice={practiceFromStory} onDraftChange={setMaxDraftDirty} onSavingChange={setAdventureSaving} />
      )}

      {screen === "UX_EXPLORATION" && activeSave && (
        <ExplorationScreen key={activeSave.slotId} slotId={activeSave.slotId}
          onBack={()=>{setCampoReturn(undefined);setNovaReturn(undefined);setScreen("UX_03_NEXO_HUB");}} returnTo={campoReturn} novaReturn={novaReturn}
          onOpenMax={entry=>{setNovaReturn(undefined);openAdventure("Max",false,"exploration",false,entry);}}
          onOpenNova={entry=>{setNovaReturn(entry);openAdventure("Nova",false,"exploration");}} />
      )}

      {screen === "UX_10_NOVA_FIXTURE" && activeSave && !replay && (
        <NovaStoryScreen key={activeSave.slotId} save={saveView??activeSave} onBack={returnFromAdventure} backLabel={returnLabel} onReplay={()=>replayFromStory("Nova")} onSavingChange={setAdventureSaving} />
      )}
    </main>
    {navigating&&<BottomNav active={activeTab} disabled={navBusy} onSelect={selectTab} />}
    </div>
  );
};

/** Inicio offers the hero last touched, otherwise the first adventure still open. */
function HomeScreenHost({slotId,lastHero,...actions}:{slotId:SlotId;lastHero:Hero|null;onStart:(hero:Hero)=>void;onRetos:()=>void;onMap:()=>void;onCollection:()=>void}){
  const {progress}=useWorldProgress(slotId);
  return <HomeScreen slotId={slotId} hero={lastHero??defaultHero(progress)} {...actions}/>;
}
