import type {GridPiece,MaxC03Step,SlotId} from '@sylzei/content-schemas';
import {isMaxC03Mirror,isMaxC03Repair,maxC03Axis,maxC03Misplaced,reflectPieceAcrossAxis} from '@sylzei/core';

export type C03Point = Pick<GridPiece,'x'|'y'>;
export const c03Steps = ['A','B','C'] as const satisfies readonly MaxC03Step[];
export type C03Answer = {step:'A';choice:number}|{step:'B'|'C';point:C03Point};
const at=(x:number,y:number,kind:GridPiece['kind'],orientationDeg:GridPiece['orientationDeg']):GridPiece=>({x,y,kind,orientationDeg});
const reflect=(p:GridPiece):GridPiece=>({...p,...reflectPieceAcrossAxis(p,maxC03Axis)});
const samePosition=(a:C03Point,b:C03Point)=>a.x===b.x&&a.y===b.y;

export function maxC03Content(slotId:SlotId) {
 const row=slotId==='slot_3'?2:0,otherRow=2-row;
 const ref=at(0,row,'CRYSTAL_CYAN','90');
 const anchor=at(1,otherRow,'ANCHOR_NODE','0');
 const mirror=reflect(ref), anchorMirror=reflect(anchor);
 const exact=[ref,anchor,mirror,anchorMirror], translated=[ref,anchor,{...mirror,orientationDeg:'90'} as GridPiece,anchorMirror];
 const figures=slotId==='slot_2'?[translated,exact]:[exact,translated];
 const crooked=at(3,row,'CRYSTAL_CYAN','270');
 return {figures,reference:[ref,anchor],working:[crooked,anchorMirror],fixed:ref,movable:crooked};
}

export function validateMaxC03Answer(slotId:SlotId,answer:C03Answer):boolean {
 const puzzle=maxC03Content(slotId);
 switch(answer.step){
  case 'A': { const board=puzzle.figures[answer.choice]; return !!board&&isMaxC03Mirror(board); }
  case 'B': { const misplaced=maxC03Misplaced(puzzle.reference,puzzle.working); return !!misplaced&&samePosition(misplaced,answer.point); }
  case 'C': return isMaxC03Repair(puzzle.fixed,puzzle.movable,answer.point);
 }
}

export function maxC03Guide(slotId:SlotId,step:MaxC03Step):string {
 const p=maxC03Content(slotId);
 if(step==='A')return `La figura ${p.figures.findIndex(isMaxC03Mirror)+1} es la simétrica. El cristal apunta al sentido contrario al otro lado del eje.`;
 const cell=step==='B'?maxC03Misplaced(p.reference,p.working)!:reflect(p.fixed);
 return step==='B'?`Señala el cristal de la columna ${cell.x+1}, fila ${cell.y+1}. Está demasiado cerca del eje.`:
  `Mueve el cristal a la columna ${cell.x+1}, fila ${cell.y+1}, y comprueba el reflejo.`;
}
