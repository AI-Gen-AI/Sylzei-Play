import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import type {ReplayCursor,SaveSlot} from "@sylzei/content-schemas";
import {evaluateAxialSymmetryR1,evaluateCausalDagR2,type PlayerMechanicResponse} from "@sylzei/core";
import {validateMaxC03Answer,c03Steps,type C03Answer} from "../../content/max-c03.js";
import {evaluateRelayActivation,NOVA_ADVENTURE_CANDIDATE} from "../../content/nova-adventure.js";
import {ENVIRONMENT_ART} from "../../content/media.js";
import {MaxC03Board,c03ConceptHints} from "../../mechanics/MaxC03Board.js";
import {maxCorrection} from "../../mechanics/max-feedback.js";
import {MaxStoryBoard,MaxRestoredCore} from "../../mechanics/MaxStoryBoard.js";
import {CausalRelayCanvas} from "../../mechanics/CausalRelayCanvas.js";
import {SceneCompanion,SCENE_COMPANIONS,maxSceneBody} from "../../mechanics/SceneCompanion.js";
import {loadMaxStoryContent,readMaxFormName,type MaxStoryContent} from "../../storage/max-story.js";
import {openReplay,recoverReplay,replayCursorAt,replayEntry,saveReplayCheckpoint,sameReplayExpectation,ReplayConflictError,type ReplayExpectation,type ReplayRecovery,type ReplayScope,type ReplayStage} from "../../storage/adventure-replay.js";
import {novaVariant,type NovaAction} from "../../storage/nova-story.js";
import {gameCue} from "../../utils/gameAudio.js";
import {HEROES} from "./hero-data.js";

