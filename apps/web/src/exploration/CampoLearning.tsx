import {GameDetails} from "../components/GamePanel.js";
import React,{useId} from 'react';
import type {CompetencyProgressState,NarrativeProgressState} from '@sylzei/content-schemas';
import {learningSignals} from './campo-journey.js';

const syl={waiting:'Por descubrir',discovering:'Descubrimiento en curso',understood:'Comprensión acreditada',consolidated:'Conocimiento consolidado'};
const zei={waiting:'Por experimentar',experimenting:'Aplicación en práctica',applied:'Aplicación acreditada'};
const goals={understand:'Reconoce qué se conserva al reflejar una figura.',apply:'Aplica la simetría sin seguir una solución mostrada.',transfer:'Prueba lo aprendido en un problema distinto.',consolidate:'Consolida la simetría en nuevas situaciones.',verify:'El aprendizaje está registrado. La forma cambia solo al cumplirse su política de evolución.',secured:'La forma Aprendiz ya está guardada.'};
const steps=[['understand','Comprender'],['apply','Aplicar'],['consolidate','Consolidar']] as const;
export type MaxLearningReading={stage:CompetencyProgressState['accreditedStage'];transfer:boolean;formTier:number;formLabel:string;discovered:boolean;experimented:boolean;capabilities?:readonly string[];pending:boolean;storyStatus:NarrativeProgressState['status']};
export function CampoLearning({reading,expanded=false}:{reading:MaxLearningReading;expanded?:boolean}){
 const id=useId();
 const p=learningSignals(reading);
 const capabilities=reading.capabilities??[];
 return <GameDetails className="gx3-learning gx4-v2-learning" markers={{"data-gx3-learning":"","data-gx4-learning-v2":"true"}} initiallyOpen={expanded}
  label={<>Aprendizaje de Max <span>{reading.formLabel}</span></>} closeLabel="Cerrar aprendizaje">
  <div>
   <h3 id={id}>Reflexión axial · {p.form==='explorer'?'Camino a Aprendiz':'Progreso de aprendizaje'}</h3>
   <ol className="gx3-milestones" aria-labelledby={id}>{steps.map(([key,label])=>{
    const verified=p.confirmed.includes(key);
    return <li key={key} data-accredited={verified}><strong><span aria-hidden="true">{verified?'✓':'○'}</span> {label}</strong><small>{verified?'Acreditado':'Por acreditar'}</small></li>;
   })}</ol>
   <p className="gx4-learning-objective" data-learning-next={p.next}><strong>{p.next==='secured'?'Forma registrada':'Siguiente objetivo'}</strong><span>{goals[p.next]}</span></p>
   <dl className="gx4-learning-pair" aria-label="Syl y Zei">
    <div data-learning-dimension="syl"><dt>Syl · Conocimiento</dt><dd><strong>{syl[p.syl]}</strong><span>Entender qué se conserva en un reflejo.</span></dd></div>
    <div data-learning-dimension="zei"><dt>Zei · Creatividad y aplicación</dt><dd><strong>{zei[p.zei]}</strong><span>Usar lo aprendido al construir o reparar.</span></dd></div>
   </dl>
   <aside className="gx4-learning-syn" aria-label="Syn, conexión" data-learning-dimension="syn"><strong>Syn · Conexión</strong><p>Aprendizaje compartido futuro. No interviene en la evolución.</p></aside>
   <p className="gx4-learning-note">La luz del Campo muestra lo que ocurrió allí. No acredita por sí sola una competencia.</p>
   {capabilities.length>0&&<p>Capacidades guardadas: {capabilities.join(', ')}.</p>}
   {reading.pending&&<p>Transformación guardada. Queda por ver su presentación.</p>}
   <p className="gx4-learning-note">Relato: {reading.storyStatus==='COMPLETED'?'completado; territorio disponible según el mapa.':reading.storyStatus==='IN_PROGRESS'?'en curso. Los accesos del mundo se verifican por separado.':'por comenzar. El mapa muestra los accesos disponibles.'}</p>
   <p className="gx4-learning-note">Formas de Max: I Explorador, II Aprendiz, III Erudito, IV Maestro y V Axiom.</p>
  </div>
 </GameDetails>;
}
