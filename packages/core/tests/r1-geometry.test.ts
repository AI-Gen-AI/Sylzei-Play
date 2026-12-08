import { describe, expect, it } from "vitest";
import type { AxialSymmetryParams, GridPiece, PieceOrientation, SymmetryAxis } from "@sylzei/content-schemas";
import { evaluateAxialSymmetryR1, reflectOrientationAcrossAxis } from "../src/index.js";

const piece = (x: number, y: number, orientationDeg: PieceOrientation = "0", kind: GridPiece["kind"] = "CRYSTAL_CYAN"): GridPiece => ({x,y,orientationDeg,kind});
const base: AxialSymmetryParams = {
  mechanicType:"R1_AXIAL_SYMMETRY", subMode:"CONSTRUCT_MIRROR",
  gridWidth:8, gridHeight:6, axis:{kind:"VERTICAL", x:3.5},
  lockedReferencePieces:[piece(1,1,"90"),piece(2,3,"0","FILAMENT_GOLD")],
  preplacedMutablePieces:[], diagnosticSeals:[], conceptualHintText:"Reflect each piece",
};
const exact = [piece(6,1,"270"),piece(5,3,"0","FILAMENT_GOLD")];
const check = (params: AxialSymmetryParams, placedMutablePieces: GridPiece[]) =>
  evaluateAxialSymmetryR1(params,{placedMutablePieces});

describe("WBS 2.1.1.02/.03 — literal geometric oracles", () => {
  const cases: {axis:SymmetryAxis; ref:GridPiece; target:GridPiece; wrong:GridPiece}[] = [
    {axis:{kind:"HORIZONTAL",y:2.5},ref:piece(2,1,"0"),target:piece(2,4,"180"),wrong:piece(2,4,"0")},
    {axis:{kind:"DIAGONAL_MAIN",originX:0,originY:0},ref:piece(1,2,"90"),target:piece(2,1,"180"),wrong:piece(2,1,"90")},
    {axis:{kind:"DIAGONAL_ANTI",originX:3,originY:3},ref:piece(1,2,"90"),target:piece(4,5,"0"),wrong:piece(4,5,"90")},
  ];
  it.each(cases)("accepts exact $axis.kind reflection and rejects wrong orientation", ({axis,ref,target,wrong}) => {
    const params={...base,axis,lockedReferencePieces:[ref]};
    expect(check(params,[target]).outcomeBand).toBe("SATISFIED");
    const result=check(params,[wrong]);
    expect(result.outcomeBand).not.toBe("SATISFIED");
    expect(result.diagnosticCodes).toContain("ORIENTATION_MISMATCH");
  });
  it.each(cases)("rejects an incorrect translated location for $axis.kind", ({axis,ref,target}) => {
    expect(check({...base,axis,lockedReferencePieces:[ref]},[{...target,x:target.x+1}]).outcomeBand).not.toBe("SATISFIED");
  });
  const orientations: PieceOrientation[]=["0","90","180","270"];
  const maps: {axis:SymmetryAxis; expected:PieceOrientation[]}[]=[
    {axis:{kind:"VERTICAL",x:3.5},expected:["0","270","180","90"]},
    {axis:{kind:"HORIZONTAL",y:2.5},expected:["180","90","0","270"]},
    {axis:{kind:"DIAGONAL_MAIN",originX:0,originY:0},expected:["270","180","90","0"]},
    {axis:{kind:"DIAGONAL_ANTI",originX:3,originY:3},expected:["90","0","270","180"]},
  ];
  it.each(maps)("reflects all four directions for $axis.kind", ({axis,expected}) => {
    expect(orientations.map(o=>reflectOrientationAcrossAxis(o,axis))).toEqual(expected);
  });
});

