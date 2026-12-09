import React, {useState} from "react";
import type {AxialSymmetryParams,GridPiece,GridPieceKind,PieceOrientation} from "@sylzei/content-schemas";
import type {PlayerMechanicResponse} from "@sylzei/core";

type Discordant = {sealId:string;x:number;y:number};
type Props = {
 params:AxialSymmetryParams;
 boards:{sealId:string;pieces:GridPiece[]}[];
 solution:GridPiece[];
 guided:boolean;
 busy:boolean;
 onSubmit:(response:PlayerMechanicResponse)=>void;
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
function Grid({m,placed,guide,children}:{m:AxialSymmetryParams;placed:GridPiece[];guide:GridPiece[];children:(x:number,y:number,locked:GridPiece|undefined,p:GridPiece|undefined,g:GridPiece|undefined)=>React.ReactNode}){
 return <div className="story-grid-wrap"><div className="story-grid" style={{gridTemplateColumns:`repeat(${m.gridWidth},minmax(0,1fr))`}}>
 {Array.from({length:m.gridHeight*m.gridWidth},(_,i)=>{
 const x=i%m.gridWidth,y=Math.floor(i/m.gridWidth);
 return children(x,y,m.lockedReferencePieces.find(p=>p.x===x&&p.y===y),placed.find(p=>p.x===x&&p.y===y),guide.find(p=>p.x===x&&p.y===y));
 })}
 <Axis m={m}/>
 </div></div>;
}
export function MaxStoryBoard({params:m,boards,solution,guided,busy,onSubmit}:Props){
 const [placed,setPlaced]=useState<GridPiece[]>(()=>m.preplacedMutablePieces);
 const [kind,setKind]=useState<GridPieceKind>("CRYSTAL_CYAN");
 const [orientation,setOrientation]=useState<PieceOrientation>("0");
 const [seal,setSeal]=useState<string|null>(null);
 const [discordant,setDiscordant]=useState<Discordant|null>(null);
 const diag=m.subMode==="DIAGNOSTIC_MULTI_SEAL";
 return <div className="story-board">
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
 <div className="story-tools" role="group" aria-label="Tipo de pieza">{kinds.filter(k=>k.id!=="CORRUPTED_SHARD").map(k=><button type="button" key={k.id} aria-label={"Pieza "+k.label} aria-pressed={kind===k.id} disabled={busy} onClick={()=>setKind(k.id)}>{k.symbol} {k.label}</button>)}</div>
 <div className="story-tools" role="group" aria-label="Orientación">{orientations.map(o=><button type="button" key={o.id} aria-label={"Orientación "+o.label} aria-pressed={orientation===o.id} disabled={busy} onClick={()=>setOrientation(o.id)}>{o.arrow} {o.label}</button>)}</div>
 <p className="story-instruction">Elige una pieza y su dirección. Toca una casilla para colocarla o retirar la pieza existente.</p>
 <Grid m={m} placed={placed} guide={guided?solution:[]}>{(x,y,locked,p,g)=>
 locked?<span key={x+":"+y} className="story-cell story-cell--locked" aria-label={description(locked)+", fija, "+x+","+y}><Glyph piece={locked}/></span>:
 <button key={x+":"+y} type="button" className={"story-cell"+(g?" story-cell--guide":"")}
 aria-label={"Colocar o retirar pieza "+x+","+y} aria-description={p?description(p):"Casilla libre"} disabled={busy}
 onClick={()=>setPlaced(prev=>prev.some(q=>q.x===x&&q.y===y)?prev.filter(q=>q.x!==x||q.y!==y):[...prev,{x,y,kind,orientationDeg:orientation}])}>
 {p?<Glyph piece={p}/>:g?<span className="story-guide-ghost"><Glyph piece={g}/></span>:null}</button>
 }</Grid>
 <button type="button" className="button button--ghost" disabled={busy} onClick={()=>setPlaced(m.preplacedMutablePieces)}>Reiniciar piezas</button>
 </>}
 <button type="button" className="button button--primary" disabled={busy} onClick={()=>onSubmit(diag?
 {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:[],selectedValidSealIds:seal?[seal]:[],...(discordant?{selectedDiscordantPiece:discordant}:{})}:
 {mechanicType:"R1_AXIAL_SYMMETRY",placedMutablePieces:placed})}>Comprobar equilibrio</button>
 </div>;
}
