import {maxCorrection,maxConceptHint} from "../mechanics/max-feedback.js";
import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import type {MaxC03Step,SaveSlot} from "@sylzei/content-schemas";
import {c03Steps,type C03Answer} from "../content/max-c03.js";
import {MaxC03Board} from "../mechanics/MaxC03Board.js";
import type {PlayerMechanicResponse} from "@sylzei/core";
import {ImmersiveBackdrop} from "../components/ImmersiveBackdrop.js";
import {ENVIRONMENT_ART} from "../content/media.js";
import {MaxStoryBoard,MaxRestoredCore} from "../mechanics/MaxStoryBoard.js";
import {SceneCompanion,maxSceneBody} from "../mechanics/SceneCompanion.js";
import {IllustratedStoryScene} from "../media/IllustratedStoryScene.js";
import {ChallengeAudio} from "../media/ChallengeAudio.js";
import {confirmMaxPresentation} from "../storage/db.js";
import {loadMaxStoryContent,openMaxStory,advanceMaxIntro,actMaxC03,recordStoryAssistance,submitStoryTurn,finishMaxStory,
 readMaxPractice,maxFormName,recordPracticeAssistance,submitPracticeTurn,type MaxPracticeSnapshot,
 type MaxStoryContent,type MaxStorySnapshot} from "../storage/max-story.js";
import {CampoLearning} from "../exploration/CampoLearning.js";
import {campoRestoration,maxLearningActivities} from "../exploration/campo-journey.js";
import {CampoStoryBackdrop} from "../exploration/CampoStoryBackdrop.js";
import {MaxJourneyVista,type CampoEntry} from "../exploration/MaxJourneyVista.js";
import "./max-story.css";
import {useMaxPracticeEntry} from "./ux3/use-max-practice-entry.js";
import {gameCue} from "../utils/gameAudio.js";

