import {GameDetails} from "../components/GamePanel.js";
import React,{useId} from 'react';
import type {CompetencyProgressState,NarrativeProgressState} from '@sylzei/content-schemas';
import {learningSignals} from './campo-journey.js';

const syl={waiting:'Por descubrir',discovering:'Descubrimiento en curso',understood:'Comprensión acreditada',consolidated:'Conocimiento consolidado'};
const zei={waiting:'Por experimentar',experimenting:'Aplicación en práctica',applied:'Aplicación acreditada'};
const goals={understand:'Reconoce qué se conserva al reflejar una figura.',apply:'Aplica la simetría sin seguir una solución mostrada.',transfer:'Prueba lo aprendido en un problema distinto.',consolidate:'Consolida la simetría en nuevas situaciones.',verify:'El aprendizaje está registrado. La forma cambia solo al cumplirse la política de evolución.',secured:'La forma Aprendiz ya está guardada.'};
const band=[['understand','Comprender'],['apply','Aplicar'],['consolidate','Consolidar']] as const;
export type MaxLearningReading={stage:CompetencyProgressState['accreditedStage'];transfer:boolean;formTier:number;formLabel:string;discovered:boolean;experimented:boolean;capabilities?:readonly string[];pending:boolean;storyStatus:NarrativeProgressState['status']};
export function CampoLearning({reading,expanded=false}:{reading:MaxLearningReading;expanded?:boolean}){
 const id=useId();
 const p=learningSignals(reading);
 const capabilities=reading.capabilities??[];
 return <GameDetails className="gx3-learning" markers={{"data-gx3-learning":""}} initiallyOpen={expanded} label={<>Aprendizaje de Max <span>{reading.formLabel}</span></>} closeLabel="Cerrar aprendizaje">
  <div>
   <h3 id={id}>{p.form==='explorer'?'Camino a Aprendiz':'Progreso de aprendizaje'}</h3>
   <ol className="gx3-milestones" aria-labelledby={id}>{band.map(([key,label])=><li key={key} data-accredited={p.confirmed.includes(key)}><span aria-hidden="true">{p.confirmed.includes(key)?'✓':'○'}</span> {label}<span className="visually-hidden">{p.confirmed.includes(key)?': acreditado':': pendiente'}</span></li>)}</ol>
   <p>{goals[p.next]}</p>
   <dl><div><dt>Syl · Conocimiento</dt><dd>{syl[p.syl]}</dd></div><div><dt>Zei · Aplicación</dt><dd>{zei[p.zei]}</dd></div><div><dt>Syn · Conexión</dt><dd>Aprendizaje compartido futuro. No interviene en la evolución.</dd></div></dl>
   <p>La luz del Campo muestra lo que ocurrió aquí. No acredita por sí sola una competencia.</p>
   {capabilities.length>0&&<p>Capacidades guardadas: {capabilities.join(', ')}.</p>}
   {reading.pending&&<p>Transformación guardada. Queda por ver su presentación.</p>}
   <p>Relato: {reading.storyStatus==='COMPLETED'?'completado; territorio disponible según el mapa.':reading.storyStatus==='IN_PROGRESS'?'en curso. Los accesos del mundo se verifican por separado.':'por comenzar. El mapa muestra los accesos disponibles.'}</p>
   <p>Formas de Max: I Explorador, II Aprendiz, III Erudito, IV Maestro y V Axiom.</p>
  </div>
 </GameDetails>;
}
