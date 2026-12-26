import {usePieceTools} from "./use-piece-tools.js";
import React, {useEffect,useLayoutEffect,useMemo,useRef,useState} from "react";
import {GameDetails,focusGameControl} from "../components/GamePanel.js";
import {sceneFor} from "./scene-contract/scene-contract.mjs";
import {useMaxSealTravel} from "./MaxSealTravel.js";
import type {AxialSymmetryParams,GridPiece,GridPieceKind,PieceOrientation} from "@sylzei/content-schemas";
import {reflectPieceAcrossAxis,type PlayerMechanicResponse} from "@sylzei/core";
import {gameCue} from "../utils/gameAudio.js";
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
 muted?:boolean;
 result?:{kind:"success"|"error";serial:number};
 help?:React.ReactNode;
 helpStatus?:string;
 helpError?:string;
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
function Axis({m,pulse}:{m:AxialSymmetryParams;pulse?:number}){
 const w=m.gridWidth,h=m.gridHeight,line=axisLine(m);
 return <svg className="story-axis" data-mirror-pulse={pulse||undefined} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" aria-hidden="true">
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
function Grid({m,placed,guide,children,world,marker,pulse}:{m:AxialSymmetryParams;placed:GridPiece[];guide:GridPiece[];children:(x:number,y:number,locked:GridPiece|undefined,p:GridPiece|undefined,g:GridPiece|undefined)=>React.ReactNode;world?:"repair"|"restored"|"build";marker?:WorldMarker;pulse?:number}){
 return <div className={"story-grid-wrap"+(world?" core-world":"")} data-max-world={world} data-max-world-restored={world==="restored"?true:undefined} tabIndex={m.subMode==="DIAGNOSTIC_MULTI_SEAL"?0:undefined} role={m.subMode==="DIAGNOSTIC_MULTI_SEAL"?"region":undefined} aria-label={m.subMode==="DIAGNOSTIC_MULTI_SEAL"?"Detalle del sello; desplaza para ver todas las columnas":undefined}
 style={world?{backgroundImage:"linear-gradient(180deg,#0b203746,#09202ab5),url("+ENVIRONMENT_ART.campoEnsayos+")"}:undefined}>
 <div className={world?"core-world-grid-scroll":"story-grid-static"}>
 <div className="story-grid" style={{gridTemplateColumns:`repeat(${m.gridWidth},minmax(0,1fr))`,"--board-cols":m.gridWidth,"--board-rows":m.gridHeight} as React.CSSProperties}>
 {Array.from({length:m.gridHeight*m.gridWidth},(_,i)=>{
 const x=i%m.gridWidth,y=Math.floor(i/m.gridWidth);
 return children(x,y,m.lockedReferencePieces.find(p=>p.x===x&&p.y===y),placed.find(p=>p.x===x&&p.y===y),guide.find(p=>p.x===x&&p.y===y));
 })}
 <Axis key={pulse} m={m} pulse={pulse}/>
 </div>
 </div>
 {marker&&<div className="core-world-path" aria-label="Sendero de Max junto al núcleo">
  <span className="core-world-location">Max · {world==="restored"?"núcleo restaurado":"columna "+(marker.x+1)+", fila "+(marker.y+1)}</span>
  <div className="core-world-companion" data-max-world-position={marker.x+","+marker.y} data-direct-companion={world!=="restored"||undefined}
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
export function MaxStoryBoard({params:m,boards,solution,guided,busy,companionBody,onSubmit,onDraftChange,onTravelChange,contextualTravel=false,muted=true,result,help,helpStatus,helpError}:Props){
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
 const fixed=(x:number,y:number)=>m.lockedReferencePieces.some(p=>p.x===x&&p.y===y);
 const directions=[{label:"arriba",icon:"↑",dx:0,dy:-1},{label:"izquierda",icon:"←",dx:-1,dy:0},{label:"abajo",icon:"↓",dx:0,dy:1},{label:"derecha",icon:"→",dx:1,dy:0}];
 const onBoard=(x:number,y:number)=>x>=0&&y>=0&&x<m.gridWidth&&y<m.gridHeight;
 const locate=(x:number,y:number)=>placed.find(p=>p.x===x&&p.y===y);
 const selectedPiece=selectedCell?locate(selectedCell.x,selectedCell.y):undefined;
 const previewPiece=selectedPiece??{x:0,y:0,kind,orientationDeg:orientation};
 const rotated=(o:PieceOrientation):PieceOrientation=>orientations[(orientations.findIndex(a=>a.id===o)+1)%4]!.id;
 const [padOpen,setPadOpen]=useState(false);
 const [placedAt,setPlacedAt]=useState("");
 const [axisPulse,setAxisPulse]=useState(0);
 const [angles,setAngles]=useState<Record<string,number>>({});
 const drag=useRef<{kind:GridPieceKind;orientation:PieceOrientation;source?:{x:number;y:number}}|null>(null);
 const touch=useRef<{id:number;x:number;y:number;held:boolean;timer:number}|null>(null);
 const suppressClick=useRef(false);
 const surface=useRef<HTMLDivElement>(null),pieceTools=useRef<HTMLDivElement>(null);
 const pieceAnchor=selectedPiece&&!moving?`[data-direct-cell="${selectedPiece.x},${selectedPiece.y}"]`:null;
 const toolsPlacement=usePieceTools(pieceAnchor,surface,pieceTools);
 const pieceMenuId=React.useId();
 function cellAt(x:number,y:number){return surface.current?.querySelector<HTMLButtonElement>(`[data-direct-cell="${x},${y}"]`);}
 useEffect(()=>()=>{if(touch.current)window.clearTimeout(touch.current.timer);},[]);
 function openTools(x:number,y:number){setSelectedCell({x,y});setPosition({x,y});setBodyState("approach");}
 function returnCell(x:number,y:number){requestAnimationFrame(()=>focusGameControl(cellAt(x,y)));}

 function angleOf(p:GridPiece){const a=angles[p.x+","+p.y];return a!==undefined&&a%360===Number(p.orientationDeg)?a:Number(p.orientationDeg);}
 function changeBoard(next:GridPiece[]){
  const pairs=(draft:GridPiece[])=>{
   const all=[...m.lockedReferencePieces,...draft],keys=new Set(all.map(pieceKey));
   return new Set(draft.filter(p=>{
    if(p.kind==="CORRUPTED_SHARD")return false;
    const mirror={...p,...reflectPieceAcrossAxis(p,m.axis)};
    return (mirror.x!==p.x||mirror.y!==p.y)&&keys.has(pieceKey(mirror));
   }).map(pieceKey));
  };
  setLocalNotice("");
  const previous=pairs(placed);
  if([...pairs(next)].some(key=>!previous.has(key)))setAxisPulse(v=>v+1);
  setHistory(h=>[...h,placed]);setPlaced(next);setBodyState("interacting");
 }
 function chooseKind(id:GridPieceKind){setKind(id);setSelectedCell(null);setMoving(false);}
 function cancelSelection(){setSelectedCell(null);setMoving(false);}
 function rotatePiece(piece=selectedPiece){
  if(busy||moving||piece?.kind==="CORRUPTED_SHARD")return;
  if(piece){setAngles(a=>({...a,[piece.x+","+piece.y]:angleOf(piece)+90}));changeBoard(placed.map(p=>p===piece?{...p,orientationDeg:rotated(p.orientationDeg)}:p));}
  else setOrientation(rotated(orientation));
  gameCue("rotate",muted);
 }
 function placePiece(x:number,y:number,id=kind,dir=orientation){
  if(busy||!onBoard(x,y)||fixed(x,y)||locate(x,y))return;
  setAngles(a=>({...a,[x+","+y]:Number(dir)}));
  changeBoard([...placed,{x,y,kind:id,orientationDeg:dir}]);setPosition({x,y});setSelectedCell(null);setPlacedAt(x+","+y);gameCue("place",muted);
 }
 function movePiece(p:GridPiece,x:number,y:number){
  if(busy||!onBoard(x,y)||fixed(x,y)||locate(x,y))return;
  changeBoard(placed.map(q=>q===p?{...q,x,y}:q));setAngles(a=>({...a,[x+","+y]:angleOf(p)}));
  setPosition({x,y});setSelectedCell({x,y});setMoving(false);setPlacedAt(x+","+y);gameCue("place",muted);
 }
 function removePiece(piece=selectedPiece){
  if(!piece||busy)return;
  changeBoard(placed.filter(p=>p!==piece));cancelSelection();setPlacedAt("");
 }
 function clickCell(x:number,y:number,keyboard:boolean){
  if(busy||!onBoard(x,y)||fixed(x,y))return;
  const target=locate(x,y);
  if(moving&&selectedPiece){if(!target)movePiece(selectedPiece,x,y);return;}
  setPosition({x,y});
  if(target){setSelectedCell({x,y});if(!keyboard&&target.kind!=="CORRUPTED_SHARD")rotatePiece(target);else setBodyState("approach");return;}
  placePiece(x,y);
 }
 function undo(){if(history.length&&!busy){setPlaced(history.at(-1)!);setHistory(h=>h.slice(0,-1));cancelSelection();setPlacedAt("");setBodyState("interacting");}}
 function selectKey(e:React.KeyboardEvent,x:number,y:number){
  if(e.ctrlKey||e.metaKey||e.altKey||e.repeat)return;
  const piece=locate(x,y);
  if(e.key.toLowerCase()==="r"&&piece){e.preventDefault();setSelectedCell({x,y});rotatePiece(piece);}
  else if((e.key==="Delete"||e.key==="Backspace")&&piece){e.preventDefault();removePiece(piece);}
  else if((e.key==="ContextMenu"||(e.shiftKey&&e.key==="F10"))&&piece){e.preventDefault();openTools(x,y);requestAnimationFrame(()=>pieceTools.current?.querySelector<HTMLElement>('button:not(:disabled)')?.focus());}
  else if(e.key==="Escape")cancelSelection();
 }
 function beginDrag(payload:NonNullable<typeof drag.current>,e:React.DragEvent){
  if(busy||moving){e.preventDefault();return;}
  drag.current=payload;e.dataTransfer.effectAllowed=payload.source?"move":"copy";e.dataTransfer.setData("text/plain","max-piece");
 }
 function finishDrag(x:number,y:number){
  const payload=drag.current;drag.current=null;if(!payload||busy)return;
  const source=payload.source&&locate(payload.source.x,payload.source.y);
  if(source?.kind==="CORRUPTED_SHARD"){setLocalNotice("Usa Retirar para sacar el cristal discordante.");return;}
  if(source)movePiece(source,x,y);else if(!payload.source){chooseKind(payload.kind);placePiece(x,y,payload.kind,payload.orientation);}
 }
 function touchStart(e:React.PointerEvent<HTMLElement>,payload:NonNullable<typeof drag.current>){
  if(e.pointerType==="mouse"||busy||moving||!e.isPrimary||touch.current)return;
  suppressClick.current=false;drag.current=payload;
  const start={id:e.pointerId,x:e.clientX,y:e.clientY,held:false,timer:0};
  if(payload.source)start.timer=window.setTimeout(()=>{
   if(touch.current!==start||!payload.source)return;
   start.held=true;openTools(payload.source.x,payload.source.y);
  },480);
  touch.current=start;e.currentTarget.setPointerCapture(e.pointerId);
 }
 function touchMove(e:React.PointerEvent<HTMLElement>){
  const start=touch.current;if(!start||start.id!==e.pointerId)return;
  if(Math.hypot(e.clientX-start.x,e.clientY-start.y)>=8){
   window.clearTimeout(start.timer);if(!start.held&&drag.current?.source)setSelectedCell(null);
  }
 }
 function touchEnd(e:React.PointerEvent<HTMLElement>){
  const start=touch.current;if(!start||start.id!==e.pointerId)return;
  window.clearTimeout(start.timer);touch.current=null;
  const payload=drag.current,travelled=Math.hypot(e.clientX-start.x,e.clientY-start.y)>=8;
  if(start.held||!travelled){
   drag.current=null;
   if(payload?.source){suppressClick.current=true;openTools(payload.source.x,payload.source.y);}
   return;
  }
  suppressClick.current=true;
  const hit=e.currentTarget.ownerDocument.elementFromPoint(e.clientX,e.clientY),cell=hit?.closest<HTMLElement>("[data-direct-cell]");
  if(payload?.source&&locate(payload.source.x,payload.source.y)?.kind==="CORRUPTED_SHARD"){drag.current=null;setLocalNotice("Usa Retirar para sacar el cristal discordante.");return;}
  if(cell&&surface.current?.contains(cell)&&!cell.hasAttribute("aria-pressed")){const [x,y]=cell.dataset.directCell!.split(",").map(Number);finishDrag(x!,y!);}
  else {drag.current=null;setLocalNotice("La pieza no se ha movido. Arrástrala a una casilla libre.");}
 }
 function cancelTouch(e:React.PointerEvent<HTMLElement>){
  if(touch.current?.id!==e.pointerId)return;
  window.clearTimeout(touch.current.timer);touch.current=null;drag.current=null;
 }
 function nativeDragEnd(){drag.current=null;}
 const marker=(x:number,y:number)=>padOpen&&position.x===x&&position.y===y?" story-cell--max":"";
 const failedPiece=result?.kind==="error"?placed.find(p=>!solution.some(s=>pieceKey(s)===pieceKey(p))):undefined;
 const companionControls=(<div className="story-companion-control" data-max-position={position.x+","+position.y}>
  <p aria-live="polite">Columna {position.x+1}, fila {position.y+1}{fixed(position.x,position.y)?" · Pieza fija":""}</p>
  <div className="story-companion-control__moves" role="group" aria-label="Mover a Max">
   {directions.map(d=><button type="button" key={d.label} aria-label={"Mover a Max "+d.label}
    disabled={busy||!onBoard(position.x+d.dx,position.y+d.dy)} onClick={()=>setPosition(p=>({x:p.x+d.dx,y:p.y+d.dy}))}>{d.icon}</button>)}
  </div>
  <button type="button" className="button button--primary" aria-label="Colocar o retirar con Max" disabled={busy||fixed(position.x,position.y)}
   onClick={()=>{const p=locate(position.x,position.y);if(p)removePiece(p);else placePiece(position.x,position.y);}}>Colocar / retirar</button>
 </div>);
 const examinedBoard=boards.find(b=>b.sealId===examined);
 const examinedOption=m.diagnosticSeals.find(o=>o.sealId===examined);
 const [guideHidden,setGuideHidden]=useState(false);
 const guideVisible=guided&&!guideHidden;
 useEffect(()=>{if(!guided)setGuideHidden(false);},[guided]);
 const compareTrigger=useRef<HTMLButtonElement>(null);
 function closeCompare(){setComparing(false);focusGameControl(compareTrigger.current);}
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
 return <div className={"story-board"+(diag?" story-board--seals":" story-board--direct"+(world?" story-board--world":""))} data-direct-board={diag?undefined:true} data-direct-result={result?.kind}>
 {diag?<section className="seal-world" data-max-seal-world="" data-max-discovery={twoSteps?discovery:undefined} data-max-travel={sealScene?(sealTravel?"TRAVELLING":examined?"ARRIVED":"IDLE"):undefined} aria-label="Los sellos del puente"
  style={{backgroundImage:"linear-gradient(180deg,#0b203746,#09202ad9),url("+ENVIRONMENT_ART.campoEnsayos+")"}}>
  {twoSteps&&<header className="seal-discovery">
   <p className="seal-mission">Ayuda a Max a reparar el puente.</p>
   <GameDetails className="seal-example" label="Ver un ejemplo de simetría" closeLabel="Cerrar ejemplo" markers={{"data-max-example":""}}>
    <svg viewBox="0 0 240 88" role="img" aria-label="Dos flechas a igual altura y a igual distancia del eje vertical; la izquierda apunta a la izquierda y la derecha a la derecha.">
     <line x1="120" y1="8" x2="120" y2="80" stroke="#facc15" strokeWidth="2" strokeDasharray="5 4"/>
     <path d="M92 34H66V25L45 44 66 63V54H92Z" fill="#67e8f9" stroke="#d7f9ff"/>
     <path d="M148 34H174V25L195 44 174 63V54H148Z" fill="#67e8f9" stroke="#d7f9ff"/>
     <path d="M69 72H120 M120 72H171" stroke="#e2e8f0" strokeDasharray="3 3"/>
    </svg>
    <p>En un reflejo, las dos figuras están a la misma altura y a la misma distancia de la línea central. Sus direcciones también se reflejan.</p>
   </GameDetails>
   {guided&&<><p className="seal-guided-mode">Modo guiado · Puedes practicar y seguir la historia; no es un acierto autónomo.</p><button type="button" className="button button--ghost" aria-pressed={guideVisible} onClick={()=>setGuideHidden(v=>!v)}>{guideVisible?"Ocultar marcas de la guía":"Ver marcas de la guía"}</button></>}
   <h3 ref={stepHeading} tabIndex={-1}>Paso {discovery} de 2 · {discovery===1?"Encuentra el sello espejo":"Encuentra la pieza fuera de lugar"}</h3>
   <p>{discovery===1?"Elige el sello que hace de espejo.":"Busca en otro sello una pieza demasiado cerca o demasiado lejos de la línea central. Tócala."}</p>
   {discovery===2&&<button type="button" className="button button--ghost seal-back-step" disabled={busy||sealTravel} onClick={()=>changeDiscovery(1)}>Cambiar el sello elegido</button>}
  </header>}
  <div className={"seal-world-overview"+(sealScene?" seal-world-overview--route":"")}>
   <p className="seal-world-caption"><strong>Visión de Patrones</strong><span>{twoSteps?"Toca un sello para ir con Max.":"Descubre qué sello conserva el reflejo y localiza la pieza desplazada."}</span></p>
   <div className="seal-pedestals" role="group" aria-label="Examinar sellos">
    {boards.map(board=>{
     const name=sealName(board.sealId),letter=name.replace("Sello ","");
     return <button type="button" key={board.sealId} className="seal-pedestal" data-examine-seal={board.sealId}
      aria-label={"Examinar sello "+letter} aria-pressed={examined===board.sealId} disabled={busy} onClick={()=>inspectSeal(board.sealId)}>
      <SealStone m={m} pieces={board.pieces}/><strong>{name}</strong>
      <span>{sealTravel&&travel.state.target===board.sealId?"En camino":examined===board.sealId?"En examen":seal===board.sealId?"Elegido":"Examinar"}{guideVisible&&m.diagnosticSeals.find(o=>o.sealId===board.sealId)?.isSymmetricValid?" · Guía: correcto":""}</span>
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
    {twoSteps&&discordant&&<span className="seal-coordinates">Columna {discordant.x+1}, fila {discordant.y+1}</span>}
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
    const help=guideVisible&&target?.sealId===examinedBoard.sealId&&target.x===x&&target.y===y;
    return p&&(!twoSteps||discovery===2)?<button key={x+":"+y} type="button" className={"story-cell"+(selected?" story-cell--selected":"")+(help?" story-cell--guide":"")}
     aria-label={examinedOption.label+", pieza "+x+","+y} aria-description={description(p)} title={description(p)} aria-pressed={selected} disabled={busy}
     onClick={()=>choosePiece(examinedBoard.sealId,x,y)}><CorePieceArt piece={p}/></button>:
     <span key={x+":"+y} className={"story-cell"+(locked&&!p?" story-cell--locked":"")} aria-label={p||locked?description((p??locked)!):undefined}>{(p||locked)&&<CorePieceArt piece={(p??locked)!}/>}</span>;
   }}</Grid>
   {twoSteps&&discovery===2&&(localNotice||incompatible)&&<p className="seal-choice-warning" role="status">{localNotice||(incompatible?"Has señalado una pieza del mismo sello que elegiste como equilibrado. Elige una pieza de otro sello o cambia tu elección.":"")}</p>}
   {guideVisible&&examinedOption.isSymmetricValid&&<p className="seal-guide-note">Guía: correcto.</p>}
  </article>}
   <button type="button" ref={compareTrigger} className="button button--ghost seal-compare-toggle" aria-expanded={comparing} aria-controls="seal-comparison" disabled={busy||sealTravel||!examined} onClick={()=>{if(!travel.isMoving())setComparing(v=>!v);}}>{comparing?"Cerrar comparación":"Comparar sellos"}</button>
  {comparing&&<section id="seal-comparison" className="seal-comparison" aria-labelledby="seal-compare-title" data-seal-comparison="" onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();closeCompare();}}}>
   <button type="button" className="button button--ghost" onClick={closeCompare}>Volver al sello</button>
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
 <div className="direct-brief"><strong>{world?"Restaura el núcleo":"Completa el reflejo"}</strong><p>{world?"Retira el cristal discordante y reconstruye las parejas al otro lado del eje.":"Completa las parejas a la misma distancia del eje."} <span className="gx4-instruction-touch">Para mover: toca la pieza, toca Mover y toca una casilla libre. También puedes arrastrarla.</span><span className="gx4-instruction-desktop">Arrastra para mover.</span></p></div>
 <div className="direct-palette" role="group" aria-label="Tipo de pieza">{kinds.filter(k=>k.id!=="CORRUPTED_SHARD").map(k=><button type="button" key={k.id}
  aria-label={"Pieza "+k.label} aria-pressed={kind===k.id&&!selectedPiece} disabled={busy} draggable={!busy}
  onPointerDown={e=>touchStart(e,{kind:k.id,orientation})} onPointerMove={touchMove} onPointerUp={touchEnd} onPointerCancel={cancelTouch} onLostPointerCapture={cancelTouch}
  onDragStart={e=>beginDrag({kind:k.id,orientation},e)} onDragEnd={nativeDragEnd}
  onClick={e=>{if(suppressClick.current&&e.detail){suppressClick.current=false;return;}chooseKind(k.id);}}><CorePieceArt piece={{x:0,y:0,kind:k.id,orientationDeg:kind===k.id?orientation:"0"}} angle={kind===k.id?Number(orientation):0}/><span>{k.label}</span></button>)}</div>
 <div className="direct-surface" ref={surface}>
 <Grid m={m} placed={placed} guide={guideVisible?solution:[]} world={world?"repair":"build"} pulse={axisPulse} marker={{art:companionBody,...position,state:busy?"working":result?.kind==="success"?"result":bodyState}}>{(x,y,locked,p,g)=>{
  const id=x+","+y,payload=p?{kind:p.kind,orientation:p.orientationDeg,source:{x,y}}:undefined;
  if(locked)return <span key={id} className={"story-cell story-cell--locked"+marker(x,y)} aria-label={description(locked)+", fija, "+id}><CorePieceArt piece={locked}/></span>;
  return <button key={id} type="button" data-direct-cell={id} className={"story-cell"+(g?" story-cell--guide":"")+marker(x,y)+(selectedPiece===p&&p?" story-cell--selected":"")}
   data-piece-error={failedPiece===p&&p?result?.serial:undefined}
   aria-controls={p&&selectedPiece===p&&!moving?pieceMenuId:undefined} aria-label={(world?"Casilla ":"Colocar o retirar pieza ")+id} aria-description={p?description(p):"Casilla libre"} aria-pressed={p?selectedPiece===p:undefined}
   disabled={busy||(moving&&!!p)} draggable={!!p&&!busy&&!moving}
   onPointerDown={e=>{suppressClick.current=false;if(payload)touchStart(e,payload);}} onPointerMove={touchMove} onPointerUp={touchEnd} onPointerCancel={cancelTouch} onLostPointerCapture={cancelTouch}
   onDragStart={e=>{if(payload)beginDrag(payload,e);else e.preventDefault();}} onDragEnd={nativeDragEnd}
   onDragOver={e=>{if(drag.current&&!p&&!busy){e.preventDefault();e.dataTransfer.dropEffect=drag.current.source?"move":"copy";}}}
   onDrop={e=>{if(drag.current&&!p&&!busy){e.preventDefault();finishDrag(x,y);}}}
   onContextMenu={e=>{if(p&&!busy){e.preventDefault();openTools(x,y);}}} onKeyDown={e=>selectKey(e,x,y)}
   onClick={e=>{if(suppressClick.current&&e.detail){suppressClick.current=false;return;}clickCell(x,y,e.detail===0);}}>
   {p?<span className="direct-piece" data-piece-placed={placedAt===id||undefined}><CorePieceArt piece={p} angle={angleOf(p)}/></span>:g?<span className="story-guide-ghost"><CorePieceArt piece={g}/></span>:null}</button>;
 }}</Grid>
 {selectedPiece&&!moving&&<div ref={pieceTools} id={pieceMenuId} className="core-context-tools gx4-piece-tools" role="group" aria-label="Herramientas de la pieza" data-shown={toolsPlacement.shown} data-docked={toolsPlacement.docked}
  style={toolsPlacement.style} onKeyDown={e=>{if(e.key==="Escape"){e.stopPropagation();cancelSelection();returnCell(selectedPiece.x,selectedPiece.y);}}}>
   <button type="button" className="button button--ghost" aria-label="Girar pieza 90 grados" disabled={busy||selectedPiece.kind==="CORRUPTED_SHARD"} onClick={()=>rotatePiece()}><span aria-hidden="true">↻</span>Girar</button>
   <button type="button" className="button button--ghost" aria-label="Mover pieza" disabled={busy||selectedPiece.kind==="CORRUPTED_SHARD"} onClick={()=>{setMoving(true);const free=surface.current?.querySelector<HTMLButtonElement>('[data-direct-cell]:not([aria-pressed]):not(:disabled)');if(free&&document.activeElement?.closest('.gx4-piece-tools'))requestAnimationFrame(()=>focusGameControl(free));}}><span aria-hidden="true">↔</span>Mover</button>
   <button type="button" className="button button--ghost" aria-label="Retirar pieza" disabled={busy} onClick={()=>{removePiece();returnCell(selectedPiece.x,selectedPiece.y);}}><span aria-hidden="true">×</span>Retirar</button>
   <button type="button" className="button button--ghost" aria-label="Deshacer desde la pieza" disabled={busy||!history.length} onClick={()=>{undo();returnCell(selectedPiece.x,selectedPiece.y);}}><span aria-hidden="true">↶</span>Deshacer</button>
   <button type="button" className="button button--ghost" aria-label="Cancelar selección" onClick={()=>{cancelSelection();returnCell(selectedPiece.x,selectedPiece.y);}}><span aria-hidden="true">×</span>Cerrar</button>
 </div>}
 </div>
 <div className="direct-actions" role="group" aria-label="Acciones del reto">
  {confirm}<button type="button" className="button button--ghost direct-undo" disabled={busy||!history.length} onClick={undo}>Deshacer pieza</button>
  <div className="direct-utilities">
   <GameDetails className="direct-popover" label="Control con flechas" closeLabel="Cerrar control con flechas" onToggle={setPadOpen}>{companionControls}</GameDetails>
   <GameDetails className="direct-popover" label="Ayuda de Max" closeLabel="Cerrar ayuda de Max"><div className="direct-help">
    <p>Para mover con toques: toca la pieza, toca Mover y toca una casilla libre. También puedes arrastrarla. Con ratón, un clic gira la pieza. Con teclado, usa Enter para seleccionar, Mayús+F10 para acciones, R para girar o Suprimir para retirar.</p>
    {help}
    {guided&&<button type="button" className="button button--ghost" aria-pressed={guideVisible} onClick={()=>setGuideHidden(v=>!v)}>{guideVisible?"Ocultar marcas de la guía":"Ver marcas de la guía"}</button>}
    {helpError?<p role="alert">{helpError}</p>:helpStatus?<p role="status">{helpStatus}</p>:null}
    <button type="button" className="button button--ghost" disabled={busy} onClick={e=>{changeBoard(m.preplacedMutablePieces);cancelSelection();setPlacedAt("");const panel=e.currentTarget.closest("details");if(panel)panel.open=false;focusGameControl(panel?.querySelector<HTMLElement>("summary"));}}>Reiniciar piezas</button>
   </div></GameDetails>
  </div>
  {!selectedPiece&&<button type="button" className="button button--ghost" aria-label="Girar pieza 90 grados" disabled={busy} onClick={()=>rotatePiece()}>↻</button>}
  <span className="visually-hidden" data-core-preview={previewPiece.orientationDeg}>{description(previewPiece)}</span>
 </div>
 {(moving||localNotice)&&<div className="gx4-piece-status"><span role="status">{moving?"Toca una casilla libre para mover la pieza.":localNotice}</span>{moving&&<button type="button" className="button button--ghost" onClick={()=>{cancelSelection();if(selectedPiece)returnCell(selectedPiece.x,selectedPiece.y);}}>Cancelar movimiento</button>}</div>}
 </>}
 <span className="visually-hidden" data-max-draft={dirty}>El progreso se guarda al comprobar el reto. Las piezas sin comprobar son temporales.</span>
 </div>;
}