describe("WBS 2.1.1.04 — adverse placements", () => {
  it("accepts the independently derived vertical solution",()=>expect(check(base,exact).outcomeBand).toBe("SATISFIED"));
  const bad: {name:string; placed:GridPiece[]; code:string}[]=[
    {name:"duplicate",placed:[...exact,exact[0]!],code:"DUPLICATE_COORDINATE"},
    {name:"negative x",placed:[...exact,piece(-1,0)],code:"OUT_OF_BOUNDS"},
    {name:"upper x bound",placed:[...exact,piece(8,0)],code:"OUT_OF_BOUNDS"},
    {name:"upper y bound",placed:[...exact,piece(0,6)],code:"OUT_OF_BOUNDS"},
    {name:"fractional coordinate",placed:[...exact,piece(0.5,0)],code:"OUT_OF_BOUNDS"},
    {name:"fixed overlap",placed:[...exact,base.lockedReferencePieces[0]!],code:"OVERLAPS_LOCKED_REFERENCE"},
    {name:"wrong kind",placed:[{...exact[0]!,kind:"ANCHOR_NODE"},exact[1]!],code:"PIECE_KIND_MISMATCH"},
    {name:"extra",placed:[...exact,piece(7,5)],code:"EXTRANEOUS_PIECE_PRESENT"},
    {name:"missing",placed:[exact[0]!],code:"MISSING_REFLECTED_PIECE"},
  ];
  it.each(bad)("rejects $name without granting SATISFIED",({placed,code})=>{
    const result=check(base,placed);
    expect(result.outcomeBand).not.toBe("SATISFIED");
    expect(result.diagnosticCodes).toContain(code);
  });
  it("does not grant credit for a construction with no locked reference pieces",()=>{
    expect(check({...base,lockedReferencePieces:[]},[]).outcomeBand).toBe("INSUFFICIENT");
  });
  it("rejects fractional reference geometry rather than rounding it to a valid cell",()=>{
    const params:AxialSymmetryParams={...base,axis:{kind:"VERTICAL",x:3.25},lockedReferencePieces:[piece(1.5,1)]};
    expect(check(params,[piece(5,1)]).outcomeBand).toBe("INSUFFICIENT");
  });
  it("rejects an out-of-board reference even if its reflection lies inside the board",()=>{
    const params:AxialSymmetryParams={...base,axis:{kind:"VERTICAL",x:2},lockedReferencePieces:[piece(-1,1)]};
    expect(check(params,[piece(5,1)]).outcomeBand).toBe("INSUFFICIENT");
  });
  it("does not collapse duplicate reference coordinates into a falsely correct target",()=>{
    expect(check({...base,lockedReferencePieces:[base.lockedReferencePieces[0]!,base.lockedReferencePieces[0]!]},[exact[0]!]).outcomeBand).toBe("INSUFFICIENT");
  });
});

describe("WBS 2.1.2.01 — diagnostic set",()=>{
  const params:AxialSymmetryParams={...base,subMode:"DIAGNOSTIC_MULTI_SEAL",lockedReferencePieces:[],
    diagnosticSeals:[
      {sealId:"valid",label:"Exact mirror",isSymmetricValid:true,defectReason:"NONE"},
      {sealId:"distance",label:"Different distance",isSymmetricValid:false,defectReason:"DISTANCE_ERROR"},
      {sealId:"translated",label:"Translated",isSymmetricValid:false,defectReason:"TRANSLATED_NOT_MIRRORED"},
    ]};
  const diagnose=(ids:string[])=>evaluateAxialSymmetryR1(params,{placedMutablePieces:[],selectedValidSealIds:ids});
  it("accepts precisely the valid seal",()=>expect(diagnose(["valid"]).outcomeBand).toBe("SATISFIED"));
  it.each([[],["distance"],["translated"],["valid","distance"],["valid","translated"],["valid","distance","translated"],["unknown"]].map(ids=>({ids})))("rejects incomplete or false selections $ids",({ids})=>{
    expect(diagnose(ids).outcomeBand).not.toBe("SATISFIED");
  });
});

describe("WBS 2.1.2.02 — resonator repair",()=>{
  const shard=piece(7,5,"0","CORRUPTED_SHARD");
  const params:AxialSymmetryParams={...base,subMode:"RESONATOR_EQUILIBRIUM",preplacedMutablePieces:[exact[0]!,shard]};
  it("accepts only the repaired exact state",()=>{
    const result=check(params,exact);
    expect(result.outcomeBand).toBe("SATISFIED");
    expect(result.criteriaSatisfied).toContain("DISCORDANT_NODE_PURGED");
  });
  it("rejects a remaining corrupted shard",()=>{
    const result=check(params,[...exact,shard]);
    expect(result.outcomeBand).not.toBe("SATISFIED");
    expect(result.diagnosticCodes).toContain("CORRUPTED_SHARD_NOT_REMOVED");
  });
  it("rejects a missing counterpart",()=>expect(check(params,[exact[0]!]).outcomeBand).not.toBe("SATISFIED"));
  it("rejects a wrong orientation",()=>expect(check(params,[exact[0]!,{...exact[1]!,orientationDeg:"90"}]).outcomeBand).not.toBe("SATISFIED"));
  it("rejects a wrong kind",()=>expect(check(params,[exact[0]!,{...exact[1]!,kind:"ANCHOR_NODE"}]).outcomeBand).not.toBe("SATISFIED"));
});
