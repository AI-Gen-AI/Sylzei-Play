import type {ExplorationFacing} from '@sylzei/core';
export type AtlasClip='idle'|'walk'|'interact'|'activate';
export const MAX_ATLAS_CLIPS={idle:{frames:4,ms:125,loop:true},walk:{frames:8,ms:80,loop:true},interact:{frames:6,ms:75,loop:false},activate:{frames:8,ms:65,loop:false}} as const;
const faces:readonly ExplorationFacing[]=['DOWN','LEFT','RIGHT','UP'];
const sha=/^[0-9a-f]{64}$/;
const local=/^\/assets\/companions\/max-canonical\/[a-z0-9_-]+\/(?:idle|walk|interact|activate)\.webp$/;
export type MaxAtlasAsset={src:string;sha256:string;width:number;height:number};
export type MaxAtlasSource={tier:1|2;sheetCode:'SYL-MAX-05'|'SYL-MAX-06';approvalRef:string;version:string;cell:192;foot:readonly [96,166];rows:readonly ExplorationFacing[];clips:Record<AtlasClip,MaxAtlasAsset>};
/** An empty allowlist keeps provisional art visible until G4 has approved specific assets. */
const approved:readonly MaxAtlasSource[]=[];
export function approvedMaxAtlas(tier:number):MaxAtlasSource|undefined{return approved.find(a=>a.tier===tier&&validMaxAtlas(a));}
export function validMaxAtlas(source:MaxAtlasSource):boolean{
 return source.sheetCode===(source.tier===1?'SYL-MAX-05':'SYL-MAX-06')&&source.cell===192&&source.foot[0]===96&&source.foot[1]===166&&
  source.rows.length===faces.length&&source.rows.every((f,i)=>f===faces[i])&&source.approvalRef.length>0&&/^\d+\.\d+\.\d+$/.test(source.version)&&
  (Object.keys(MAX_ATLAS_CLIPS) as AtlasClip[]).every(name=>{const asset=source.clips[name];return asset&&local.test(asset.src)&&asset.src.endsWith(`/${name}.webp`)&&sha.test(asset.sha256)&&asset.width===192*MAX_ATLAS_CLIPS[name].frames&&asset.height===192*4;});
}
export function atlasFrame(clip:AtlasClip,facing:ExplorationFacing,elapsedMs:number){
 const c=MAX_ATLAS_CLIPS[clip],elapsed=Number.isFinite(elapsedMs)?Math.max(0,elapsedMs):0,raw=Math.floor(elapsed/c.ms);
 return {col:c.loop?raw%c.frames:Math.min(c.frames-1,raw),row:faces.indexOf(facing),count:c.frames};
}