const nextStage={N1:"N2",N2:"N3",N3:"N4",N4:"N5"} as const;
export function AdventureReplayScreen({save,scope:entryScope,onBack,backLabel,onSavingChange,onDraftChange}:{save:SaveSlot;scope:ReplayScope;onBack:(trigger:HTMLButtonElement)=>void;backLabel:string;onSavingChange:(v:boolean)=>void;onDraftChange:(v:boolean)=>void}){
 // Recovery may offer the journey the stored point really belongs to.
 const [scope,setScope]=useState<ReplayScope>(entryScope);
 const max=scope.hero==="Max",muted=save.audioMuted;
 const [cursor,setCursor]=useState<ReplayCursor|null>(null);
 const [content,setContent]=useState<MaxStoryContent|null>(null);
 const [usesC03,setUsesC03]=useState(false);
 const [currentFormName,setCurrentFormName]=useState<string>();
 const [resumeStatus,setResumeStatus]=useState<"fresh"|"resumed"|"incompatible">("fresh");
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [feedback,setFeedback]=useState<{kind:"success"|"error";serial:number;nextCheck?:string}>();
 const [round,setRound]=useState(0);
 const lock=useRef(false),serial=useRef(0);
 const expected=useRef<ReplayExpectation|null>(null);
 const [conflict,setConflict]=useState<ReplayRecovery|null>(null);
 const recoverButton=useRef<HTMLButtonElement>(null);
 const practice=useRef<HTMLElement>(null);
 const wantsSavedPoint=useRef(false);
 const replacementAccepted=useRef<ReplayExpectation|null>(null);
 const [beforeOpening,setBeforeOpening]=useState(false);
 const focusPractice=useRef(false);
 const playable=ready&&!conflict;
 const stage=cursor?.stage;
 const c03=cursor?.kind==="c03"?cursor:null;
 const maxCursor=cursor?.kind==="max"?cursor:null;
 const novaCursor=cursor?.kind==="nova"?cursor:null;
 const maxVariant=maxCursor?content?.bundle.variants.find(v=>v.id===maxCursor.variantId):undefined;
 const nv=novaCursor?novaVariant(novaCursor.stage):undefined;
 const mechanics=nv?.mechanic.mechanicType==="R2_CAUSAL_DAG"?nv.mechanic:undefined;
 const closure=max?stage==="N5":stage==="N4";
 const stageDone=stage==="done";
 function signal(kind:"success"|"error",nextCheck?:string){setFeedback({kind,serial:++serial.current,nextCheck});gameCue(kind,muted);}
 // Before paint: the shell must stop refusing to leave in the same frame that enables the buttons.
 useLayoutEffect(()=>{onSavingChange(busy);},[busy,onSavingChange]);
 useEffect(()=>()=>onSavingChange(false),[onSavingChange]);
 useEffect(()=>{
  if(conflict)(recoverButton.current??practice.current)?.focus({preventScroll:true});
  else if(focusPractice.current&&ready){focusPractice.current=false;practice.current?.focus({preventScroll:true});}
 },[conflict,ready]);
 useEffect(()=>{setScope(entryScope);},[entryScope.hero,entryScope.destination]);
 useEffect(()=>{
  let active=true;expected.current=null;setError(false);setConflict(null);setBeforeOpening(false);setReady(false);
  void (async()=>{
   try{
    const content=max?await loadMaxStoryContent():null;
    const requiresSavedPoint=wantsSavedPoint.current;
    const loaded=await openReplay(save.slotId,scope,content).catch(cause=>{if(requiresSavedPoint)return null;throw cause;});
    if(requiresSavedPoint&&loaded?.status!=="resumed"){
     const latest=await recoverReplay(save.slotId,scope,content);
     if(active){wantsSavedPoint.current=false;focusPractice.current=false;setConflict(latest);setReady(true);}
     return;
    }
    const permission=replacementAccepted.current;
    if(loaded?.other&&(!permission||!sameReplayExpectation(permission,loaded.expected))){
     if(active){replacementAccepted.current=null;setBeforeOpening(true);setConflict(loaded.other);setReady(true);}
     return;
    }
    if(active)replacementAccepted.current=null;
    const formName=content?await readMaxFormName(content,save.slotId):undefined;
    if(active&&loaded){setCurrentFormName(formName);wantsSavedPoint.current=false;expected.current=loaded.expected;setContent(content);setUsesC03(loaded.usesC03);setCursor(loaded.cursor);setResumeStatus(loaded.status);setReady(true);}
   }catch{if(active)setError(true);}
  })();
  return()=>{active=false;};
 },[save.slotId,scope,max,retry]);
 async function commit(next:ReplayCursor,after?:()=>void){
  if(lock.current||conflict||!expected.current)return false;
  lock.current=true;setBusy(true);setError(false);
  try{
   expected.current=await saveReplayCheckpoint(save.slotId,scope,content,next,expected.current);
   setCursor(next);setResumeStatus("fresh");after?.();return true;
  }catch(cause){
   if(cause instanceof ReplayConflictError){
    try{setConflict(await recoverReplay(save.slotId,scope,content));}
    catch{setReady(false);setError(true);}
   }else setError(true);
   return false;
  }
  finally{lock.current=false;setBusy(false);}
 }
 function resetDraft(){setFeedback(undefined);onDraftChange(false);}
 function reopen(wantsSaved:boolean,nextScope=scope){
  resetDraft();wantsSavedPoint.current=wantsSaved;focusPractice.current=true;
  replacementAccepted.current=!wantsSaved&&conflict?.status==="other"?conflict.expected:null;
  setReady(false);setConflict(null);setScope(nextScope);setRound(v=>v+1);setRetry(v=>v+1);
 }
 function advance(next:ReplayStage,again=false){void commit(replayCursorAt(next,scope,content,usesC03),()=>{resetDraft();if(again)setRound(v=>v+1);});}
 function continueStage(current:keyof typeof nextStage){advance(scope.destination!==undefined?"done":nextStage[current]);}
 function sendC03(answer:C03Answer){
  if(lock.current||!c03||answer.step!==c03.step||c03.confirmed)return;
  if(!validateMaxC03Answer(save.slotId,answer)){signal("error",c03ConceptHints[answer.step]);return;}
  void commit({...c03,confirmed:true},()=>{onDraftChange(false);signal("success");});
 }
 function finishC03(){
  if(!c03?.confirmed)return;
  if(c03.step==="C")continueStage(c03.stage);
  else void commit({...c03,step:c03Steps[c03Steps.indexOf(c03.step)+1]!,confirmed:false,guided:false},resetDraft);
 }
 function submitMax(response:PlayerMechanicResponse){
  if(lock.current||!maxCursor||maxCursor.confirmed||maxVariant?.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY"||response.mechanicType!=="R1_AXIAL_SYMMETRY")return;
  const result=evaluateAxialSymmetryR1(maxVariant.mechanic,response);
  if(result.outcomeBand!=="SATISFIED"){signal("error",maxCorrection(result.diagnosticCodes)??maxVariant.mechanic.conceptualHintText);return;}
  void commit({...maxCursor,confirmed:true},()=>{onDraftChange(false);signal("success");});
 }
 function nextMax(){
  if(!maxCursor?.confirmed||!content)return;
  const variants=content.bundle.storyRoute[maxCursor.stage];
  const next=variants[variants.indexOf(maxCursor.variantId)+1];
  if(next)void commit({...maxCursor,variantId:next,confirmed:false,guided:false},resetDraft);
  else continueStage(maxCursor.stage);
 }
 async function actNova(action:NovaAction):Promise<boolean|null>{
  if(!mechanics||!novaCursor||lock.current)return null;
  if(action.kind==="activate"){
   const result=evaluateRelayActivation(mechanics,novaCursor.sequence,action.id);
   if(!result.accepted)return true;
   return await commit({...novaCursor,sequence:result.sequence})?false:null;
  }
  if(action.kind==="help")return await commit({...novaCursor,guided:true})?false:null;
  if(action.kind==="reset"||action.kind==="undo")return await commit({...novaCursor,
   sequence:action.kind==="reset"?[]:novaCursor.sequence.slice(0,-1),guided:action.kind==="reset"?false:novaCursor.guided})?false:null;
  return null;
 }
 function advanceNova(){if(mechanics&&novaCursor&&evaluateCausalDagR2(mechanics,novaCursor.sequence).outcomeBand==="SATISFIED")continueStage(novaCursor.stage);}
 const repaired=content?.bundle.variants.find(v=>v.id===content.bundle.storyRoute.N4[0]);
 const novaNode=NOVA_ADVENTURE_CANDIDATE.nodes.find(n=>n.id===stage);
 const maxIntro=content?.bundle.adventure.nodes.find(n=>n.id==="N1");
 return <section ref={practice} tabIndex={-1} data-adventure-practice={max?"max":"nova"} data-practice-stage={playable?stage:undefined} data-game-canvas={playable&&(!!c03||!!mechanics||!!maxVariant)?true:undefined}
   className={"play-stage replay-stage "+(max?"play-stage--challenge":"play-stage--nova")} aria-labelledby="practice-title">
  <div className="play-stage__content max-story">
   <header className="direct-replay-heading"><span className="tag">Práctica · sin nuevos méritos</span>{currentFormName&&<span className="tag" data-current-form>Forma actual: {currentFormName}</span>}<h1 id="practice-title" className="play-heading">{HEROES[scope.hero].story}</h1></header>
   {error&&<p className="feedback" role="alert">No se ha podido {ready?"guardar la práctica. Tu aventura original se conserva.":"abrir la práctica."}{!ready&&<button type="button" className="button button--ghost" onClick={()=>setRetry(v=>v+1)}>Reintentar</button>}</p>}
   {!ready&&!error&&!conflict&&<p role="status">Abriendo práctica…</p>}
   {conflict&&<div className="feedback" data-replay-conflict role="alert">
    <p>{beforeOpening?"Ya hay una práctica a medias.":"La práctica guardada cambió en otra pestaña o al importar una copia. Este intento no se guardó."}</p>
    {conflict.status==="resume"&&<button ref={recoverButton} type="button" className="button button--ghost" disabled={busy} onClick={()=>reopen(true)}>Abrir el punto guardado</button>}
    {conflict.status==="other"&&<>
     <p data-replay-other-journey={conflict.destination===null?"completo":"reto"}>El punto guardado es de {conflict.destination===null?"la aventura completa":"un reto individual"}. {conflict.canStartHere?"Puedes abrirlo o empezar este recorrido. Si empiezas aquí, el punto se reemplazará cuando confirmes.":"Este recorrido ya no está disponible en la partida actual."}</p>
     <div className="play-actions replay-choice-actions">
     <button ref={recoverButton} type="button" className="button button--ghost" disabled={busy} onClick={()=>reopen(true,{hero:scope.hero,destination:conflict.destination??undefined})}>Abrir {conflict.destination===null?"la aventura completa":"el reto guardado"}</button>
     {conflict.canStartHere&&<button type="button" className="button button--ghost" disabled={busy} onClick={()=>reopen(false)}>Empezar aquí</button>}
     </div>
    </>}
    {conflict.status==="none"&&<>
     <p data-replay-other-journey="ninguno">No hay ningún punto guardado para este recorrido.</p>
     {conflict.canStartHere?<button ref={recoverButton} type="button" className="button button--ghost" disabled={busy} onClick={()=>reopen(false)}>Empezar aquí</button>:<p>Este recorrido ya no está disponible en la partida actual.</p>}
    </>}
   </div>}
   {playable&&resumeStatus!=="fresh"&&<p role="status" data-replay-resume={resumeStatus}>{resumeStatus==="resumed"?"Práctica reanudada desde el último punto guardado.":"El punto de práctica anterior no es compatible. Puedes empezar este recorrido sin cambiar tu aventura."}</p>}
   {playable&&stage==="N1"&&<article className="nova-story-panel">
    <img className="nova-story-environment" alt={max?"Campo de los Ensayos":"Ciudadela de Sylzei"} src={max?ENVIRONMENT_ART.campoEnsayos:ENVIRONMENT_ART.ciudadela}/>
    <p>{maxIntro?.nodeKind==="VIDEO_STAGE"?maxIntro.fallbackNarrativeText:novaNode?.nodeKind==="VIDEO_STAGE"?novaNode.fallbackNarrativeText:"Vuelve a explorar con "+scope.hero+"."}</p>
    <button type="button" className="button button--primary" disabled={busy} onClick={()=>continueStage("N1")}>{max?"Activar Visión de Patrones":"Investigar la conexión"}</button>
   </article>}
   {playable&&c03&&(c03.confirmed?<div className="c03-next" data-practice-saved={c03.step}>
    <SceneCompanion name="Max" art={maxSceneBody(1)} state="result"/><p role="status">¡Reflejo comprobado! Tu mérito original se conserva.</p>
    <button type="button" className="button button--primary" disabled={busy} onClick={finishC03}>{c03.step==="C"?"Continuar":"Siguiente"}</button>
   </div>:<MaxC03Board key={round+c03.step} slotId={save.slotId} step={c03.step} busy={busy} tier={1} guided={c03.guided} muted={muted}
    failed={feedback?.kind==="error"} onSubmit={sendC03} onGuide={()=>void commit({...c03,guided:true})} onDraftChange={onDraftChange}/>)}
   {playable&&maxCursor&&maxVariant?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&content&&<>
    {maxCursor.confirmed?<div className="c03-next" data-practice-saved={maxVariant.id}>
      <SceneCompanion name="Max" art={maxSceneBody(1)} state="result"/><p role="status">¡Equilibrio comprobado! No se repite el mérito.</p>
      <button type="button" className="button button--primary" disabled={busy} onClick={nextMax}>Continuar</button>
     </div>:<MaxStoryBoard key={round+maxVariant.id} params={maxVariant.mechanic} boards={content.bundle.diagnosticBoards[maxVariant.id]??[]} solution={content.bundle.solutions[maxVariant.id]??[]}
      onSubmit={submitMax} onDraftChange={onDraftChange} busy={busy} guided={maxCursor.guided} contextualTravel={stage==="N2"} muted={muted} result={feedback}
      companionArt={maxSceneBody(1)} companionBody={maxSceneBody(1)} help={<button type="button" className="button button--ghost" disabled={busy} onClick={()=>void commit({...maxCursor,guided:true})}>Mostrar guía de Max</button>}/>}
   </>}
   {playable&&mechanics&&nv&&novaCursor&&<CausalRelayCanvas key={round+nv.id} params={mechanics} selected={novaCursor.sequence} revealed={novaCursor.guided} transfer={stage==="N3"} muted={muted} busy={busy} onAction={actNova} onAdvance={advanceNova}/>}
   {playable&&(closure||stageDone)&&<section className="story-finish">
     {closure&&(max&&repaired?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&content?<MaxRestoredCore params={repaired.mechanic} solution={content.bundle.solutions[repaired.id]??[]} companionArt={maxSceneBody(1)}/>:
      !max?<div className="nova-closure-world" style={{backgroundImage:"url("+ENVIRONMENT_ART.ciudadela+")"}}><SceneCompanion name="Nova" art={SCENE_COMPANIONS.novaExplorer} state="result"/><strong>¡Conexiones restauradas!</strong></div>:null)}
     <p role="status">{closure?"¡Has llegado al cierre!":"Práctica terminada."} El progreso y los méritos de tu aventura se conservan.</p>
     <button type="button" className="button button--primary" disabled={busy} onClick={()=>advance(replayEntry(scope),true)}>Volver a jugar</button>
    </section>}
   {playable&&feedback?.kind==="error"&&<p role="status" className="replay-warning">Aún no coincide. {feedback.nextCheck} Puedes volver a comprobar.</p>}
   <button type="button" className="button button--ghost replay-exit" disabled={busy} onClick={e=>onBack(e.currentTarget)}>{backLabel}</button>
  </div>
 </section>;
}
