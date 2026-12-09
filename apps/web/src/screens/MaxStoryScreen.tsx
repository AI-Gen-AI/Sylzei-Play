import React,{useEffect,useRef,useState} from "react";
import type {SaveSlot} from "@sylzei/content-schemas";
import type {PlayerMechanicResponse} from "@sylzei/core";
import {ImmersiveBackdrop} from "../components/ImmersiveBackdrop.js";
import {ENVIRONMENT_ART} from "../content/media.js";
import {MaxStoryBoard,MaxRestoredCore} from "../mechanics/MaxStoryBoard.js";
import {maxSceneBody} from "../mechanics/SceneCompanion.js";
import {IllustratedStoryScene} from "../media/IllustratedStoryScene.js";
import {ChallengeAudio} from "../media/ChallengeAudio.js";
import {confirmMaxPresentation} from "../storage/db.js";
import {loadMaxStoryContent,openMaxStory,advanceMaxIntro,recordStoryAssistance,submitStoryTurn,finishMaxStory,
 type MaxStoryContent,type MaxStorySnapshot} from "../storage/max-story.js";
import "./max-story.css";

const clock=()=>new Date().toISOString();
type Journey={content:MaxStoryContent;snapshot:MaxStorySnapshot};
export function MaxStoryScreen({save,onBack,onDraftChange,onSavingChange}:{save:SaveSlot;onBack:()=>void;onDraftChange:(dirty:boolean)=>void;onSavingChange:(saving:boolean)=>void}){
 const [journey,setJourney]=useState<Journey|null>(null);
 const [error,setError]=useState("");
 const [feedback,setFeedback]=useState("");
 const [busy,setBusy]=useState(false);
 const [guided,setGuided]=useState(false);
 const [successCount,setSuccessCount]=useState(0);
 const [revision,setRevision]=useState(0);
 const session=useRef<string>(crypto.randomUUID());
 const running=useRef(false);
 useEffect(()=>{onSavingChange(busy);},[busy,onSavingChange]);
 useEffect(()=>()=>onSavingChange(false),[onSavingChange]);
 useEffect(()=>{
  let active=true;
  setError("");setJourney(null);setBusy(true);
  void (async()=>{
   try{const content=await loadMaxStoryContent();const snapshot=await openMaxStory(content,save.slotId,clock());if(active)setJourney({content,snapshot});}
   catch{if(active)setError("No hemos podido abrir la aventura guardada. Puedes volver a intentarlo.");}
   finally{if(active)setBusy(false);}
  })();
  return()=>{active=false;};
 },[save.slotId,revision]);
 async function perform(action:(j:Journey)=>Promise<void>){
  if(!journey||running.current)return;
  running.current=true;setBusy(true);setError("");
  try{await action(journey);}catch{setError("No se ha podido guardar el cambio. Tu partida anterior se conserva. Vuelve a intentarlo.");}
  finally{running.current=false;setBusy(false);}
 }
 const j=journey;
 if(!j)return <section className="play-stage"><div className="play-stage__content">
  <h1>Max y el misterio de la simetría</h1>{error?<><p role="alert">{error}</p><button className="button button--primary" onClick={()=>setRevision(v=>v+1)}>Reintentar</button></>:<p role="status">Abriendo tu aventura…</p>}
  </div></section>;
 const {content:c,snapshot:s}=j;
 const node=c.bundle.adventure.nodes.find(n=>n.id===s.narrative.currentNodeId);
 const v=s.variant, complete=s.narrative.status==="COMPLETED",pending=s.pendingPresentations[0];
 const displayTier=complete?s.character.currentFormTier:pending?pending.fromFormTier:s.character.currentFormTier;
 const form=c.max.forms.find(f=>f.formTier===displayTier)??c.max.forms[0]!;
 const formLabel=displayTier===2?"Aprendiz":"Explorador";
 const step=s.narrative.currentNodeId;
 const title=node?.nodeKind==="CHALLENGE_STAGE"?v?.title:node?.title;
 const repaired=c.bundle.variants.find(x=>x.id===c.bundle.storyRoute.N4[0]);
 function update(snapshot:MaxStorySnapshot){setJourney({content:c,snapshot});}
 async function assistance(level:"A1"|"A2"){
  if(!v)return;
  await perform(async()=>{
   await recordStoryAssistance(c,{slotId:save.slotId,variantId:v.id,sessionId:session.current,level});
   if(level==="A2"){setGuided(true);setFeedback("Max te muestra cómo restaurar el equilibrio. Practica con calma; podrás seguir la historia.");}
   else setFeedback(v.mechanic.conceptualHintText);
  });
 }
 function submit(playerResponse:PlayerMechanicResponse){
  if(!v)return;
  void perform(async()=>{
   const result=await submitStoryTurn(c,{slotId:save.slotId,variantId:v.id,eventId:crypto.randomUUID(),sessionId:session.current,timestampIso:clock(),playerResponse});
   const changed=result.snapshot.variant?.id!==v.id;
   update(result.snapshot);
   if(changed)setGuided(false);
   if(result.result.kind==="COMMITTED"){
    const rubric=result.result.resolution.rubricOutcome;
    if(rubric.outcomeBand==="SATISFIED"){setSuccessCount(n=>n+1);setFeedback("¡Equilibrio restaurado! Max ha activado otra parte de la pasarela.");}
    else if(rubric.autoTriggeredRevealA2){setGuided(true);setFeedback("Max te acompaña con una guía. Puedes probar de nuevo.");}
    else setFeedback(rubric.diagnosticCodes.includes("DISCORDANT_PIECE_NOT_IDENTIFIED")?"Has encontrado el sello equilibrado. Señala también la pieza desplazada.":"Observa las parejas de piezas y sus direcciones. Puedes intentarlo otra vez.");
   }
  });
 }
 return <section className="play-stage play-stage--challenge" aria-labelledby="max-story-title" data-story-node={step} data-story-variant={v?.id} data-story-completed={complete}>
 <ImmersiveBackdrop src={step==="N5"?ENVIRONMENT_ART.llanuras:ENVIRONMENT_ART.campoEnsayos}/>
 <div className="immersive-content play-stage__content max-story">
 <p className="eyebrow">Aventura de Max · Logizei · Alpha interna</p>
 <h1 id="max-story-title" className="play-heading">{c.bundle.adventure.title}</h1>
 <div className="story-trail" aria-label="Etapas de la aventura">{["N1","N2","N3","N4","N5"].map((id,i)=><span key={id} aria-current={id===step?"step":undefined}>{i+1}. {["Descubrir","Investigar","Construir","Reparar","Restaurar"][i]}</span>)}</div>
 {step!=="N4"&&<div className="story-character">
  <img src={form.assetPath} alt={"Max, "+formLabel}/>
  <div><h2>Max · {formLabel}</h2><p>{step==="N1"?"Hay una parte del puente que no se ilumina. ¿Me ayudas a investigar?":step==="N2"?"Examinemos los sellos: un reflejo conserva la distancia al eje.":step==="N3"?"Construyamos las parejas que faltan.":step==="N4"?"El resonador necesita que retiremos una pieza discordante y reparemos el circuito.":"¡La pasarela vuelve a brillar!"}</p></div>
 </div>}
 {error&&<p className="feedback" role="alert">{error}</p>}
 {feedback&&<p className="feedback feedback--primary" role="status">{feedback}</p>}
 {busy&&<p role="status">Guardando…</p>}
 <h2>{title}</h2>
 {node?.nodeKind==="VIDEO_STAGE"&&<>
  <IllustratedStoryScene key="opening" videoSrc="/assets/media/max-opening-v1.mp4"
    captionsSrc="/assets/media/max-opening-v1.es.vtt" posterSrc={node.posterSrc}
    description="Campo de los Ensayos" dialogue="¡Qué extraño! Parece que le falta algo…"
    muted={save.audioMuted} subtitles={save.subtitlesEnabled}/>
  <p>{node.fallbackNarrativeText}</p>
  <button className="button button--primary" disabled={busy} onClick={()=>void perform(async()=>{update(await advanceMaxIntro(c,save.slotId,clock()));setFeedback("");})}>Activar Visión de Patrones</button>
 </>}
 {node?.nodeKind==="CHALLENGE_STAGE"&&v?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&<div data-guided={guided}>
 <ChallengeAudio muted={save.audioMuted} successCount={successCount}/>
 <p>{v.promptText}</p>
 {step==="N3"&&<p>Configuración {c.bundle.storyRoute.N3.indexOf(v.id)+1} de 2</p>}
 <MaxStoryBoard key={v.id} params={v.mechanic} boards={c.bundle.diagnosticBoards[v.id]??[]} solution={c.bundle.solutions[v.id]??[]} guided={guided} busy={busy} companionArt={form.assetPath} companionBody={maxSceneBody(displayTier)} onSubmit={submit} onDraftChange={onDraftChange}/>
 <div className="story-tools"><button type="button" disabled={busy} onClick={()=>void assistance("A1")}>Pista de Max</button>
 <button type="button" disabled={busy} onClick={()=>void assistance("A2")}>Mostrar guía de Max</button></div>
 {guided&&<p>Práctica guiada: la ayuda se ha guardado. Puedes resolver este reto y continuar la historia.</p>}
 </div>}
 {node?.nodeKind==="CLOSURE_STAGE"&&<>
 {repaired?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&<MaxRestoredCore params={repaired.mechanic} solution={c.bundle.solutions[repaired.id]??[]} companionArt={maxSceneBody(displayTier)}/>}
 <IllustratedStoryScene key="closure" videoSrc="/assets/media/max-closure-v1.mp4"
    captionsSrc="/assets/media/max-closure-v1.es.vtt" posterSrc={ENVIRONMENT_ART.llanuras}
    description="Llanuras de la Práctica" dialogue="¡Lo conseguimos! ¡Qué increíble!"
    muted={save.audioMuted} subtitles={save.subtitlesEnabled}/>
 <p>{node.summaryText}</p>
 {!complete?<button className="button button--primary" disabled={busy} onClick={()=>void perform(async()=>{update(await finishMaxStory(c,save.slotId,clock()));setFeedback("");})}>Finalizar aventura</button>:
 <div className="story-finish"><h3>¡Misterio resuelto!</h3><p>Tu aventura está guardada. {displayTier===2?"Max ha adquirido una nueva forma.":"Max conserva su forma y podéis seguir aprendiendo juntos."}</p>
 {pending?<button className="button button--primary" disabled={busy} onClick={()=>void perform(async()=>{await confirmMaxPresentation(save.slotId,pending.presentationId);update(await openMaxStory(c,save.slotId,clock()));})}>Continuar con Max Aprendiz</button>:
 <button className="button button--primary" disabled={busy} onClick={onBack}>Volver al Nexo</button>}
 </div>}
 </>}
 <p className="story-internal-note">Versión interna: ilustraciones y reglas pedagógicas provisionales. La historia y el aprendizaje se guardan en este navegador; no se envían datos personales.</p>
 </div></section>;
}
