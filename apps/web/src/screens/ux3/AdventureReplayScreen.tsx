import React,{useEffect,useRef,useState} from "react";
import type {MaxC03Step,SaveSlot} from "@sylzei/content-schemas";
import {evaluateAxialSymmetryR1,evaluateCausalDagR2,type PlayerMechanicResponse} from "@sylzei/core";
import {validateMaxC03Answer,c03Steps,type C03Answer} from "../../content/max-c03.js";
import {evaluateRelayActivation,NOVA_ADVENTURE_CANDIDATE} from "../../content/nova-adventure.js";
import {ENVIRONMENT_ART} from "../../content/media.js";
import {MaxC03Board} from "../../mechanics/MaxC03Board.js";
import {MaxStoryBoard,MaxRestoredCore} from "../../mechanics/MaxStoryBoard.js";
import {CausalRelayCanvas} from "../../mechanics/CausalRelayCanvas.js";
import {SceneCompanion,SCENE_COMPANIONS,maxSceneBody} from "../../mechanics/SceneCompanion.js";
import {loadMaxStoryContent,type MaxStoryContent} from "../../storage/max-story.js";
import {saveReplayCheckpoint,validateReplay,type ReplayScope} from "../../storage/adventure-replay.js";
import {novaVariant,type NovaAction} from "../../storage/nova-story.js";
import {gameCue} from "../../utils/gameAudio.js";
import {HEROES} from "./hero-data.js";