const creditLabel={NONE:"Sin etapas acreditadas",COMPREHENDED:"Comprender",APPLIED:"Comprender y Aplicar",CONSOLIDATED:"Comprender, Aplicar y Consolidar"} as const;
const clock=()=>new Date().toISOString();
type Journey={content:MaxStoryContent;snapshot:MaxStorySnapshot};
export function MaxStoryScreen({save,onBack,backLabel,onReplay,onPractice,onDraftChange,onSavingChange,initialPractice=false,initialC03Replay=false,campoEntry=null}:{save:SaveSlot;onBack:(trigger:HTMLButtonElement)=>void;backLabel:string;onReplay:()=>void;onPractice:()=>void;onDraftChange:(dirty:boolean)=>void;onSavingChange:(saving:boolean)=>void;initialPractice?:boolean;initialC03Replay?:boolean;campoEntry?:CampoEntry|null}){
 const [journey,setJourney]=useState<Journey|null>(null);
 const [error,setError]=useState("");
 const [feedback,setFeedback]=useState("");
 const [helpRequest,setHelpRequest]=useState<string|null>(null);
 const [helpStatus,setHelpStatus]=useState("");
 const [busy,setBusy]=useState(false);
 const [sealTravel,setSealTravel]=useState(false);
 const [guided,setGuided]=useState(false);
 const [successCount,setSuccessCount]=useState(0);
 const [feel,setFeel]=useState<{kind:"success"|"error";serial:number;variant?:string;codes?:readonly string[]}>();
 const feelSerial=useRef(0);
 const reactTo=(kind:"success"|"error",variant?:string,codes?:readonly string[])=>{setFeel({kind,variant,codes,serial:++feelSerial.current});gameCue(kind,save.audioMuted);};
 const [revision,setRevision]=useState(0);
 const session=useRef<string>(crypto.randomUUID());
 const running=useRef(false);
 const [practiceMode,setPracticeMode]=useState(initialPractice);
 const [practice,setPractice]=useState<MaxPracticeSnapshot|null>(null);
 const [practiceId,setPracticeId]=useState<string|null>(null);
 // Only this live flow knows which committed turn produced its pending presentation.
 const triggeredPresentation=useRef<string|undefined>(undefined);
 const practiceSession=useRef("practice_"+crypto.randomUUID());
 const [c03Confirmed,setC03Confirmed]=useState<MaxC03Step|null>(null);
 const c03Continue=useRef<HTMLButtonElement>(null);
 useEffect(()=>{if(c03Confirmed)c03Continue.current?.focus();},[c03Confirmed]);

 // Before paint: the shell must stop refusing to leave in the same frame that enables the buttons.
 useLayoutEffect(()=>{onSavingChange(busy);},[busy,onSavingChange]);
 useEffect(()=>()=>onSavingChange(false),[onSavingChange]);
 useEffect(()=>{
  let active=true;
  triggeredPresentation.current=undefined;setError("");setJourney(null);setBusy(true);
  void (async()=>{
   try{
    const content=await loadMaxStoryContent();const snapshot=await openMaxStory(content,save.slotId,clock());
    const prepared=initialPractice&&snapshot.narrative.status==="COMPLETED"?await readMaxPractice(content,{slotId:save.slotId,sessionId:practiceSession.current}):null;
    if(active){setJourney({content,snapshot});setPractice(prepared);setPracticeMode(!!prepared);}
   }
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
 const back=()=> <button type="button" className="button button--ghost story-context-back" disabled={busy} onClick={e=>onBack(e.currentTarget)}>{backLabel}</button>;
 const j=journey;
 const anotherMax=useMaxPracticeEntry(save.slotId,!practiceMode&&j?.snapshot.narrative.status==="COMPLETED");
 if(!j)return <section className="play-stage"><div className="play-stage__content">
  {back()}<h1>Max y el misterio de la simetría</h1>{error?<><p role="alert">{error}</p><button className="button button--primary" onClick={()=>setRevision(v=>v+1)}>Reintentar</button></>:<p role="status">Abriendo tu aventura…</p>}
  </div></section>;
 const {content:c,snapshot:s}=j;
 const node=c.bundle.adventure.nodes.find(n=>n.id===s.narrative.currentNodeId);
 const v=s.variant, complete=s.narrative.status==="COMPLETED",pending=s.pendingPresentations[0];
 const actualForm=maxFormName(c,s.character.currentFormTier);
 const pendingForm=pending?maxFormName(c,pending.toFormTier):undefined;
 const announceForm=!!pending&&pending.presentationId===triggeredPresentation.current&&!!pendingForm;
 const presentationLabel=pendingForm?"Continuar con Max "+pendingForm:"Ver la presentación guardada";
 const currentForm=actualForm?<span data-current-form>Forma actual: {actualForm}</span>:null;
 const evolutionMessage=announceForm?<p data-new-form role="status">Max ha cambiado de forma: {pendingForm}.</p>:null;
 const displayTier=complete?s.character.currentFormTier:pending?pending.fromFormTier:s.character.currentFormTier;
 const form=c.max.forms.find(f=>f.formTier===displayTier)??c.max.forms[0]!;
 const formLabel=maxFormName(c,displayTier)??form.canonicalDisplayName;
 const step=s.narrative.currentNodeId;
 const inCampo=!!campoEntry&&!initialC03Replay&&!practiceMode;
 const stage=campoRestoration(s.narrative,step==='N3'&&s.variant?.id===c.bundle.storyRoute.N3[1]);
 const presentedArt=maxSceneBody(displayTier);
 const stageFlash=feel?.kind==='success'?feel.serial:0;
 const activities=maxLearningActivities(s.narrative,s.competency.exposureRecorded,!!campoEntry?.reflectionAligned);
 const heading=(id:string)=><header className="gx3-campo-header">
  {back()}
  <p>Campo de los Ensayos <span className="p1-prototype-badge">Arte provisional</span></p>
  <h1 id={id} className="play-heading">{c.bundle.adventure.title}</h1>
 </header>;
 const scenery=(at:string)=><CampoStoryBackdrop node={at} stage={at==='N1'?'lit':stage} art={presentedArt} evolved={displayTier===2} aligned={!!campoEntry?.reflectionAligned} flash={stageFlash}/>;
 const learning=()=>!initialC03Replay&&!practiceMode&&<CampoLearning reading={{stage:s.competency.accreditedStage,transfer:s.competency.transferVerified,formTier:s.character.currentFormTier,formLabel:c.max.forms.find(f=>f.formTier===s.character.currentFormTier)?.canonicalDisplayName??form.canonicalDisplayName,...activities,pending:!!pending,storyStatus:s.narrative.status,capabilities:c.max.capabilities.filter(cap=>cap.unlockMode!=="INNATE_INITIAL"&&cap.requiredFormTier<=s.character.currentFormTier&&s.character.unlockedCapabilityIds.includes(cap.id)).map(cap=>cap.name)}}/>;

 const storyGuided=guided||(step==="N2"&&s.previouslyRevealedA2);
 const title=node?.nodeKind==="CHALLENGE_STAGE"?v?.title:node?.title;
 const repaired=c.bundle.variants.find(x=>x.id===c.bundle.storyRoute.N4[0]);
 const practiceVariant=practice?.options.find(o=>o.variant.id===practiceId)?.variant;
 const c03=s.narrative.maxC03;
 const c03Active=!!c03&&(initialC03Replay||step==="N2"||c03Confirmed!==null);
 const c03Stage=c03Steps[(initialC03Replay?c03?.replay:c03?.steps)?.length??0];
 const sendC03=(action:Parameters<typeof actMaxC03>[1]["action"])=>void perform(async()=>{
  const result=await actMaxC03(c,{slotId:save.slotId,timestampIso:clock(),replay:initialC03Replay,replayRound:c03?.replayRound??0,action});
  update(result.snapshot);
  if(action.kind==="answer"){
   if(result.accepted){reactTo("success");setC03Confirmed(action.answer.step);setFeedback("");setSuccessCount(n=>n+1);}
   else {reactTo("error");setFeedback("Aún no coincide con el reflejo. Puedes corregir tu respuesta sin perder el avance.");}
  }else setFeedback("");
 });
 function submitC03(answer:C03Answer){sendC03({kind:"answer",answer,eventId:crypto.randomUUID()});}
 const practiceContext=()=>({slotId:save.slotId,sessionId:practiceSession.current});
 function applyPractice(next:MaxPracticeSnapshot){setPractice(next);update(next.story);}
 function choosePractice(id:string){
  void perform(async()=>{
   const next=await readMaxPractice(c,practiceContext());
   const option=next.options.find(o=>o.variant.id===id);
   if(!option||next.story.pendingPresentations.length||next.used>=next.cap)throw Error("No disponible");
   applyPractice(next);setPracticeId(id);setGuided(false);setFeel(undefined);setFeedback("");
  });
 }
 function practiceHelp(level:"A1"|"A2"){
  if(!practiceVariant)return;
  setHelpStatus("");setHelpRequest(practiceVariant.id);
  void perform(async()=>{
   await recordPracticeAssistance(c,{...practiceContext(),variantId:practiceVariant.id,level});
   if(level==="A2"){setGuided(true);setHelpStatus("La guía se ha guardado. Puedes continuar practicando.");}
   else setHelpStatus(maxConceptHint(practiceVariant.mechanic.conceptualHintText,feel?.variant===practiceVariant.id?feel?.codes??[]:[]));
  });
 }
 function practiceSubmit(playerResponse:PlayerMechanicResponse){
  if(!practiceVariant)return;
  void perform(async()=>{
   const out=await submitPracticeTurn(c,{...practiceContext(),variantId:practiceVariant.id,eventId:crypto.randomUUID(),timestampIso:clock(),playerResponse});
   if(out.result.kind==="COMMITTED"&&out.result.resolution.pendingPresentationToEnqueue){
    triggeredPresentation.current=out.result.resolution.pendingPresentationToEnqueue.presentationId;
   }
   applyPractice(out.practice);
   if(out.result.kind!=="COMMITTED")return;
   const rubric=out.result.resolution.rubricOutcome;
   reactTo(rubric.outcomeBand==="SATISFIED"?"success":"error",practiceVariant.id,rubric.diagnosticCodes);
   if(rubric.outcomeBand==="SATISFIED"){
    setSuccessCount(n=>n+1);setPracticeId(null);setGuided(false);
    setFeedback(out.result.resolution.evidenceRecord.evidenceRole==="PRACTICE"||out.result.resolution.evidenceRecord.evidenceRole==="RETENTION_CHECK"?"Reto resuelto. Has practicado sin repetir el mérito anterior.":"Reto resuelto. Tu aprendizaje se ha guardado.");
   }else if(rubric.autoTriggeredRevealA2){setGuided(true);setFeedback("Max te acompaña con una guía. Puedes probar de nuevo.");}
   else setFeedback(maxCorrection(rubric.diagnosticCodes)??"Revisa las parejas de piezas y sus direcciones. Puedes volver a intentarlo.");
  });
 }
 function acknowledgePractice(){
  if(!pending)return;
  void perform(async()=>{await confirmMaxPresentation(save.slotId,pending.presentationId);applyPractice(await readMaxPractice(c,practiceContext()));});
 }

 function update(snapshot:MaxStorySnapshot){setJourney({content:c,snapshot});}
 async function assistance(level:"A1"|"A2"){
  if(!v||sealTravel)return;
  setHelpStatus("");setHelpRequest(v.id);
  await perform(async()=>{
   await recordStoryAssistance(c,{slotId:save.slotId,variantId:v.id,sessionId:session.current,level});
   const message=level==="A2"?"Max te muestra cómo restaurar el equilibrio. Practica con calma; podrás seguir la historia.":maxConceptHint(v.mechanic.conceptualHintText,feel?.variant===v.id?feel?.codes??[]:[]);
   if(level==="A2")setGuided(true);
   if(v.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&v.mechanic.subMode==="DIAGNOSTIC_MULTI_SEAL")setFeedback(message);
   else setHelpStatus(message);
  });
 }
 function submit(playerResponse:PlayerMechanicResponse){
  if(!v)return;
  setHelpRequest(null);setHelpStatus("");
  void perform(async()=>{
   const result=await submitStoryTurn(c,{slotId:save.slotId,variantId:v.id,eventId:crypto.randomUUID(),sessionId:session.current,timestampIso:clock(),playerResponse});
   const changed=result.snapshot.variant?.id!==v.id;
   update(result.snapshot);
   if(changed)setGuided(false);
   if(result.result.kind==="COMMITTED"){
    triggeredPresentation.current=result.result.resolution.pendingPresentationToEnqueue?.presentationId??triggeredPresentation.current;
    const rubric=result.result.resolution.rubricOutcome;
    reactTo(rubric.outcomeBand==="SATISFIED"?"success":"error",v.id,rubric.diagnosticCodes);
   if(rubric.outcomeBand==="SATISFIED"){setSuccessCount(n=>n+1);setFeedback(step==="N2"?"¡Los dos descubrimientos están guardados! Max ya sabe qué falla. Ahora construye las parejas que faltan.":"¡Equilibrio restaurado! Max ha activado otra parte de la pasarela.");}
    else if(rubric.autoTriggeredRevealA2){setGuided(true);setFeedback("Max te acompaña con una guía. Puedes probar de nuevo.");}
    else setFeedback(maxCorrection(rubric.diagnosticCodes)??"Observa las parejas de piezas y sus direcciones. Puedes intentarlo otra vez.");
   }
  });
 }
 if(c03Active){
  return <section className="play-stage play-stage--challenge" data-game-canvas="true" data-max-c03="true" data-c03-replay={initialC03Replay} data-campo-adventure={inCampo?true:undefined} data-gx3-campo={inCampo?true:undefined} data-story-node="N2" aria-labelledby="max-c03-title">
   {inCampo&&scenery("N2")}
   <div className="play-stage__content max-story">
    {inCampo?heading('max-c03-title'):<>{back()}<p className="eyebrow">{initialC03Replay?<>Práctica de simetría · {currentForm}</>:"Aventura de Max · Logizei"}</p>
    <h1 id="max-c03-title" className="play-heading">{c.bundle.adventure.title}</h1></>}
    {!inCampo&&!initialC03Replay&&<div className="story-trail" aria-label="Etapas de la aventura">{["Descubrir","Investigar","Construir","Reparar","Restaurar"].map((label,i)=><span key={label} aria-current={i===1?"step":undefined}>{i+1}. {label}</span>)}</div>}
    {inCampo&&<MaxJourneyVista node="N2" entry={campoEntry}/>}
    {error&&<p className="feedback" role="alert">{error}</p>}
    {feedback&&<p className="feedback" role="status">{feedback}</p>}
    {c03Confirmed?<div className="c03-next" data-c03-confirmed={c03Confirmed}>
     <SceneCompanion name="Max" art={maxSceneBody(displayTier)} state="result"/><p role="status">{c03Confirmed==="C"?(initialC03Replay?"Práctica terminada. No se repite el mérito anterior.":"¡Reflejo reparado! Los tres pasos y el avance de la aventura se han guardado."):"¡Correcto! La respuesta se ha guardado como práctica."}</p>
     <button ref={c03Continue} type="button" className="button button--primary" onClick={()=>{setFeel(undefined);setC03Confirmed(null);}}>{c03Confirmed==="C"?(initialC03Replay?"Ver resultado":"Continuar aventura"):"Siguiente"}</button>
    </div>:c03Stage?<MaxC03Board key={c03Stage} slotId={save.slotId} step={c03Stage} busy={busy} tier={displayTier}
     inCampo={!!campoEntry&&!initialC03Replay} guided={c03!.guided.includes(c03Stage)} muted={save.audioMuted} failed={feel?.kind==="error"} onSubmit={submitC03} onGuide={()=>sendC03({kind:"hint",step:c03Stage})} onDraftChange={onDraftChange}/>:<div className="c03-next" data-c03-replay-complete>
      <p role="status">Reto repetido como práctica. Tu aventura conserva un solo hito.</p>
      <button type="button" className="button button--ghost" onClick={()=>sendC03({kind:"restart"})} disabled={busy}>Practicar otra vez</button>{" "}

     </div>}
    {learning()}
    <ChallengeAudio muted={save.audioMuted} successCount={successCount}/>
   </div>
  </section>;
 }
 if(practiceMode&&practice){
  const active=practiceVariant;
  const fresh=practice.options.filter(o=>o.fresh);
  const choices=[...practice.options].sort((a,b)=>Number(b.fresh)-Number(a.fresh));
  const tier=pending?pending.fromFormTier:s.character.currentFormTier;
  const practiceForm=c.max.forms.find(f=>f.formTier===tier)??c.max.forms[0]!;
  return <section className="play-stage play-stage--challenge" data-game-canvas={active?true:undefined} aria-label="Práctica voluntaria de Max" data-max-practice="" data-practice-used={practice.used} data-practice-cap={practice.cap} data-story-completed={complete}>
   <div className="play-stage__content max-story">
    {back()}<p className="eyebrow">Logizei · Práctica voluntaria{currentForm&&<> · {currentForm}</>}</p>
    <h1 className="play-heading">Seguir practicando con Max</h1>
    <p>Tu aventura ya está completada. Puedes elegir otro reto o salir de la práctica cuando quieras.</p>
    {error&&<p role="alert" className="feedback">{error}</p>}
    {feedback&&<p role="status" className="feedback">{feedback}</p>}
    <p role="status">{practice.used} de {practice.cap} retos de práctica comprobados en esta sesión.</p>
    {pending?<div className="story-finish" data-practice-evolution=""><h2>Presentación guardada</h2>{evolutionMessage}<p>Puedes ver la presentación antes de continuar.</p>
     <button className="button button--primary" disabled={busy} onClick={acknowledgePractice}>{presentationLabel}</button></div>:
     active&&active.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"?<div data-practice-variant={active.id} data-guided={guided}>
      <h2>{active.title}</h2><p>{active.promptText}</p>
      <ChallengeAudio muted={save.audioMuted} successCount={successCount}/>
      <MaxStoryBoard key={active.id} params={active.mechanic} boards={c.bundle.diagnosticBoards[active.id]??[]} solution={c.bundle.solutions[active.id]??[]} guided={guided} busy={busy} companionArt={practiceForm.assetPath} companionBody={maxSceneBody(tier)} onSubmit={practiceSubmit} onDraftChange={onDraftChange} muted={save.audioMuted} result={feel?.variant===active.id?feel:undefined}
       helpStatus={helpRequest===active.id?helpStatus:undefined} helpError={helpRequest===active.id?error:undefined}
       help={<><button className="button button--ghost" type="button" disabled={busy} onClick={()=>practiceHelp("A1")}>Pista de Max</button><button className="button button--ghost" type="button" disabled={busy} onClick={()=>practiceHelp("A2")}>Mostrar guía de Max</button></>}/>
     </div>:practice.used>=practice.cap?<div className="story-finish" data-practice-break=""><h2>Una pausa para Max</h2><p>Has comprobado los retos disponibles de esta sesión. Puedes volver otro día o continuar más adelante, sin perder nada.</p></div>:
     <div className="practice-choices">
      {fresh.length===0&&<p data-practice-bank-exhausted="">No quedan retos nuevos de este banco. Puedes descansar o revisar un reto sin repetir su mérito.</p>}
      <h2>Elige un reto</h2>
      <div className="practice-choice-grid">{choices.map(({variant,fresh})=><button type="button" className="button button--ghost practice-choice" key={variant.id} data-practice-choice={variant.id} data-practice-fresh={fresh} disabled={busy} onClick={()=>choosePractice(variant.id)}><strong>{variant.title}</strong><span>{fresh?"Reto disponible":"Revisita · sin nuevo mérito del mismo grupo"}</span><small>{variant.id.split("_").at(-1)}</small></button>)}</div>
     </div>}

   </div>
  </section>;
 }
 return <section className="play-stage play-stage--challenge" aria-labelledby="max-story-title" data-game-canvas={node?.nodeKind==="CHALLENGE_STAGE"&&!!v?true:undefined} data-campo-adventure={inCampo?true:undefined} data-gx3-campo={inCampo?true:undefined} data-story-node={step} data-story-variant={v?.id} data-story-completed={complete}>
 {inCampo&&scenery(step)}
 {(!campoEntry&&step==="N3")&&<ImmersiveBackdrop src={ENVIRONMENT_ART.campoEnsayos}/>}
 <div className="immersive-content play-stage__content max-story">
 {inCampo?heading('max-story-title'):<><p className="eyebrow">Aventura de Max · Logizei</p>
 <div className="story-title-route"><h1 id="max-story-title" className="play-heading">{c.bundle.adventure.title}</h1>{back()}</div>
 <div className="story-trail" aria-label="Etapas de la aventura">{["N1","N2","N3","N4","N5"].map((id,i)=><span key={id} aria-current={id===step?"step":undefined}>{i+1}. {["Descubrir","Investigar","Construir","Reparar","Restaurar"][i]}</span>)}</div></>}
 {!inCampo&&step!=="N4"&&step!=="N2"&&step!=="N3"&&<div className="story-character">
  <img src={form.assetPath} alt={"Max, "+formLabel}/>
  <div><h2>Max · {formLabel}</h2><p>{step==="N1"?"Hay una parte del puente que no se ilumina. ¿Me ayudas a investigar?":step==="N2"?"Examinemos los sellos: un reflejo conserva la distancia al eje.":step==="N3"?"Construyamos las parejas que faltan.":step==="N4"?"El resonador necesita que retiremos una pieza discordante y reparemos el circuito.":"¡La pasarela vuelve a brillar!"}</p></div>
 </div>}
 {error&&<p className="feedback" role="alert">{error}</p>}
 {feedback&&<p className="feedback feedback--primary" data-confirmed-reaction={feel?.kind==="success"||undefined} role="status">{feel?.kind==="success"&&<><span className="max-confirmed-spark" aria-hidden="true">✦</span><SceneCompanion name="Max" art={maxSceneBody(displayTier)} state="result"/></>}{feedback}</p>}
 {busy&&<p className="screen-save-state" role="status">Guardando…</p>}
 {inCampo&&<MaxJourneyVista node={step} entry={campoEntry}/>}
 <h2 className="story-stage-title">{title}</h2>
 {node?.nodeKind==="VIDEO_STAGE"&&<>
  <IllustratedStoryScene key="opening" videoSrc="/assets/media/max-opening-v1.mp4"
    captionsSrc="/assets/media/max-opening-v1.es.vtt" posterSrc={node.posterSrc}
    description="Campo de los Ensayos" dialogue="¡Qué extraño! Parece que le falta algo…"
    muted={save.audioMuted} subtitles={save.subtitlesEnabled}/>
  <p>{node.fallbackNarrativeText}</p>
  <button className="button button--primary" disabled={busy} onClick={()=>void perform(async()=>{update(await advanceMaxIntro(c,save.slotId,clock()));setFeedback("");})}>Activar Visión de Patrones</button>
 </>}
 {node?.nodeKind==="CHALLENGE_STAGE"&&v?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&<div data-guided={storyGuided}>
 {step!=="N2"&&<p className="visually-hidden">{v.promptText}</p>}
 {step==="N3"&&<p className="visually-hidden">Configuración {c.bundle.storyRoute.N3.indexOf(v.id)+1} de 2</p>}
 <MaxStoryBoard key={v.id} params={v.mechanic} boards={c.bundle.diagnosticBoards[v.id]??[]} solution={c.bundle.solutions[v.id]??[]} guided={storyGuided} busy={busy} companionArt={form.assetPath} companionBody={maxSceneBody(displayTier)} onSubmit={submit} onDraftChange={onDraftChange} contextualTravel={step==="N2"} onTravelChange={setSealTravel} muted={save.audioMuted} result={feel?.variant===v.id?feel:undefined}
  helpStatus={helpRequest===v.id?helpStatus:undefined} helpError={helpRequest===v.id?error:undefined}
  help={<><button className="button button--ghost" type="button" disabled={busy||sealTravel} onClick={()=>void assistance("A1")}>Pista de Max</button>
  <button className="button button--ghost" type="button" disabled={busy||sealTravel} onClick={()=>void assistance("A2")}>Mostrar guía de Max</button></>}/>
 {step==="N2"&&<div className="story-tools"><button type="button" disabled={busy||sealTravel} onClick={()=>void assistance("A1")}>Pista de Max</button><button type="button" disabled={busy||sealTravel} onClick={()=>void assistance("A2")}>Mostrar guía de Max</button></div>}
 <ChallengeAudio muted={save.audioMuted} successCount={successCount}/>
 {storyGuided&&step!=="N2"&&<p>Práctica guiada: la ayuda se ha guardado. Puedes resolver este reto y continuar la historia.</p>}
 </div>}
 {node?.nodeKind==="CLOSURE_STAGE"&&<>
 {repaired?.mechanic.mechanicType==="R1_AXIAL_SYMMETRY"&&<MaxRestoredCore params={repaired.mechanic} solution={c.bundle.solutions[repaired.id]??[]} companionArt={maxSceneBody(displayTier)}/>}
 <IllustratedStoryScene key="closure" videoSrc="/assets/media/max-closure-v1.mp4"
    captionsSrc="/assets/media/max-closure-v1.es.vtt" posterSrc={ENVIRONMENT_ART.llanuras}
    description="Llanuras de la Práctica" dialogue="¡Lo conseguimos! ¡Qué increíble!"
    muted={save.audioMuted} subtitles={save.subtitlesEnabled}/>
 <p>{node.summaryText}</p>
 {!complete?<button className="button button--primary" disabled={busy} onClick={()=>void perform(async()=>{update(await finishMaxStory(c,save.slotId,clock()));setFeedback("");})}>Finalizar aventura</button>:
 <div className="story-finish" data-closure-summary="">
 <span className="adventure-seal">✓ Completada</span><h3>¡Misterio resuelto!</h3>
 <p data-closure-world>En la historia: {stage==="restored"?"el Campo quedó restaurado.":"la aventura quedó completada."}</p>
 <div data-closure-practiced>
  <p><strong>Tu progreso</strong></p>
  {c03&&<><p data-reflections-result>Reto de los reflejos: {c03.guided.length?"Resuelto con guía registrada":"Resuelto"} · {c03.steps.length} de {c03Steps.length} pasos comprobados.</p>
   <p data-reflections-guide>Guía que muestra la solución: {c03.guided.length?"uso registrado en el reto o al practicarlo.":"no consta que se haya usado."}</p></>}
  {s.competency.accreditedStage!=="NONE"&&<p data-closure-credit>Acreditación guardada: {creditLabel[s.competency.accreditedStage]}.</p>}
 </div>
 <p>{currentForm}</p>{evolutionMessage}
 <p data-closure-next>Siguiente paso: {pending?"ver la presentación guardada.":"practicar de nuevo sin repetir el mérito."}</p>
 {pending?<button className="button button--primary" disabled={busy} onClick={()=>void perform(async()=>{await confirmMaxPresentation(save.slotId,pending.presentationId);update(await openMaxStory(c,save.slotId,clock()));})}>{presentationLabel}</button>:
 <><button className="button button--primary" data-closure-action="practicar" disabled={busy} onClick={onReplay}>Practicar de nuevo</button>
 {anotherMax&&<button className="button button--ghost" data-closure-action="otro-reto" disabled={busy} onClick={onPractice}>Probar otro reto</button>}</>}
 </div>}
 </>}
 { (inCampo || node?.nodeKind!=="CHALLENGE_STAGE") && learning() }
 </div></section>;
}
