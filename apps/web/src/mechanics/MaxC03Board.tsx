import {usePieceTools} from "./use-piece-tools.js";
import React,{useEffect,useRef,useState} from 'react';
import type {GridPiece,MaxC03Step,SlotId} from '@sylzei/content-schemas';
import {ENVIRONMENT_ART} from '../content/media.js';
import {maxC03Content,maxC03Guide,type C03Answer,type C03Point} from '../content/max-c03.js';
import {SceneCompanion,maxSceneBody} from './SceneCompanion.js';
import './max-c03.css';
import {InlineGamePanel,focusGameControl} from '../components/GamePanel.js';
import {gameCue} from '../utils/gameAudio.js';

const title={A:'A · Reconoce la figura simétrica',B:'B · Identifica la ficha desplazada',C:'C · Repara el reflejo'};
const copy={A:'Imagina un espejo sobre la línea central. Elige la figura cuyas piezas quedan a la misma distancia y reflejan su dirección.',B:'Las fichas de la izquierda son la referencia fija. Toca la única ficha de la derecha que está fuera de su sitio.',C:'Mueve el cristal para que quede a la misma altura y distancia del espejo que la ficha fija. Después comprueba el reflejo.'};
export const c03ConceptHints={
 A:'Compara primero la altura y la distancia al eje. Si coinciden, comprueba si la dirección se refleja como en un espejo.',
 B:'Comprueba si cada ficha conserva la altura y la distancia al eje de su pareja fija.',
 C:'Cuenta las casillas entre el cristal fijo y el eje. Busca en el otro lado la misma distancia y la misma fila.',
};
const coordinates=(p:C03Point)=>`columna ${p.x+1}, fila ${p.y+1}`;
const at=(p:C03Point,q:C03Point)=>p.x===q.x&&p.y===q.y;
function Glyph({piece}:{piece:GridPiece}){
 return <span aria-hidden="true" className={piece.orientationDeg==='270'?'c03-reflected':undefined}>{piece.kind==='ANCHOR_NODE'?'◇':'➜'}</span>;
}
const label=(p:GridPiece)=>p.kind==='ANCHOR_NODE'?'Anclaje':`Cristal hacia la ${p.orientationDeg==='90'?'derecha':'izquierda'}`;
const figureText=(pieces:GridPiece[])=>pieces.map(p=>`${label(p)}, ${coordinates(p)}`).join('; ');
const cells=Array.from({length:15},(_,i)=>({x:i%5,y:Math.floor(i/5)}));
function Figure({pieces}:{pieces:GridPiece[]}){
 return <span className="c03-figure" aria-hidden="true">{cells.map((cell,i)=>{
  const piece=pieces.find(p=>at(p,cell));return <span key={i} className={cell.x===2?'c03-axis':undefined}>{piece?<Glyph piece={piece}/>:null}</span>;
 })}</span>;
}

