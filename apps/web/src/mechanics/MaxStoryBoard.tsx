import React, {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {sceneFor} from "./scene-contract/scene-contract.mjs";
import {useMaxSealTravel} from "./MaxSealTravel.js";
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
 onTravelChange?:(moving:boolean)=>void;
 contextualTravel?:boolean;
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
function axisLine(m:AxialSymmetryParams){
 const a=m.axis,w=m.gridWidth,h=m.gridHeight;
 return a.kind==="VERTICAL"?{x1:a.x+.5,y1:0,x2:a.x+.5,y2:h}:
 a.kind==="HORIZONTAL"?{x1:0,y1:a.y+.5,x2:w,y2:a.y+.5}:
 a.kind==="DIAGONAL_MAIN"?{x1:0,y1:a.originY-a.originX,x2:w,y2:w+a.originY-a.originX}:
 {x1:0,y1:a.originX+a.originY+1,x2:w,y2:a.originX+a.originY+1-w};
}
function Axis({m}:{m:AxialSymmetryParams}){
 const w=m.gridWidth,h=m.gridHeight,line=axisLine(m);
 return <svg className="story-axis" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
 <line {...line} stroke="#fde68a" strokeWidth=".055" strokeDasharray=".17 .10"/>
 </svg>;
}
/** Exact miniature; inspection keeps the full accessible geometry. */
function SealStone({m,pieces}:{m:AxialSymmetryParams;pieces:GridPiece[]}){
 const w=m.gridWidth,h=m.gridHeight;
 const visiblePieces=[...m.lockedReferencePieces.filter(f=>!pieces.some(p=>p.x===f.x&&p.y===f.y)),...pieces];
 return <svg className="seal-stone-art" viewBox="0 0 160 112" aria-hidden="true">
  <ellipse cx="80" cy="100" rx="66" ry="9" fill="#06151d" opacity=".8"/>
  <path d="M17 81 30 94H130L143 81V25L130 12H30L17 25Z" fill="#253b3a" stroke="#8ba69a" strokeWidth="2"/>
  <path d="M23 27 35 17H125L137 27V76L125 87H35L23 76Z" fill="#152d30" stroke="#bca87c" strokeWidth="2"/>
  <svg x="31" y="24" width="98" height="56" viewBox={"0 0 "+w+" "+h}>
   {Array.from({length:w+1},(_,x)=><line key={"x"+x} x1={x} y1={0} x2={x} y2={h} stroke="#6b9694" strokeOpacity=".35" strokeWidth=".025"/>)}
   {Array.from({length:h+1},(_,y)=><line key={"y"+y} x1={0} y1={y} x2={w} y2={y} stroke="#6b9694" strokeOpacity=".35" strokeWidth=".025"/>)}
   <line {...axisLine(m)} stroke="#fde68a" strokeWidth=".055" strokeDasharray=".17 .10"/>
   {visiblePieces.map(piece=><svg key={piece.x+":"+piece.y} data-seal-preview-cell={piece.x+","+piece.y} x={piece.x} y={piece.y} width="1" height="1" viewBox="0 0 64 64"><CorePieceArt piece={piece}/></svg>)}
  </svg>
 </svg>;
}
type WorldMarker={art:string;x:number;y:number;state:CompanionState};
function Grid({m,placed,guide,children,world,marker}:{m:AxialSymmetryParams;placed:GridPiece[];guide:GridPiece[];children:(x:number,y:number,locked:GridPiece|undefined,p:GridPiece|undefined,g:GridPiece|undefined)=>React.ReactNode;world?:"repair"|"restored";marker?:WorldMarker}){
 return <div className={"story-grid-wrap"+(world?" core-world":"")} data-max-world={world} data-max-world-restored={world==="restored"?true:undefined} tabIndex={m.subMode==="DIAGNOSTIC_MULTI_SEAL"?0:undefined} role={m.subMode==="DIAGNOSTIC_MULTI_SEAL"?"region":undefined} aria-label={m.subMode==="DIAGNOSTIC_MULTI_SEAL"?"Detalle del sello; desplaza para ver todas las columnas":undefined}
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
export function MaxStoryBoard({params:m,boards,solution,guided,busy,companionArt,companionBody,onSubmit,onDraftChange,onTravelChange,contextualTravel=false}:Props){
 const [placed,setPlaced]=useState<GridPiece[]>(()=>m.preplacedMutablePieces);
 const [history,setHistory]=useState<GridPiece[][]>([]);
 const [kind,setKind]=useState<GridPieceKind>("CRYSTAL_CYAN");
 const [orientation,setOrientation]=useState<PieceOrientation>("0");
 const [seal,setSeal]=useState<string|null>(null);
 const [discovery,setDiscovery]=useState<1|2>(1);
 const [localNotice,setLocalNotice]=useState("");
 const stepHeading=useRef<HTMLHeadingElement>(null);
 const focusStep=useRef(false);
 const [legacyExamined,setLegacyExamined]=useState<string|null>(()=>boards[0]?.sealId??null);
 const [comparing,setComparing]=useState(false);
 const [discordant,setDiscordant]=useState<Discordant|null>(null);
 const [position,setPosition]=useState({x:0,y:0});
 const [selectedCell,setSelectedCell]=useState<{x:number;y:number}|null>(null);
 const [moving,setMoving]=useState(false);
 const [bodyState,setBodyState]=useState<CompanionState>("idle");
 const diag=m.subMode==="DIAGNOSTIC_MULTI_SEAL";
 const world=m.subMode==="RESONATOR_EQUILIBRIUM";
 const sealScene=useMemo(()=>contextualTravel&&diag&&boards.length===3&&m.diagnosticSeals.length===3&&m.diagnosticSeals.every(o=>boards.some(b=>b.sealId===o.sealId))?sceneFor("max","N2",boards.map(b=>({sealId:b.sealId,label:m.diagnosticSeals.find(o=>o.sealId===b.sealId)!.label}))):null,[contextualTravel,diag,boards,m.diagnosticSeals]);
 const travel=useMaxSealTravel(sealScene);
 const sealTravel=!!sealScene&&travel.state.moving;
 const twoSteps=diag&&contextualTravel;
 const incompatible=!!seal&&discordant?.sealId===seal;
 function changeDiscovery(next:1|2){focusStep.current=true;setDiscovery(next);setLocalNotice("");}
 useLayoutEffect(()=>{if(focusStep.current){focusStep.current=false;stepHeading.current?.focus({preventScroll:true});}},[discovery]);
 function chooseSeal(id:string){if(busy||travel.isMoving())return;setSeal(id);if(twoSteps){changeDiscovery(2);}}
 function choosePiece(id:string,x:number,y:number){if(busy||travel.isMoving()||(twoSteps&&discovery!==2))return;setDiscordant({sealId:id,x,y});setLocalNotice("");}

 const examined=sealScene?(sealTravel?null:travel.state.current):legacyExamined;
 function inspectSeal(id:string){if(busy)return;setComparing(false);if(sealScene)travel.go(id);else setLegacyExamined(id);}
 useLayoutEffect(()=>{onTravelChange?.(sealTravel);},[sealTravel,onTravelChange]);
 useEffect(()=>()=>onTravelChange?.(false),[onTravelChange]);
 useEffect(()=>{
  if(!sealTravel)return;
  const key=(e:KeyboardEvent)=>{if(e.key==="Escape"&&!e.defaultPrevented){e.preventDefault();travel.cancel();}};
  window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);
 },[sealTravel,travel.cancel]);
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
 const examinedBoard=boards.find(b=>b.sealId===examined);
 const examinedOption=m.diagnosticSeals.find(o=>o.sealId===examined);
 const sealName=(id:string)=>m.diagnosticSeals.find(o=>o.sealId===id)?.label??"Sello";
 function submitResponse(){
  if(busy||(diag&&sealScene&&(travel.isMoving()||!examined)))return;
  if(twoSteps){
   if(!seal||discovery!==2){setLocalNotice("Primero elige el sello que funciona como un espejo.");return;}
   if(!discordant){setLocalNotice("Señala también la pieza desplazada en otro sello.");return;}
   if(incompatible){setLocalNotice("Las dos elecciones se contradicen. Busca la pieza en otro sello o cambia tu primer descubrimiento.");return;}
  }
  setLocalNotice("");
  onSubmit(diag?
   {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:seal?[seal]:[],...(discordant?{selectedDiscordantPiece:discordant}:{})}:
   {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:placed});
 }
 const confirm=<button type="button" className="button button--primary seal-confirm" disabled={busy||moving||sealTravel||(diag&&!examined)} onClick={submitResponse}>{twoSteps?"Comprobar los dos descubrimientos":"Comprobar equilibrio"}</button>;
 return <div className={"story-board"+(world?" story-board--world":diag?" story-board--seals":"")}>
 {diag?<section className="seal-world" data-max-seal-world="" data-max-discovery={twoSteps?discovery:undefined} data-max-travel={sealScene?(sealTravel?"TRAVELLING":examined?"ARRIVED":"IDLE"):undefined} aria-label="Los sellos del puente"
  style={{backgroundImage:"linear-gradient(180deg,#0b203746,#09202ad9),url("+ENVIRONMENT_ART.campoEnsayos+")"}}>
  {twoSteps&&<header className="seal-discovery">
   <p className="seal-mission">Ayuda a Max a reparar el puente. Descubre qué sello conserva el reflejo y qué pieza está fuera de su lugar.</p>
   <details className="seal-example" data-max-example="">
    <summary>Ver un ejemplo de simetría</summary>
    <svg viewBox="0 0 240 88" role="img" aria-label="Dos flechas a igual altura y a igual distancia del eje vertical; la izquierda apunta a la izquierda y la derecha a la derecha.">
     <line x1="120" y1="8" x2="120" y2="80" stroke="#facc15" strokeWidth="2" strokeDasharray="5 4"/>
     <path d="M92 34H66V25L45 44 66 63V54H92Z" fill="#67e8f9" stroke="#d7f9ff"/>
     <path d="M148 34H174V25L195 44 174 63V54H148Z" fill="#67e8f9" stroke="#d7f9ff"/>
     <path d="M69 72H120 M120 72H171" stroke="#e2e8f0" strokeDasharray="3 3"/>
    </svg>
    <p>En un reflejo, las dos figuras están a la misma altura y a la misma distancia de la línea central. Sus direcciones también se reflejan.</p>
   </details>
   {guided&&<p className="seal-guided-mode">Modo guiado · Puedes practicar y seguir la historia; no es un acierto autónomo.</p>}
   <h3 ref={stepHeading} tabIndex={-1}>Paso {discovery} de 2 · {discovery===1?"Encuentra el sello espejo":"Encuentra la pieza fuera de lugar"}</h3>
   <p>{discovery===1?"Examina y compara los sellos. Elige el que funciona como un espejo.":"Busca en otro sello una pieza demasiado cerca o demasiado lejos de la línea central. Tócala."}</p>
   {discovery===2&&<button type="button" className="button button--ghost seal-back-step" disabled={busy||sealTravel} onClick={()=>changeDiscovery(1)}>Cambiar el sello elegido</button>}
  </header>}
  <div className={"seal-world-overview"+(sealScene?" seal-world-overview--route":"")}>
   <p className="seal-world-caption"><strong>Visión de Patrones</strong><span>{twoSteps?"Toca un sello para acercarte con Max.":"Descubre qué sello conserva el reflejo y localiza la pieza desplazada."}</span></p>
   <div className="seal-pedestals" role="group" aria-label="Examinar sellos">
    {boards.map(board=>{
     const name=sealName(board.sealId),letter=name.replace("Sello ","");
     return <button type="button" key={board.sealId} className="seal-pedestal" data-examine-seal={board.sealId}
      aria-label={"Examinar sello "+letter} aria-pressed={examined===board.sealId} disabled={busy} onClick={()=>inspectSeal(board.sealId)}>
      <SealStone m={m} pieces={board.pieces}/><strong>{name}</strong>
      <span>{sealTravel&&travel.state.target===board.sealId?"En camino":examined===board.sealId?"En examen":seal===board.sealId?"Elegido":"Examinar"}{guided&&m.diagnosticSeals.find(o=>o.sealId===board.sealId)?.isSymmetricValid?" · Guía: correcto":""}</span>
     </button>;
    })}
   </div>
   <div className="seal-world-path" aria-label={sealTravel?"Max se desplaza":examined?"Max junto a "+sealName(examined):"Max en el sendero"}>
    <div className="seal-world-companion" data-max-seal-position={sealScene?travel.state.current??"spawn":examined??undefined} data-max-seal-target={sealTravel?travel.state.target??"spawn":undefined}
     data-max-ground-x={sealScene?travel.state.point[0].toFixed(3):undefined} data-max-ground-y={sealScene?travel.state.point[1].toFixed(3):undefined}
     style={sealScene?{left:travel.state.point[0]+"%",bottom:(2+Math.max(0,82-travel.state.point[1])*1.5)+"%",transition:"none"}:{left:"clamp(34px,"+((Math.max(0,boards.findIndex(b=>b.sealId===examined))+.5)/Math.max(1,boards.length))*100+"%,calc(100% - 34px))"}}>
     <SceneCompanion name="Max" art={companionBody} state={busy?"working":sealTravel?"approach":seal||discordant?"interacting":"idle"}/>
    </div>
   </div>
   <div className="seal-choice-summary" role="status">
    <span>{twoSteps?"Sello elegido: ":"Equilibrado: "}<strong data-max-chosen-seal={seal??undefined}>{seal?sealName(seal):"sin elegir"}</strong></span>
    <span>{twoSteps?"Pieza señalada: ":"Pieza: "}<strong data-max-chosen-piece={discordant?.sealId}>{discordant?(twoSteps?sealName(discordant.sealId):sealName(discordant.sealId)+", "+(discordant.x+1)+","+(discordant.y+1)):"sin señalar"}</strong></span>
    {twoSteps&&discordant&&<details className="seal-coordinates"><summary>Posición</summary>Columna {discordant.x+1}, fila {discordant.y+1}</details>}
   </div>
  </div>
  {sealScene&&!examined&&<div className="story-seal seal-detail seal-arrival" data-seal-arrival="">
   <p role="status">{sealTravel?(travel.state.target?"Max se acerca a "+sealName(travel.state.target)+".":"Max vuelve al último apoyo."):"Elige un sello para acercarte y examinarlo."}</p>
   {sealTravel&&<button type="button" className="button button--ghost" disabled={busy} onClick={travel.cancel}>Cancelar desplazamiento de Max</button>}
  </div>}
  {examinedBoard&&examinedOption&&<article className="story-seal seal-detail" data-seal-detail={examinedBoard.sealId}>
   <div className="seal-detail-toolbar">
    {(!twoSteps||discovery===1)&&<button type="button" className={"button "+(twoSteps?"button--primary":"button--ghost")} disabled={busy} aria-label={twoSteps?"Elegir este sello: "+examinedOption.label:"Seleccionar sello "+examinedOption.label.replace("Sello ","")}
     aria-pressed={seal===examinedBoard.sealId} onClick={()=>chooseSeal(examinedBoard.sealId)}>{twoSteps?"Elegir este sello":seal===examinedBoard.sealId?"Equilibrado marcado":"Marcar sello equilibrado"}</button>}
    {(!twoSteps||discovery===2)&&confirm}
   </div>
   <div className="seal-detail-heading"><strong>{examinedOption.label} · detalle</strong><span>{twoSteps&&discovery===1?"Observa el reflejo a ambos lados de la línea.":"Toca una pieza para señalarla."}</span></div><p className="seal-scroll-note">Desplaza el detalle si no caben todas las columnas.</p>
   <Grid m={m} placed={examinedBoard.pieces} guide={[]}>{(x,y,locked,p)=>{
    const selected=discordant?.sealId===examinedBoard.sealId&&discordant.x===x&&discordant.y===y;
    const target=m.requiredDiscordantPiece;
    const help=guided&&target?.sealId===examinedBoard.sealId&&target.x===x&&target.y===y;
    return p&&(!twoSteps||discovery===2)?<button key={x+":"+y} type="button" className={"story-cell"+(selected?" story-cell--selected":"")+(help?" story-cell--guide":"")}
     aria-label={examinedOption.label+", pieza "+x+","+y} aria-description={description(p)} title={description(p)} aria-pressed={selected} disabled={busy}
     onClick={()=>choosePiece(examinedBoard.sealId,x,y)}><CorePieceArt piece={p}/></button>:
     <span key={x+":"+y} className={"story-cell"+(locked&&!p?" story-cell--locked":"")} aria-label={p||locked?description((p??locked)!):undefined}>{(p||locked)&&<CorePieceArt piece={(p??locked)!}/>}</span>;
   }}</Grid>
   {twoSteps&&discovery===2&&(localNotice||incompatible)&&<p className="seal-choice-warning" role="status">{localNotice||(incompatible?"Has señalado una pieza del mismo sello que elegiste como equilibrado. Elige una pieza de otro sello o cambia tu elección.":"")}</p>}
   {guided&&examinedOption.isSymmetricValid&&<p className="seal-guide-note">Guía: correcto.</p>}
  </article>}
   <button type="button" className="button button--ghost seal-compare-toggle" aria-expanded={comparing} aria-controls="seal-comparison" disabled={busy||sealTravel||!examined} onClick={()=>{if(!travel.isMoving())setComparing(v=>!v);}}>{comparing?"Cerrar comparación":"Comparar sellos"}</button>
  {comparing&&<section id="seal-comparison" className="seal-comparison" aria-labelledby="seal-compare-title" data-seal-comparison="">
   <h3 id="seal-compare-title">Compara los reflejos</h3>
   <p>Observa los sellos completos con las mismas coordenadas y el eje. Esta vista no cambia tu respuesta; usa el detalle ampliado para señalar piezas.</p>
   <div className="seal-comparison-boards">
    {boards.map(board=><article key={board.sealId} className="seal-comparison-board" data-compare-seal={board.sealId} aria-label={sealName(board.sealId)}>
     <strong>{sealName(board.sealId)}</strong>
     <Grid m={m} placed={board.pieces} guide={[]}>{(x,y,locked,p)=>{
      const piece=locked??p;
      return <span key={x+":"+y} className={"story-cell"+(locked?" story-cell--locked":"")}
       aria-label={"Columna "+(x+1)+", fila "+(y+1)+(piece?": "+description(piece):": vacía")}>{piece&&<CorePieceArt piece={piece}/>}</span>;
     }}</Grid>
    </article>)}
   </div>
  </section>}
 </section>:<>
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
 {!diag&&confirm}
 </div>;
}
