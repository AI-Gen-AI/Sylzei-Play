import React, {useEffect,useState} from "react";
import type {AxialSymmetryParams,GridPiece,GridPieceKind,PieceOrientation} from "@sylzei/content-schemas";
import type {PlayerMechanicResponse} from "@sylzei/core";
import {ENVIRONMENT_ART} from "../content/media.js";
import {CorePieceArt} from "./SceneObjects.js";
import {SceneCompanion,type CompanionState} from "./SceneCompanion.js";

type Discordant = {sealId:string;x:number;y:number};
type Props = {
 params:AxialSymmetryParams;
 boards:{sealId:string;pieces:GridPiece[]}[];
 solution:GridPiece[];
 guided:boolean;
 busy:boolean;
 companionArt:string;
 companionBody:string;
 onSubmit:(response:PlayerMechanicResponse)=>void;
 onDraftChange:(dirty:boolean)=>void;
};
const kinds: {id:GridPieceKind;label:string;symbol:string}[]=[
 {id:"CRYSTAL_CYAN",label:"Cristal",symbol:"◆"},
 {id:"FILAMENT_GOLD",label:"Filamento",symbol:"▬"},
 {id:"ANCHOR_NODE",label:"Anclaje",symbol:"⬡"},
 {id:"CORRUPTED_SHARD",label:"Cristal discordante",symbol:"✕"},
];
const orientations:{id:PieceOrientation;label:string;arrow:string}[]=[
 {id:"0",label:"arriba",arrow:"↑"},{id:"90",label:"derecha",arrow:"→"},
 {id:"180",label:"abajo",arrow:"↓"},{id:"270",label:"izquierda",arrow:"←"},
];
function Glyph({piece}:{piece:GridPiece}){
 const k=kinds.find(k=>k.id===piece.kind);
 const o=orientations.find(o=>o.id===piece.orientationDeg);
 return <span className={"story-glyph story-glyph--"+piece.kind.toLowerCase()}><span>{k?.symbol}</span><small>{o?.arrow}</small></span>;
}
function description(piece:GridPiece){
 return (kinds.find(k=>k.id===piece.kind)?.label??"Pieza")+" hacia "+(orientations.find(o=>o.id===piece.orientationDeg)?.label??"");
}
function Axis({m}:{m:AxialSymmetryParams}){
 const a=m.axis,w=m.gridWidth,h=m.gridHeight;
 const line=a.kind==="VERTICAL"?{x1:a.x+.5,y1:0,x2:a.x+.5,y2:h}:
 a.kind==="HORIZONTAL"?{x1:0,y1:a.y+.5,x2:w,y2:a.y+.5}:
 a.kind==="DIAGONAL_MAIN"?{x1:0,y1:a.originY-a.originX,x2:w,y2:w+a.originY-a.originX}:
 {x1:0,y1:a.originX+a.originY+1,x2:w,y2:a.originX+a.originY+1-w};
 return <svg className="story-axis" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
 <line {...line} stroke="#fde68a" strokeWidth=".055" strokeDasharray=".17 .10"/>
 </svg>;
}
type WorldMarker={art:string;x:number;y:number;state:CompanionState};
function Grid({m,placed,guide,children,world,marker}:{m:AxialSymmetryParams;placed:GridPiece[];guide:GridPiece[];children:(x:number,y:number,locked:GridPiece|undefined,p:GridPiece|undefined,g:GridPiece|undefined)=>React.ReactNode;world?:"repair"|"restored";marker?:WorldMarker}){
 return <div className={"story-grid-wrap"+(world?" core-world":"")} data-max-world={world} data-max-world-restored={world==="restored"?true:undefined}
 style={world?{backgroundImage:"linear-gradient(180deg,#0b203746,#09202ab5),url("+ENVIRONMENT_ART.campoEnsayos+")"}:undefined}>
 <div className={world?"core-world-grid-scroll":"story-grid-static"}>
 <div className="story-grid" style={{gridTemplateColumns:`repeat(${m.gridWidth},minmax(0,1fr))`}}>
 {Array.from({length:m.gridHeight*m.gridWidth},(_,i)=>{
 const x=i%m.gridWidth,y=Math.floor(i/m.gridWidth);
 return children(x,y,m.lockedReferencePieces.find(p=>p.x===x&&p.y===y),placed.find(p=>p.x===x&&p.y===y),guide.find(p=>p.x===x&&p.y===y));
 })}
 <Axis m={m}/>
 </div>
 </div>
 {marker&&<div className="core-world-path" aria-label="Sendero de Max junto al núcleo">
  <span className="core-world-location">Max · {world==="restored"?"núcleo restaurado":"columna "+(marker.x+1)+", fila "+(marker.y+1)}</span>
  <div className="core-world-companion" data-max-world-position={marker.x+","+marker.y}
   style={{left:`clamp(54px,${(marker.x+.5)*100/m.gridWidth}%,calc(100% - 54px))`}}
   aria-label={"Max junto a la casilla "+(marker.x+1)+","+(marker.y+1)}>
   <SceneCompanion name="Max" art={marker.art} state={marker.state}/>
  </div>
 </div>}
 </div>;
}
export function MaxRestoredCore({params,solution,companionArt}:{params:AxialSymmetryParams;solution:GridPiece[];companionArt:string}){
 return <section className="core-restoration" aria-label="Núcleo restaurado">
  <h3>¡El núcleo recupera el equilibrio!</h3>
  <Grid m={params} placed={solution} guide={[]} world="restored" marker={{art:companionArt,x:params.gridWidth-1,y:params.gridHeight-1,state:"result"}}>
  {(x,y,locked,p)=>{const piece=locked??p;return <span key={x+":"+y} className={"story-cell"+(locked?" story-cell--locked":"")} aria-label={piece?description(piece):undefined}>{piece&&<CorePieceArt piece={piece}/>}</span>;}}
  </Grid>
  <p>Las parejas reflejadas vuelven a formar un patrón equilibrado. El núcleo vuelve a brillar.</p>
 </section>;
}
export function MaxStoryBoard({params:m,boards,solution,guided,busy,companionArt,companionBody,onSubmit,onDraftChange}:Props){
 const [placed,setPlaced]=useState<GridPiece[]>(()=>m.preplacedMutablePieces);
 const [history,setHistory]=useState<GridPiece[][]>([]);
 const [kind,setKind]=useState<GridPieceKind>("CRYSTAL_CYAN");
 const [orientation,setOrientation]=useState<PieceOrientation>("0");
 const [seal,setSeal]=useState<string|null>(null);
 const [discordant,setDiscordant]=useState<Discordant|null>(null);
 const [position,setPosition]=useState({x:0,y:0});
 const [selectedCell,setSelectedCell]=useState<{x:number;y:number}|null>(null);
 const [moving,setMoving]=useState(false);
 const [bodyState,setBodyState]=useState<CompanionState>("idle");
 const diag=m.subMode==="DIAGNOSTIC_MULTI_SEAL";
 const world=m.subMode==="RESONATOR_EQUILIBRIUM";
 const pieceKey=(p:GridPiece)=>[p.x,p.y,p.kind,p.orientationDeg].join(":");
 const dirty=diag?seal!==null||discordant!==null:
  placed.map(pieceKey).sort().join("|")!==m.preplacedMutablePieces.map(pieceKey).sort().join("|");
 useEffect(()=>{onDraftChange(dirty);},[dirty,onDraftChange]);
 useEffect(()=>()=>onDraftChange(false),[onDraftChange]);
 const pieceArt=(p:GridPiece)=>world?<CorePieceArt piece={p}/>:<Glyph piece={p}/>;
 const fixed=(x:number,y:number)=>m.lockedReferencePieces.some(p=>p.x===x&&p.y===y);
 const directions=[{label:"arriba",icon:"↑",dx:0,dy:-1},{label:"izquierda",icon:"←",dx:-1,dy:0},{label:"abajo",icon:"↓",dx:0,dy:1},{label:"derecha",icon:"→",dx:1,dy:0}];
 function inBoard(x:number,y:number){return x>=0&&y>=0&&x<m.gridWidth&&y<m.gridHeight;}
 function togglePiece(x:number,y:number){
  if(busy||!inBoard(x,y)||fixed(x,y))return;
  setPosition({x,y});
  if(world)setHistory(prev=>[...prev,placed]);
  setPlaced(placed.some(q=>q.x===x&&q.y===y)?placed.filter(q=>q.x!==x||q.y!==y):[...placed,{x,y,kind,orientationDeg:orientation}]);
 }
 const selectedPiece=selectedCell?placed.find(p=>p.x===selectedCell.x&&p.y===selectedCell.y):undefined;
 const previewPiece=selectedPiece??{x:0,y:0,kind,orientationDeg:orientation};
 const rotated=(o:PieceOrientation):PieceOrientation=>orientations[(orientations.findIndex(a=>a.id===o)+1)%orientations.length]!.id;
 function changeWorld(next:GridPiece[]){
  setHistory(h=>[...h,placed]);setPlaced(next);setBodyState("interacting");
 }
 function chooseKind(id:GridPieceKind){setKind(id);setSelectedCell(null);setMoving(false);}
 function cancelSelection(){setSelectedCell(null);setMoving(false);}
 function rotateWorld(){
  if(busy)return;
  if(selectedPiece){
   if(selectedPiece.kind==="CORRUPTED_SHARD")return;
   changeWorld(placed.map(p=>p===selectedPiece?{...p,orientationDeg:rotated(p.orientationDeg)}:p));
  }else setOrientation(rotated(orientation));
 }
 function clickWorldCell(x:number,y:number){
  if(busy||!inBoard(x,y)||fixed(x,y))return;
  const target=placed.find(p=>p.x===x&&p.y===y);
  if(moving&&selectedPiece){
   if(target)return;
   changeWorld(placed.map(p=>p===selectedPiece?{...p,x,y}:p));
   setSelectedCell({x,y});setPosition({x,y});setMoving(false);return;
  }
  setPosition({x,y});
  if(target){setSelectedCell({x,y});setBodyState("approach");return;}
  if(selectedPiece)return;
  changeWorld([...placed,{x,y,kind,orientationDeg:orientation}]);
 }
 function removeWorld(){
  if(!selectedPiece||busy)return;
  changeWorld(placed.filter(p=>p!==selectedPiece));cancelSelection();
 }
 function undoWorld(){
  if(!history.length||busy)return;
  setPlaced(history.at(-1)!);setHistory(h=>h.slice(0,-1));cancelSelection();setBodyState("interacting");
 }
 function marker(x:number,y:number){return position.x===x&&position.y===y?" story-cell--max":"";}
 function token(x:number,y:number){return !world&&position.x===x&&position.y===y?<span className="story-max-token" aria-hidden="true">M</span>:null;}

 const companionControls=(<div className="story-companion-control" data-max-position={position.x+","+position.y}>
  {!world&&<img src={companionArt} alt="Max, compañero del reto"/>}
  <div className="story-companion-control__info"><strong>Juega con Max</strong>
    <p aria-live="polite">Columna {position.x+1}, fila {position.y+1}{fixed(position.x,position.y)?" · Pieza fija":""}</p>
    <small>Desplaza a Max y usa la pieza que has elegido. También puedes tocar el tablero directamente.</small>
  </div>
  <div className="story-companion-control__moves" role="group" aria-label="Mover a Max">
   {directions.map(d=><button type="button" key={d.label} aria-label={"Mover a Max "+d.label}
    disabled={busy||!inBoard(position.x+d.dx,position.y+d.dy)}
    onClick={()=>setPosition(p=>({x:p.x+d.dx,y:p.y+d.dy}))}>{d.icon}</button>)}
  </div>
  <button type="button" className="button button--primary" aria-label="Colocar o retirar con Max"
   disabled={busy||fixed(position.x,position.y)} onClick={()=>togglePiece(position.x,position.y)}>Colocar / retirar con Max</button>
 </div>);
 return <div className={"story-board"+(world?" story-board--world":"")}>
 {diag?<div className="story-seals">{boards.map(board=>{
 const option=m.diagnosticSeals.find(o=>o.sealId===board.sealId)!;
 const name=option.label;
 const letter=name.replace("Sello ","");
 return <article className="story-seal" key={board.sealId}>
 <button type="button" className="button button--ghost" disabled={busy} aria-label={"Seleccionar sello "+letter}
 aria-pressed={seal===board.sealId} onClick={()=>setSeal(board.sealId)}>
 {name}{seal===board.sealId?" · Elegido":""}{guided&&option.isSymmetricValid?" · Guía: correcto":""}</button>
 <Grid m={m} placed={board.pieces} guide={[]}>{(x,y,locked,p)=>{
 const selected=discordant?.sealId===board.sealId&&discordant.x===x&&discordant.y===y;
 const target=m.requiredDiscordantPiece;
 const help=guided&&target?.sealId===board.sealId&&target.x===x&&target.y===y;
 return p?<button key={x+":"+y} type="button" className={"story-cell"+(selected?" story-cell--selected":"")+(help?" story-cell--guide":"")}
 aria-label={name+", pieza "+x+","+y} title={description(p)} aria-pressed={selected} disabled={busy}
 onClick={()=>setDiscordant({sealId:board.sealId,x,y})}><Glyph piece={p}/></button>:
 <span key={x+":"+y} className={"story-cell"+(locked?" story-cell--locked":"")}>{locked&&<Glyph piece={locked}/>}</span>;
 }}</Grid></article>;
 })}</div>:<>
 {world&&<div className="core-objective"><strong>Restaura el núcleo</strong><p>Retira el cristal discordante y reconstruye las parejas al otro lado del eje.</p></div>}
 <div className="story-tools" role="group" aria-label="Tipo de pieza">{kinds.filter(k=>k.id!=="CORRUPTED_SHARD").map(k=><button type="button" key={k.id} aria-label={"Pieza "+k.label} aria-pressed={kind===k.id} disabled={busy} onClick={()=>chooseKind(k.id)}>{k.symbol} {k.label}</button>)}</div>
 {world?<div className="core-context-tools" role="group" aria-label="Herramientas de la pieza">
  <div className="core-selected-preview" data-core-preview={previewPiece.orientationDeg} aria-label={description(previewPiece)}>
   <CorePieceArt piece={previewPiece}/><span>{selectedPiece?"Pieza del núcleo":"Fragmento para colocar"}</span>
  </div>
  <button type="button" className="button button--ghost" aria-label="Girar pieza 90 grados" disabled={busy||moving||selectedPiece?.kind==="CORRUPTED_SHARD"} onClick={rotateWorld}>↻ Girar 90°</button>
  {selectedPiece&&<>
   <button type="button" className="button button--ghost" disabled={busy||moving||selectedPiece.kind==="CORRUPTED_SHARD"} onClick={()=>setMoving(true)}>Mover pieza</button>
   <button type="button" className="button button--ghost" disabled={busy||moving} onClick={removeWorld}>Retirar pieza</button>
   <button type="button" className="button button--ghost" disabled={busy} onClick={cancelSelection}>Cancelar selección</button>
  </>}
 </div>:<div className="story-tools" role="group" aria-label="Orientación">{orientations.map(o=><button type="button" key={o.id} aria-label={"Orientación "+o.label} aria-pressed={orientation===o.id} disabled={busy} onClick={()=>setOrientation(o.id)}>{o.arrow} {o.label}</button>)}</div>}
 {!world&&companionControls}
 <p className="story-instruction" aria-live="polite">{!world?"Elige una pieza y su dirección. Toca una casilla para colocarla o retirar la pieza existente.":moving?"Toca una casilla libre para mover la pieza, o cancela.":selectedPiece?"Pieza seleccionada. Puedes girarla, moverla o retirarla.": "Elige un fragmento, gíralo y toca una casilla libre. Toca una pieza del núcleo para seleccionarla."}</p>
 <Grid m={m} placed={placed} guide={guided?solution:[]} world={world?"repair":undefined} marker={world?{art:companionBody,...position,state:busy?"working":bodyState}:undefined}>{(x,y,locked,p,g)=>
 locked?<span key={x+":"+y} className={"story-cell story-cell--locked"+marker(x,y)} aria-label={description(locked)+", fija, "+x+","+y}>{pieceArt(locked)}{token(x,y)}</span>:
 <button key={x+":"+y} type="button" className={"story-cell"+(g?" story-cell--guide":"")+marker(x,y)+(world&&selectedCell?.x===x&&selectedCell?.y===y?" story-cell--selected":"")}
 aria-label={(world?"Casilla ":"Colocar o retirar pieza ")+x+","+y} aria-description={p?description(p):"Casilla libre"}
 aria-pressed={world&&p?selectedCell?.x===x&&selectedCell?.y===y:undefined}
 disabled={busy||(world&&moving&&!!p)}
 onClick={()=>world?clickWorldCell(x,y):togglePiece(x,y)}>
 {p?pieceArt(p):g?<span className="story-guide-ghost">{pieceArt(g)}</span>:null}{token(x,y)}</button>
 }</Grid>
 <div className="core-piece-actions">{world&&<button type="button" className="button button--ghost" disabled={busy||!history.length} onClick={undoWorld}>Deshacer pieza</button>}
 <button type="button" className="button button--ghost" disabled={busy} onClick={()=>{if(world){changeWorld(m.preplacedMutablePieces);cancelSelection();}else{setPlaced(m.preplacedMutablePieces);setHistory([]);}}}>Reiniciar piezas</button></div>
 </>}
 <p className="story-internal-note" data-max-draft={dirty}>El progreso se guarda al comprobar el reto. Las piezas y selecciones sin comprobar son temporales.</p>
 <button type="button" className="button button--primary" disabled={busy||moving} onClick={()=>onSubmit(diag?
 {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:seal?[seal]:[],...(discordant?{selectedDiscordantPiece:discordant}:{})}:
 {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:placed})}>Comprobar equilibrio</button>
 </div>;
}