export function MaxC03Board({slotId,step,busy,guided,onSubmit,onGuide,onDraftChange,tier,muted=true,failed=false,inCampo=false}: {
 slotId:SlotId;step:MaxC03Step;busy:boolean;guided:boolean;onSubmit:(answer:C03Answer)=>void;onGuide:()=>void;
 onDraftChange:(v:boolean)=>void;tier:number;muted?:boolean;failed?:boolean;inCampo?:boolean;
}){
 const puzzle=maxC03Content(slotId);
 const [picked,setPicked]=useState(false);
 const [point,setPoint]=useState<C03Point>(puzzle.movable);
 const [history,setHistory]=useState<C03Point[]>([]);
 const [lastChoice,setLastChoice]=useState<string|null>(null);
 const [panel,setPanel]=useState<'concept'|'guide'|null>(guided?'guide':null);
 const conceptButton=useRef<HTMLButtonElement>(null),guideButton=useRef<HTMLButtonElement>(null);
 const requested=useRef(false);
 function closePanel(){setPanel(null);focusGameControl(panel==='concept'?conceptButton.current:guideButton.current);}
 useEffect(()=>{if(!busy&&requested.current){requested.current=false;if(guided)setPanel('guide');}},[busy,guided]);
 function openGuide(){
  if(panel==='guide'){closePanel();return;}
  if(guided){setPanel('guide');return;}
  requested.current=true;onGuide();
 }
 const [notice,setNotice]=useState('');
 const dragging=useRef(false);
 const touchStart=useRef<{id:number;x:number;y:number;held:boolean;timer:number}|null>(null);
 const cancelledClick=useRef(false);
 const moved=!at(point,puzzle.movable);
 const canvas=useRef<HTMLDivElement>(null),tools=useRef<HTMLDivElement>(null);
 const menuId=React.useId();
 const placement=usePieceTools(picked?`[data-c03-cell="${point.x}:${point.y}"]`:null,canvas,tools);
 const pieceCell=()=>canvas.current?.querySelector<HTMLButtonElement>('[data-c03-movable]');
 function deselect(restore=false){setPicked(false);setNotice('Selección cancelada.');if(restore)requestAnimationFrame(()=>focusGameControl(pieceCell()));}
 useEffect(()=>()=>{if(touchStart.current)window.clearTimeout(touchStart.current.timer);},[]);
 function cancelTouch(id:number){
  const start=touchStart.current;if(!start||start.id!==id)return;
  window.clearTimeout(start.timer);touchStart.current=null;
 }
 function activatePiece(){setPicked(true);setNotice('Cristal seleccionado. Elige una casilla libre.');}

 useEffect(()=>{onDraftChange(step==='C'&&(picked||moved));},[step,picked,moved,onDraftChange]);
 useEffect(()=>()=>onDraftChange(false),[onDraftChange]);
 function relocate(cell:C03Point){
  if(busy||cell.x<=2||at(cell,point))return;
  setHistory(h=>[...h,point]);setPoint(cell);setPicked(false);gameCue("place",muted);setNotice(`Cristal movido a ${coordinates(cell)}.`);
 }
 function undo(restore=false){
  const previous=history.at(-1);if(!previous)return;
  setPoint(previous);setHistory(h=>h.slice(0,-1));setPicked(false);setNotice('Pieza devuelta a su posición anterior.');
  if(restore)requestAnimationFrame(()=>focusGameControl(pieceCell()));
 }
 return <section className={"c03-scene"+(inCampo?" c03-scene--campo":"")} data-max-c03-step={step} aria-labelledby="c03-goal"
  style={inCampo?undefined:{backgroundImage:`linear-gradient(180deg,#0b203777,#09202abf),url(${ENVIRONMENT_ART.campoEnsayos})`}}>
  <div className="c03-brief"><h3 id="c03-goal">{title[step]}</h3><p>{copy[step]}</p></div>
  {step==='A'?<div className="c03-choices" role="group" aria-label="Figuras para comparar">{puzzle.figures.map((figure,i)=><button key={i} type="button" data-c03-choice={i+1} disabled={busy} aria-label={`Figura ${i+1}. ${figureText(figure)}`} data-choice-error={failed&&lastChoice===String(i)||undefined} onClick={()=>{setLastChoice(String(i));onSubmit({step:'A',choice:i});}}>
   <Figure pieces={figure}/><strong>Figura {i+1}</strong>
  </button>)}</div>:<div className="c03-board-wrap">
   <p className="c03-board-label"><span>Referencia fija</span><span>Lado de trabajo</span></p>
   <div className="c03-piece-surface" ref={canvas}>
   <div className="c03-board" role="group" aria-label={step==='B'?'Tablero de identificación':'Tablero de reparación'}>
    {cells.map((cell,i)=>{
     const fixed=step==='B'?puzzle.reference.find(p=>at(p,cell)):at(puzzle.fixed,cell)?puzzle.fixed:undefined;
     const piece=step==='B'?puzzle.working.find(p=>at(p,cell)):at(point,cell)?puzzle.movable:undefined;
     const id=`${cell.x}:${cell.y}`;
     if(step==='B'&&piece&&cell.x>2)return <button type="button" key={i} data-c03-piece={id} disabled={busy} aria-label={`${label(piece)}, ${coordinates(cell)}`} data-choice-error={failed&&lastChoice===id||undefined} onClick={()=>{setLastChoice(id);onSubmit({step:'B',point:cell});}}>{<Glyph piece={piece}/>}</button>;
     if(step==='C'&&cell.x>2)return <button type="button" key={i} data-c03-cell={id} data-c03-movable={piece?true:undefined} data-choice-error={failed&&!!piece||undefined}
      aria-label={`${piece?label(piece):'Casilla libre'}, ${coordinates(cell)}`} aria-pressed={piece?picked:undefined} aria-controls={piece&&picked?menuId:undefined} disabled={busy}
      draggable={!!piece&&!busy}
      onPointerDown={e=>{
       cancelledClick.current=false;
       if(!piece||busy||e.pointerType==='mouse'||!e.isPrimary||touchStart.current)return;
       const start={id:e.pointerId,x:e.clientX,y:e.clientY,held:false,timer:0};
       start.timer=window.setTimeout(()=>{if(touchStart.current===start){start.held=true;activatePiece();}},480);
       touchStart.current=start;e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={e=>{
       const start=touchStart.current;if(start?.id===e.pointerId&&Math.hypot(e.clientX-start.x,e.clientY-start.y)>=8){window.clearTimeout(start.timer);if(!start.held)setPicked(false);}
      }}
      onPointerUp={e=>{
       const start=touchStart.current;if(!start||start.id!==e.pointerId)return;
       cancelTouch(e.pointerId);
       if(start.held){cancelledClick.current=true;return;}
       if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<8)return;
       cancelledClick.current=true;
       const cell=e.currentTarget.ownerDocument.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLButtonElement>('button[data-c03-cell]');
       if(!cell||!e.currentTarget.parentElement?.contains(cell)||cell.disabled||cell.hasAttribute('data-c03-movable')){setNotice('El cristal sigue en su casilla. Arrástralo a un hueco del lado de trabajo.');return;}
       const dest=cells.find(p=>`${p.x}:${p.y}`===cell.dataset.c03Cell);if(dest)relocate(dest);
      }}
      onPointerCancel={e=>cancelTouch(e.pointerId)} onLostPointerCapture={e=>cancelTouch(e.pointerId)}
      onContextMenu={e=>{if(piece&&!busy){e.preventDefault();activatePiece();}}}
      onKeyDown={e=>{if(e.key==='Escape'&&picked){e.preventDefault();deselect(true);}else if(piece&&(e.key==='ContextMenu'||(e.shiftKey&&e.key==='F10'))){e.preventDefault();activatePiece();requestAnimationFrame(()=>tools.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus());}}}
      onDragStart={e=>{if(!piece||busy){e.preventDefault();return;}dragging.current=true;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','max-c03-piece');setPicked(true);}}
      onDragEnd={()=>{dragging.current=false;}}
      onDragOver={e=>{if(dragging.current&&!piece){e.preventDefault();e.dataTransfer.dropEffect='move';}}}
      onDrop={e=>{if(dragging.current&&!piece){e.preventDefault();dragging.current=false;relocate(cell);}}}
      onClick={e=>{const suppress=cancelledClick.current;cancelledClick.current=false;if(suppress&&e.detail>0)return;if(piece){if(picked)deselect();else activatePiece();}else if(picked)relocate(cell);}}>{piece?<Glyph piece={piece}/>:null}</button>;
     return <span key={i} className={cell.x===2?'c03-axis':undefined} aria-label={fixed?`${label(fixed)} fija, ${coordinates(cell)}`:undefined}>{fixed?<Glyph piece={fixed}/>:null}</span>;
    })}
   </div>
   {step==='C'&&picked&&<div className="core-context-tools gx4-piece-tools" id={menuId} ref={tools} role="group" aria-label="Acciones del cristal" data-shown={placement.shown} data-docked={placement.docked} style={placement.style} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();deselect(true);}}}>
    <button type="button" className="button button--ghost" aria-label="Elegir casilla para mover el cristal" disabled={busy} onClick={()=>{setNotice('Elige una casilla libre del lado de trabajo.');focusGameControl(canvas.current?.querySelector<HTMLElement>('[data-c03-cell]:not([data-c03-movable]):not(:disabled)'));}}><span aria-hidden="true">↔</span>Mover</button>
    <button type="button" className="button button--ghost" aria-label="Deshacer movimiento del cristal" disabled={busy||!history.length} onClick={()=>undo(true)}><span aria-hidden="true">↶</span>Deshacer</button>
    <button type="button" className="button button--ghost" aria-label="Cancelar selección" onClick={()=>deselect(true)}><span aria-hidden="true">×</span>Cerrar</button>
   </div>}
   </div>
   {step==='C'&&<><p className="c03-move-status" role="status">{notice||'Arrastra el cristal, o selecciónalo y elige una casilla. Con teclado, usa Tab y Enter.'}</p><div className="c03-tools">
    <button type="button" className="button button--primary" disabled={busy||!moved} onClick={()=>onSubmit({step:'C',point})}>Comprobar reflejo</button>
    {(!picked||!placement.shown)&&<button type="button" className="button button--ghost" disabled={busy||!history.length} onClick={()=>undo()}>Deshacer</button>}
    {picked&&!placement.shown&&<button type="button" className="button button--ghost" disabled={busy} aria-label="Cancelar selección" onClick={()=>deselect(true)}>Cancelar</button>}
   </div></>}
  </div>}
  <div className="c03-world"><SceneCompanion name="Max" art={maxSceneBody(tier)} state={busy?'working':picked?'interacting':'idle'}/><span>{inCampo?"Max examina las piedras junto a la pasarela":"Max examina el puente"}</span></div>
  <div className="c03-tools">
   <button ref={conceptButton} type="button" className="button button--ghost" aria-expanded={panel==='concept'} aria-controls={panel==='concept'?'gx4-c03-aid':undefined} onClick={()=>panel==='concept'?closePanel():setPanel('concept')}>Pista de Max</button>
   <button ref={guideButton} type="button" className="button button--ghost" aria-expanded={panel==='guide'} aria-controls={panel==='guide'?'gx4-c03-aid':undefined} disabled={busy} onClick={openGuide}>Mostrar guía de Max</button>
  </div>
  {guided&&panel!=='guide'&&<p className="c03-note">Modo guiado · La ayuda se ha guardado.</p>}
  {panel==='concept'&&<InlineGamePanel id="gx4-c03-aid" label="Pista de Max" closeLabel="Cerrar pista de Max" onClose={closePanel} className="c03-note"><p>{c03ConceptHints[step]}</p></InlineGamePanel>}
  {guided&&panel==='guide'&&<InlineGamePanel id="gx4-c03-aid" label="Guía de Max" closeLabel="Cerrar guía de Max" onClose={closePanel} className="c03-note" data={{"data-c03-guided":"true"}}><p>Modo guiado · La ayuda se ha guardado. {maxC03Guide(slotId,step)}</p></InlineGamePanel>}
 </section>;
}
