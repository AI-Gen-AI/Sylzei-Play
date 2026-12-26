import type {GridPiece, SymmetryAxis} from '@sylzei/content-schemas';
import {reflectPieceAcrossAxis} from './r1-axial-symmetry.js';

export const maxC03Axis = {kind:'VERTICAL',x:2} as const satisfies SymmetryAxis;
const pos = ({x,y}: Pick<GridPiece,'x'|'y'>) => `${x}:${y}`;
const same = (a: GridPiece,b: GridPiece) => pos(a)===pos(b)&&a.kind===b.kind&&a.orientationDeg===b.orientationDeg;
const reflected = (piece: GridPiece): GridPiece => ({...piece,...reflectPieceAcrossAxis(piece,maxC03Axis)});
const left = (p:GridPiece) => p.x>=0&&p.x<2&&p.y>=0&&p.y<3&&Number.isInteger(p.x)&&Number.isInteger(p.y);
const right = (p:GridPiece) => p.x>2&&p.x<5&&p.y>=0&&p.y<3&&Number.isInteger(p.x)&&Number.isInteger(p.y);
const unique = (pieces:readonly GridPiece[]) => new Set(pieces.map(pos)).size===pieces.length;

/** A: judge a whole figure, with no selection from another mode. */
export function isMaxC03Mirror(figure: readonly GridPiece[]):boolean {
 const reference=figure.filter(left),work=figure.filter(right);
 return reference.length>0&&reference.length===work.length&&reference.length+work.length===figure.length&&unique(figure)&&reference.every(piece=>work.some(target=>same(reflected(piece),target)));
}

/** B: return exactly one misplaced work-side piece, and only for a one-defect board. */
export function maxC03Misplaced(reference: readonly GridPiece[],work: readonly GridPiece[]):GridPiece|undefined {
 if(reference.length===0||reference.length!==work.length||!reference.every(left)||!work.every(right)||!unique(reference)||!unique(work))return;
 const targets=reference.map(reflected), unmatched=work.filter(piece=>!targets.some(target=>same(piece,target)));
 const missing=targets.filter(target=>!work.some(piece=>same(piece,target)));
 if(unmatched.length===1&&missing.length===1){
  const piece=unmatched[0]!, target=missing[0]!;
  if(piece.kind===target.kind&&piece.orientationDeg===target.orientationDeg&&pos(piece)!==pos(target))return piece;
 }
}

/** C: a real relocation of the single movable piece must produce its exact reflection. */
export function isMaxC03Repair(reference:GridPiece,movable:GridPiece,to:Pick<GridPiece,'x'|'y'>):boolean {
 const placed={...movable,...to};
 return left(reference)&&right(movable)&&right(placed)&&pos(movable)!==pos(placed)&&same(placed,reflected(reference));
}
