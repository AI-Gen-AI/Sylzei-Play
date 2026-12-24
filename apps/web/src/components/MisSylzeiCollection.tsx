import React, { useEffect, useState } from "react";
import type { SlotId } from "@sylzei/content-schemas";
import { ArtworkFrame } from "./CharacterGallery.js";
import { CHARACTERS } from "../content/characters.js";
import { db } from "../storage/db.js";
import { loadMaxStoryContent } from "../storage/max-story.js";
import {CampoLearning} from "../exploration/CampoLearning.js";
import "./living-collection.css";

export interface MisSylzeiCollectionProps {
  slotId: SlotId;
  onBackToHub: () => void;
  onOpenMax: () => void;
  onPracticeMax: () => void;
}

async function readCollection(slotId: SlotId) {
  const { bundle, max } = await loadMaxStoryContent();
  return db.transaction("r", [db.saveSlots, db.characterProgress, db.competencyProgress,
    db.narrativeProgress, db.pendingPresentations], async () => {
    if (!await db.saveSlots.get(slotId)) throw Error("No existe la partida");
    const character = await db.characterProgress.get([slotId,max.id]);
    const competency = await db.competencyProgress.get([slotId,bundle.competency.id]);
    const narrative = await db.narrativeProgress.get([slotId,bundle.adventure.id]);
    const pending = await db.pendingPresentations.where("[slotId+status]")
      .equals([slotId,"PENDING"]).filter(p=>p.characterId===max.id).toArray();
    const tier = character?.currentFormTier ?? 1;
    const form = max.forms.find(f=>f.formTier===tier);
    if (!form) throw Error("Forma de Max no disponible");
    const capabilities = max.capabilities.map(cap=>({
      ...cap, unlocked: cap.requiredFormTier<=tier &&
        (cap.unlockMode==="INNATE_INITIAL" || !!character?.unlockedCapabilityIds.includes(cap.id)),
    }));
    const manifestations = max.manifestations.map(m=>({
      ...m, unlocked: m.minFormTierToCarry<=tier && !!character?.unlockedManifestationIds.includes(m.id),
    }));
    // This first keepsake is a view of the committed story milestone,
    // not a second write path or a source of learning/evolution.
    const earned = narrative?.status==="COMPLETED" &&
      narrative.currentNodeId===bundle.adventure.closureNodeId &&
      narrative.visitedNodeIds.includes(bundle.adventure.closureNodeId);
    return {form,tier,capabilities,manifestations,
      stage:competency?.accreditedStage??"NONE",
      exposed:competency?.exposureRecorded??false,transfer:competency?.transferVerified??false,
      storyStatus:narrative?.status??"NOT_STARTED",
      earned:!!earned,pending:pending.length>0};
  });
}
type Collection = Awaited<ReturnType<typeof readCollection>>;
const stages:Record<string,string> = {
  NONE:"Por descubrir", COMPREHENDED:"Comprendido",
  APPLIED:"Aplicado", CONSOLIDATED:"Consolidado",
};

