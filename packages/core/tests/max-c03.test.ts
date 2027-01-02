import {describe,it,expect} from 'vitest';
import type {GridPiece} from '@sylzei/content-schemas';
import {isMaxC03Mirror,isMaxC03Repair,maxC03Misplaced} from '../src/evaluators/max-c03.js';
const at=(x:number,y:number,orientationDeg:GridPiece['orientationDeg']='90',kind:GridPiece['kind']='CRYSTAL_CYAN'):GridPiece=>({x,y,kind,orientationDeg});
const ref=[at(0,0),at(1,2,'0','ANCHOR_NODE')];
const mirror=[at(4,0,'270'),at(3,2,'0','ANCHOR_NODE')];
describe('MAX-UX-C03 independent R1 modes',()=>{
 it('A finds exact position and orientation, rejecting translation, offset, overlaps and extra cells',()=>{
  expect(isMaxC03Mirror([...mirror,...ref])).toBe(true);
  for(const response of [[at(4,0),mirror[1]!],[at(3,0,'270'),mirror[1]!],[mirror[0]!,mirror[0]!],[...mirror,at(3,1,'270')]]) expect(isMaxC03Mirror([...ref,...response])).toBe(false);
 });
 it('B identifies only the displaced piece and rejects any ambiguous or orientation-only defect',()=>{
  const bad=at(3,0,'270');expect(maxC03Misplaced(ref,[bad,mirror[1]!])).toEqual(bad);
  expect(maxC03Misplaced(ref,mirror)).toBeUndefined();expect(maxC03Misplaced(ref,[bad,at(3,1,'0','ANCHOR_NODE')])).toBeUndefined();
  expect(maxC03Misplaced(ref,[at(4,0),mirror[1]!])).toBeUndefined();
 });
 it('C accepts exact movement of the same piece, never extra movement, fixed-side, out of bounds or implicitly rotated pieces',()=>{
  expect(isMaxC03Repair(ref[0]!,at(3,0,'270'),{x:4,y:0})).toBe(true);
  for(const p of [{x:0,y:0},{x:5,y:0},{x:4,y:1},{x:3,y:0}]) expect(isMaxC03Repair(ref[0]!,at(3,0,'270'),p)).toBe(false);
  expect(isMaxC03Repair(ref[0]!,at(3,0),{x:4,y:0})).toBe(false);
 });
});
