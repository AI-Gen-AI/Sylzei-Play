import React,{useEffect,useLayoutEffect,useRef,useState} from "react";
import type {SaveSlot} from "@sylzei/content-schemas";
import {ENVIRONMENT_ART} from "../content/media.js";
import {CHARACTERS} from "../content/characters.js";
import {NOVA_ADVENTURE_CANDIDATE} from "../content/nova-adventure.js";
import {CausalRelayCanvas} from "../mechanics/CausalRelayCanvas.js";
import {SceneCompanion,SCENE_COMPANIONS} from "../mechanics/SceneCompanion.js";
import {applyNovaAction,novaVariant,openNovaStory,type NovaAction} from "../storage/nova-story.js";

type Snapshot=Awaited<ReturnType<typeof openNovaStory>>;
export function NovaStoryScreen({save,onBack,backLabel,onReplay,onSavingChange}:{save:SaveSlot;onBack:(trigger:HTMLButtonElement)=>void;backLabel:string;onReplay:()=>void;onSavingChange:(saving:boolean)=>void}){
 const [story,setStory]=useState<Snapshot|null>(null);
 const [error,setError]=useState(false);
 const [busy,setBusy]=useState(false);
 const [reload,setReload]=useState(0);
 const running=useRef(false);
 const session=useRef(crypto.randomUUID());
 // Before paint: the shell must stop refusing to leave in the same frame that enables the buttons.
 useLayoutEffect(()=>{onSavingChange(busy);},[busy,onSavingChange]);
 useEffect(()=>()=>onSavingChange(false),[onSavingChange]);
 useEffect(()=>{
  let alive=true;
  setStory(null);setError(false);setBusy(true);
  void openNovaStory(save.slotId).then(s=>{if(alive)setStory(s);})
   .catch(()=>{if(alive)setError(true);}).finally(()=>{if(alive)setBusy(false);});
  return()=>{alive=false;};
 },[save.slotId,reload]);
 async function act(action:NovaAction):Promise<boolean|null>{
  if(!story||running.current)return null;
  running.current=true;setBusy(true);setError(false);
  try{
   const next=await applyNovaAction({expected:story.narrative,action,sessionId:session.current});
   setStory(next);return !!next.blocked;
  }catch{setError(true);return null;}
  finally{running.current=false;setBusy(false);}
 }
 const step=story?.narrative.currentNodeId;
 const complete=story?.narrative.status==="COMPLETED";
 const node=NOVA_ADVENTURE_CANDIDATE.nodes.find(n=>n.id===step);
 const variant=step?novaVariant(step):undefined;
 const nova=CHARACTERS.find(c=>c.id==="nova")!;
 return <section className="play-stage play-stage--nova" aria-labelledby="nova-title" data-game-canvas={!!variant||undefined} data-nova-node={step} data-nova-completed={complete}>
  <div className="immersive-content play-stage__content">
   <div className="story-title-route"><h1 id="nova-title" className="play-heading">El relé de la Ciudadela</h1><button className="button button--ghost story-context-back" type="button" disabled={busy} onClick={e=>onBack(e.currentTarget)}>{backLabel}</button></div>
   <div className="nova-story-trail" aria-label="Etapas de la aventura">{["Descubrir","Conectar","Experimentar","Restaurar"].map((label,i)=><span key={label} aria-current={step==="N"+(i+1)?"step":undefined}>{i+1}. {label}</span>)}</div>
   {error&&<div className="feedback" data-nova-save-error role="alert">No se ha podido guardar el cambio. Tu partida anterior se conserva. <button className="button button--ghost" disabled={busy} onClick={()=>setReload(n=>n+1)}>Recuperar partida</button></div>}
   {busy&&!story&&<p role="status">Abriendo tu aventura…</p>}
   {story&&node?.nodeKind==="VIDEO_STAGE"&&<article className="nova-story-panel">
    <img className="nova-story-environment" src={node.posterSrc} alt="Ciudadela de Sylzei"/>
    <div className="nova-story-dialogue"><img src={nova.forms[0].assetPath} alt="Nova · referencia provisional"/><div><h2>{node.title}</h2><p>{node.fallbackNarrativeText}</p></div></div>
    <button className="button button--primary" disabled={busy} onClick={()=>void act({kind:"advance"})}>Investigar la conexión</button>
   </article>}
   {story&&variant?.mechanic.mechanicType==="R2_CAUSAL_DAG"&&<CausalRelayCanvas key={variant.id} params={variant.mechanic}
    selected={story.narrative.novaRelay?.activatedStepIds??[]} revealed={story.revealed} transfer={step==="N3"} muted={save.audioMuted} busy={busy}
    onAction={act} onAdvance={()=>void act({kind:"advance"})}/>}
   {node?.nodeKind==="CLOSURE_STAGE"&&<article className="nova-story-panel nova-closure">
    <div className="nova-closure-world" aria-label="Ciudadela restaurada" style={{backgroundImage:"url("+ENVIRONMENT_ART.ciudadela+")"}}><SceneCompanion name="Nova" art={SCENE_COMPANIONS.novaExplorer} state="result"/><strong>¡Conexiones restauradas!</strong></div>
    <h2>{node.title}</h2><p data-closure-world>En la historia, la Ciudadela recupera la conexión.</p>
    <p data-closure-practiced>Práctica: conectar dispositivos en dos redes. Esta aventura no acredita etapas de aprendizaje.</p>
    {complete?<><span className="adventure-seal">✓ Completada</span><p data-closure-next>Siguiente paso: practicar de nuevo sin cambiar la aventura guardada.</p><button className="button button--primary" onClick={onReplay}>Practicar de nuevo</button></>:
    <button className="button button--primary" disabled={busy} onClick={()=>void act({kind:"finish"})}>Finalizar aventura de Nova</button>}
   </article>}
  </div>
 </section>;
}