const start=(scope:ReplayScope)=>scope.destination===undefined?"N1":scope.hero==="Max"?"N"+(scope.destination+2):"N"+(scope.destination+1);
const legacyMaxStages:Record<string,"N2"|"N3"|"N4">={N2:"N2",N3:"N3",N4:"N4"};
export function AdventureReplayScreen({save,scope,onBack,backLabel,onSavingChange,onDraftChange}:{save:SaveSlot;scope:ReplayScope;onBack:(trigger:HTMLButtonElement)=>void;backLabel:string;onSavingChange:(v:boolean)=>void;onDraftChange:(v:boolean)=>void}){
 const max=scope.hero==="Max",muted=save.audioMuted;
 const [stage,setStage]=useState(()=>start(scope));
 const [content,setContent]=useState<MaxStoryContent|null>(null);
 const [usesC03,setUsesC03]=useState(false);
 const [ready,setReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const [feedback,setFeedback]=useState<{kind:"success"|"error";serial:number}>();
 const [round,setRound]=useState(0),[c03Step,setC03Step]=useState(0),[confirmed,setConfirmed]=useState<MaxC03Step|null>(null);
 const [variantIndex,setVariantIndex]=useState(0),[sequence,setSequence]=useState<string[]>([]),[guided,setGuided]=useState(false);
 const lock=useRef(false),serial=useRef(0);
 const isC03=max&&stage==="N2"&&usesC03;
 const currentMaxStage=legacyMaxStages[stage];
 const maxVariant=max&&currentMaxStage?content?.bundle.variants.find(v=>v.id===content.bundle.storyRoute[currentMaxStage][variantIndex]):undefined;
 const nv=!max?novaVariant(stage):undefined;
 const mechanics=nv?.mechanic.mechanicType==="R2_CAUSAL_DAG"?nv.mechanic:undefined;
 const closure=max?stage==="N5":stage==="N4";
 const stageDone=stage==="done";
 const mutedCue=(kind:"success"|"error")=>gameCue(kind,muted);
 function signal(kind:"success"|"error"){setFeedback({kind,serial:++serial.current});mutedCue(kind);}
 useEffect(()=>{onSavingChange(busy);},[busy,onSavingChange]);
 useEffect(()=>()=>onSavingChange(false),[onSavingChange]);
 useEffect(()=>{
  let active=true;setError(false);setReady(false);
  void (async()=>{
   try{
    const saved=await validateReplay(save.slotId,scope);
    const c=max?await loadMaxStoryContent():null;
    if(active){setContent(c);setUsesC03(!!saved.maxC03);setReady(true);}
   }catch{if(active)setError(true);}
  })();
  return()=>{active=false;};
 },[save.slotId,scope,max,retry]);
 async function commit(step:string,after:()=>void){
  if(lock.current)return false;
  lock.current=true;setBusy(true);setError(false);
  try{await saveReplayCheckpoint(save.slotId,scope,step);after();return true;}
  catch{setError(true);return false;}
  finally{lock.current=false;setBusy(false);}
 }
 function resetDraft(){setFeedback(undefined);setGuided(false);setSequence([]);onDraftChange(false);}
 function advance(next:string){resetDraft();setStage(next);setVariantIndex(0);setC03Step(0);setConfirmed(null);}
 function continueStage(){advance(scope.destination!==undefined?"done":"N"+(Number(stage[1])+1));}
 function sendC03(answer:C03Answer){
  if(lock.current)return;
  if(!validateMaxC03Answer(save.slotId,answer)){signal("error");return;}
  void commit("N2-"+answer.step,()=>{setConfirmed(answer.step);onDraftChange(false);signal("success");});
 }
 function finishC03(){if(confirmed==="C")continueStage();else{setConfirmed(null);setFeedback(undefined);setC03Step(i=>i+1);setGuided(false);}}
 function submitMax(response:PlayerMechanicResponse){
  if(lock.current||maxVariant?.mechanic.mechanicType!=="R1_AXIAL_SYMMETRY"||response.mechanicType!=="R1_AXIAL_SYMMETRY")return;
  if(evaluateAxialSymmetryR1(maxVariant.mechanic,response).outcomeBand!=="SATISFIED"){signal("error");return;}
  void commit(maxVariant.id,()=>{onDraftChange(false);signal("success");});
 }
 function nextMax(){
  if(currentMaxStage&&variantIndex+1<(content?.bundle.storyRoute[currentMaxStage].length??0)){resetDraft();setVariantIndex(v=>v+1);}
  else continueStage();
 }
 async function actNova(action:NovaAction):Promise<boolean|null>{
  if(!mechanics||lock.current)return null;
  if(action.kind==="activate"){
   const next=evaluateRelayActivation(mechanics,sequence,action.id);
   if(!next.accepted)return true;
   return await commit(stage+"-"+action.id,()=>setSequence(next.sequence))?false:null;
  }
  if(action.kind==="help")return await commit(stage+"-pista",()=>setGuided(true))?false:null;
  if(action.kind==="reset"||action.kind==="undo")return await commit(stage+"-ajuste",()=>{
   setSequence(action.kind==="reset"?[]:sequence.slice(0,-1));if(action.kind==="reset")setGuided(false);
  })?false:null;
  return null;
 }
 function advanceNova(){if(mechanics&&evaluateCausalDagR2(mechanics,sequence).outcomeBand==="SATISFIED")continueStage();}
 const c03Answer=c03Steps[c03Step]!;
 const repaired=content?.bundle.variants.find(v=>v.id===content.bundle.storyRoute.N4[0]);
 const novaNode=NOVA_ADVENTURE_CANDIDATE.nodes.find(n=>n.id===stage);
 const maxIntro=content?.bundle.adventure.nodes.find(n=>n.id==="N1");
 return <section data-adventure-practice={max?"max":"nova"} data-game-canvas={ready&&(isC03||!!mechanics||!!maxVariant)?true:undefined}
   className={"play-stage replay-stage "+(max?"play-stage--challenge":"play-stage--nova")} aria-labelledby="practice-title">
  <div className="play-stage__content max-story">
   <header className="direct-replay-heading"><span className="tag">Práctica · sin nuevos méritos</span><h1 id="practice-title" className="play-heading">{HEROES[scope.hero].story}</h1></header>
   {error&&<p className="feedback" role="alert">No se ha podido {ready?"guardar la práctica. Tu aventura original se conserva.":"abrir la práctica."}{!ready&&<button type="button" className="button button--ghost" onClick={()=>setRetry(v=>v+1)}>Reintentar</button>}</p>}
   {!ready&&!error&&<p role="status">Abriendo práctica…</p>}
   {ready&&stage==="N1"&&<article className="nova-story-panel">
    <img className="nova-story-environment" alt={max?"Campo de los Ensayos":"Ciudadela de Sylzei"} src={max?ENVIRONMENT_ART.campoEnsayos:ENVIRONMENT_ART.ciudadela}/>
    <p>{maxIntro?.nodeKind==="VIDEO_STAGE"?maxIntro.fallbackNarrativeText:novaNode?.nodeKind==="VIDEO_STAGE"?novaNode.fallbackNarrativeText:"Vuelve a explorar con "+scope.hero+"."}</p>
    <button type="button" className="button button--primary" onClick={()=>advance(scope.destination===0&&!max?"done":"N2")}>{max?"Activar Visión de Patrones":"Investigar la conexión"}</button>
   </article>}
   {ready&&isC03&&(confirmed?<div className="c03-next" data-practice-saved={confirmed}>
    <SceneCompanion name="Max" art={maxSceneBody(1)} state="result"/><p role="status">¡Reflejo comprobado! Tu mérito original se conserva.</p>
    <button type="button" className="button button--primary" onClick={finishC03}>{confirmed==="C"?"Continuar":"Siguiente"}</button>
   </div>:<MaxC03Board key={c03Answer} slotId={save.slotId} step={c03Answer} busy={busy} tier={1} guided={guided} muted={muted}
    failed={feedback?.kind==="error"} onSubmit={sendC03} onGuide={()=>void commit("N2-pista",()=>setGuided(true))} onDraftChange={onDraftChange}/>)}
   {ready&&maxVariant?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&content&&<>
    {feedback?.kind==="success"?<div className="c03-next" data-practice-saved={maxVariant.id}>
      <SceneCompanion name="Max" art={maxSceneBody(1)} state="result"/><p role="status">¡Equilibrio comprobado! No se repite el mérito.</p>
      <button type="button" className="button button--primary" onClick={nextMax}>Continuar</button>
     </div>:<MaxStoryBoard key={round+maxVariant.id} params={maxVariant.mechanic} boards={content.bundle.diagnosticBoards[maxVariant.id]??[]} solution={content.bundle.solutions[maxVariant.id]??[]}
      onSubmit={submitMax} onDraftChange={onDraftChange} busy={busy} guided={guided} contextualTravel={stage==="N2"} muted={muted} result={feedback}
      companionArt={maxSceneBody(1)} companionBody={maxSceneBody(1)} help={<button type="button" className="button button--ghost" onClick={()=>void commit(stage+"-pista",()=>setGuided(true))}>Mostrar guía de Max</button>}/>}
   </>}
   {ready&&mechanics&&nv&&<CausalRelayCanvas key={round+nv.id} params={mechanics} selected={sequence} revealed={guided} transfer={stage==="N3"} muted={muted} busy={busy} onAction={actNova} onAdvance={advanceNova}/>}
   {ready&&(closure||stageDone)&&<section className="story-finish">
     {closure&&(max&&repaired?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&content?<MaxRestoredCore params={repaired.mechanic} solution={content.bundle.solutions[repaired.id]??[]} companionArt={maxSceneBody(1)}/>:
      !max?<div className="nova-closure-world" style={{backgroundImage:"url("+ENVIRONMENT_ART.ciudadela+")"}}><SceneCompanion name="Nova" art={SCENE_COMPANIONS.novaExplorer} state="result"/><strong>¡Conexiones restauradas!</strong></div>:null)}
     <p role="status">{closure?"¡Has llegado al cierre!":"Práctica terminada."} El progreso y los méritos de tu aventura se conservan.</p>
     <button type="button" className="button button--primary" onClick={()=>{setRound(v=>v+1);advance(start(scope));}}>Volver a jugar</button>
    </section>}
   {feedback?.kind==="error"&&<p role="status" className="replay-warning">Aún no coincide. Puedes corregir tu respuesta y volver a comprobar.</p>}
   <button type="button" className="button button--ghost replay-exit" disabled={busy} onClick={e=>onBack(e.currentTarget)}>{backLabel}</button>
  </div>
 </section>;
}