export function MisSylzeiCollection({slotId,onBackToHub,onOpenMax,onPracticeMax}:MisSylzeiCollectionProps) {
  const [data,setData] = useState<Collection|null>(null);
  const [error,setError] = useState(false);
  const [retry,setRetry] = useState(0);
  useEffect(()=>{
    let live=true;
    setData(null);setError(false);
    void readCollection(slotId).then(value=>{if(live)setData(value);},
      ()=>{if(live)setError(true);});
    return ()=>{live=false;};
  },[slotId,retry]);
  const nova=CHARACTERS.find(c=>c.id==="nova")!;
  return <section className="collection living-collection" aria-labelledby="mis-sylzei-title">
    <div className="collection-header">
      <div className="section-heading">
        <p className="eyebrow">Mi Universo Sylzei</p>
        <h1 id="mis-sylzei-title" className="play-heading">Mis Sylzei</h1>
        <p className="section-description">Tus compañeros, descubrimientos y recuerdos de las aventuras.</p>
      </div>
      <button type="button" className="button button--ghost button--compact" onClick={onBackToHub}>Volver al Nexo del Saber</button>
    </div>
    {error?<div className="collection-card"><p role="alert">No se ha podido leer el progreso de esta partida. No se mostrarán logros sin verificar.</p>
      <button className="button button--primary" onClick={()=>setRetry(x=>x+1)}>Reintentar</button></div>:
      !data?<p role="status">Abriendo tu colección…</p>:<>
      <article className="collection-card collection-card--primary" aria-labelledby="collection-max" data-current-form-tier={data.tier}>
        <header className="collection-card__header">
          <p className="eyebrow">Logizei · Compañero activo</p>
          <h2 id="collection-max">Max</h2>
        </header>
        <div className="living-profile">
          <div className="living-form">
            <ArtworkFrame src={data.form.assetPath} sheetCode={data.form.approvedSheetCode} alt={"Max, "+data.form.canonicalDisplayName}/>
            <h3>{data.form.canonicalDisplayName}</h3>
            <span className="status-pill">Tu forma actual</span>
          </div>
          <div className="living-discoveries">
            <h3>Descubrimientos</h3>
            <p className="living-skill-status">Reflexión axial: <strong>{data.stage==="NONE"&&data.exposed?"En exploración":stages[data.stage]??"Por descubrir"}</strong></p>
            <h3>Capacidades</h3>
            <div className="living-cards">{data.capabilities.map(cap=>
              <div key={cap.id} className="living-item" data-capability-id={cap.id} data-unlocked={cap.unlocked}>
                <strong>{cap.name}</strong><span>{cap.unlocked?"Disponible":"Por descubrir"}</span>
                {cap.unlocked&&<p>{cap.description}</p>}
              </div>)}</div>
            <h3>Manifestaciones</h3>
            <div className="living-cards">{data.manifestations.map(m=>
              <div key={m.id} className="living-item" data-manifestation-id={m.id} data-unlocked={m.unlocked}>
                <strong>{m.unlocked?m.glyphToken+" · ":""}{m.label}</strong>
                <span>{m.unlocked?"Desbloqueada":"Latente"}</span>
              </div>)}</div>
          </div>
        </div>
        <CampoLearning expanded reading={{stage:data.stage,transfer:data.transfer,formTier:data.tier,formLabel:data.form.canonicalDisplayName,discovered:data.exposed,experimented:false,storyStatus:data.storyStatus,pending:data.pending}}/>
        {data.pending&&<p className="feedback" data-evolution-pending="true" role="status">Tienes una presentación de evolución pendiente. Vuelve a la aventura para verla.</p>}
        <button type="button" className="button button--primary" onClick={onOpenMax}>
          {data.storyStatus==="NOT_STARTED"?"Comenzar aventura de Max":"Continuar aventura de Max"}
        </button>
        {data.storyStatus==="COMPLETED"&&!data.pending&&<button type="button" className="button button--ghost" onClick={onPracticeMax}>Seguir practicando con Max</button>}
      </article>
      <section className="collection-card living-rewards" aria-labelledby="living-rewards-title">
        <h2 id="living-rewards-title">Recuerdos y objetos</h2>
        <p>Los recuerdos celebran las aventuras. No conceden conocimientos ni cambian la forma de tus Sylzei.</p>
        <div className="living-reward" data-reward-id="reward.max.equilibrium" data-earned={data.earned}>
          <div className="living-amulet" aria-hidden="true">
            <svg viewBox="0 0 100 100" width="100%" height="100%">
              <path d="M50 4 58 16 50 22 42 16Z" fill="#ead49a" stroke="#fff1bc" strokeWidth="2"/>
              <path d="M50 20 85 43 78 76 50 94 22 76 15 43Z" fill="#163a49" stroke="#ead49a" strokeWidth="4"/>
              <path d="M44 32 25 48 34 71 44 80ZM56 32 75 48 66 71 56 80Z" fill="#78dbd4" stroke="#c3ffed" strokeWidth="2"/>
              <path d="M50 29V85" stroke="#ead49a" strokeWidth="3" strokeDasharray="4 4"/>
            </svg>
          </div>
          <div><h3>Amuleto del Equilibrio</h3><span className="status-pill">{data.earned?"Conseguido":"Por descubrir"}</span>
            <p>{data.earned?"Recuerdo de la pasarela restaurada con Max.":"Termina el misterio de la simetría con Max para conseguirlo."}</p>
            <small>Diseño provisional · Recuerdo de aventura, sin poderes de aprendizaje.</small>
          </div>
        </div>
      </section>
      </>}
    <article className="collection-card collection-card--accent" aria-labelledby="collection-nova">
      <header className="collection-card__header"><p className="eyebrow">Techzei · Próximas aventuras</p><h2 id="collection-nova">Nova</h2></header>
      <div className="living-nova"><ArtworkFrame src={nova.forms[0].assetPath} sheetCode={nova.forms[0].sheetCode} alt="Nova, referencia visual provisional"/>
        <p>Nova tiene una aventura con progreso narrativo guardado. Su dominio y evolución todavía no están acreditados.</p></div>
    </article>
  </section>;
}
